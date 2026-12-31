import { Loader2 } from 'lucide-react';

interface LoadingStateProps {
  message?: string;
}

export function LoadingState({ message = 'Loading...' }: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-3 py-16 text-center"
    >
      <Loader2 className="h-6 w-6 animate-spin text-[#F59E0B]" aria-hidden="true" />
      <p className="text-sm text-[#94A3B8]">{message}</p>
    </div>
  );
}
