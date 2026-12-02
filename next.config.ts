import type { NextConfig } from "next";
import { getApiBaseUrl, getApiOrigin } from './lib/api/config';

const allowedImageHosts: string[] = [
  process.env.NEXT_PUBLIC_CDN_HOST,
  'cdn.srcsazu.com',
  'assets.srcsazu.com',
  'srcsazu.com',
  'www.srcsazu.com',
  'src-sazu-uploads.53a58af939ce8862861f4a56e9868f3d.r2.cloudflarestorage.com',
].filter((hostname): hostname is string => Boolean(hostname));

const nextConfig: NextConfig = {
  allowedDevOrigins: ['127.0.0.1'],
  images: {
    remotePatterns: allowedImageHosts.map((hostname) => ({
      protocol: 'https' as const,
      hostname,
      pathname: '/**',
    })),
    localPatterns: [
      { pathname: '/api/files/proxy' },
      { pathname: '/api/files/:path*' },
    ],
  },
  async rewrites() {
    const apiBase = getApiBaseUrl();
    const uploadBase = getApiOrigin();

    return {
      beforeFiles: [
        {
          source: '/api/:path*',
          destination: `${apiBase}/:path*`,
        },
        {
          source: '/uploads/:path*',
          destination: `${uploadBase}/uploads/:path*`,
        },
      ],
    };
  },
};

export default nextConfig;
