import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from './Button.tsx';

interface ErrorNoticeProps {
  title?: string;
  message: string;
  errorCode?: string;
  fieldErrors?: Record<string, string>;
  onRetry?: () => void;
  retryLabel?: string;
}

export function ErrorNotice({
  title = 'Request could not be completed',
  message,
  errorCode,
  fieldErrors,
  onRetry,
  retryLabel = 'Try again',
}: ErrorNoticeProps) {
  const fieldEntries = fieldErrors ? Object.entries(fieldErrors) : [];

  return (
    <div
      role="alert"
      className="animate-fade-in rounded-xl border border-[#E11D48]/50 bg-[#32101B] p-5 text-[#F8FAFC]"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#FB7185]" aria-hidden="true" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <h3 className="text-sm font-semibold text-[#FDA4AF]">{title}</h3>
            {errorCode && (
              <span className="font-mono-stat text-xs text-[#FDA4AF]">{errorCode}</span>
            )}
          </div>
          <p className="text-sm leading-relaxed text-[#FFE4E6]">{message}</p>
          {fieldEntries.length > 0 && (
            <ul className="space-y-1 pt-1 text-xs text-[#FDA4AF]">
              {fieldEntries.map(([field, err]) => (
                <li key={field}>
                  <span className="font-mono-stat">{field}:</span> {err}
                </li>
              ))}
            </ul>
          )}
          {onRetry && (
            <div className="pt-2">
              <Button variant="secondary" size="sm" onClick={onRetry}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                {retryLabel}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
