import { RefreshCw } from 'lucide-react';

export default function LoadingState({ message = "Loading...", compact = false }: { message?: string; compact?: boolean }) {
  return (
    <div role="status" aria-live="polite" className={`${compact ? 'flex items-center justify-center gap-3 py-8 text-sm' : 'min-h-[40vh] flex flex-col items-center justify-center bg-gradient-to-br from-gray-50 to-green-50/30'} text-gray-600`}>
      <div className="relative">
        <RefreshCw className={`${compact ? 'w-5 h-5' : 'w-10 h-10'} text-green-700 animate-spin relative z-10`} />
      </div>
      <span className={compact ? '' : 'mt-3 text-base font-medium'}>{message}</span>
    </div>
  );
}
