// components/AnnouncementImage.tsx
'use client';

import { useState, useEffect } from 'react';
import { ImageIcon } from 'lucide-react';
import { getApiOrigin } from '@/lib/api/config';

interface AnnouncementImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackClassName?: string;
}

export function AnnouncementImage({ 
  src, 
  alt, 
  className = '', 
  fallbackClassName = '' 
}: AnnouncementImageProps) {
  const [error, setError] = useState(false);
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(null);

  const resolve = async () => {
    try {
      if (!src) {
        setResolvedSrc(null);
        return;
      }

      if (src.startsWith('http://') || src.startsWith('https://')) {
        const imageUrl = new URL(src);
        const apiHost = new URL(getApiOrigin()).hostname;
        if (
          typeof window !== 'undefined' &&
          window.location.protocol === 'https:' &&
          imageUrl.hostname === apiHost
        ) {
          imageUrl.protocol = 'https:';
        }
        setResolvedSrc(imageUrl.toString());
        return;
      }

      if (src.startsWith('/uploads/')) {
        const baseUrl = getApiOrigin();
        setResolvedSrc(`${baseUrl}${src}`);
        return;
      }

      const resp = await fetch(`/api/files/resolve?fileUrl=${encodeURIComponent(src)}`);
      if (resp.ok) {
        const data = await resp.json();
        setResolvedSrc(data?.url || null);
      } else {
        setResolvedSrc(null);
      }
    } catch (err) {
      setResolvedSrc(null);
    }
  };

  useEffect(() => {
    setError(false);
    setResolvedSrc(null);
    void resolve();
  }, [src]);

  if (error || !src || !resolvedSrc) {
    return (
      <div className={`flex items-center justify-center bg-gray-100 ${className} ${fallbackClassName}`}>
        <ImageIcon className="w-12 h-12 text-gray-400" />
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      className={className}
      loading="lazy"
      onError={() => setError(true)}
    />
  );
}