'use client';

import { ShieldCheck } from 'lucide-react';

interface PendingComplaintsAlertProps {
  count: number;
  collapsed: boolean;
  onReview: () => void;
}

export default function PendingComplaintsAlert({
  count,
  collapsed,
  onReview,
}: PendingComplaintsAlertProps) {
  if (count <= 0 || collapsed) return null;

  return (
    <div className="mx-3 mb-2 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">
      <ShieldCheck className="h-4 w-4 flex-shrink-0 animate-pulse text-red-600" />
      <div className="min-w-0 flex-1">
        <div className="truncate">
          {count} complaint{count === 1 ? '' : 's'} awaiting verification
        </div>
        <div className="text-xs text-red-600/80">Click Verify Complaints to review</div>
      </div>
      <button
        onClick={onReview}
        className="ml-2 rounded-md bg-red-600 px-2 py-1 text-xs text-white"
      >
        Review
      </button>
    </div>
  );
}
