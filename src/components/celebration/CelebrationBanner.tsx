import { Trophy, X } from 'lucide-react';
import type { ActiveCelebration } from '../../services/celebrationService.ts';

interface CelebrationBannerProps {
  celebration: ActiveCelebration | null;
  onDismiss: () => void;
}

const CONFETTI_PIECES = Array.from({ length: 20 }, (_, i) => ({
  id: i,
  left: `${6 + ((i * 4.8) % 88)}%`,
  dx: `${(i % 2 === 0 ? 1 : -1) * (20 + (i % 5) * 14)}px`,
  rot: `${(i % 2 === 0 ? 1 : -1) * (240 + (i % 4) * 120)}deg`,
  delay: `${(i % 6) * 0.08}s`,
  dur: `${1.8 + (i % 3) * 0.35}s`,
  color: i % 3 === 0 ? '#38BDF8' : i % 3 === 1 ? '#FCD34D' : '#F8FAFC',
}));

export function CelebrationBanner({ celebration, onDismiss }: CelebrationBannerProps) {
  if (!celebration) return null;

  const isTie = celebration.eventType === 'ROUND_TIE';
  const isMajor = celebration.isMajorWin;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-20 z-50 flex justify-center px-4"
    >
      <div
        key={celebration.eventId}
        className={`animate-celebration-in pointer-events-auto relative w-full max-w-xl overflow-hidden rounded-2xl border px-5 py-3.5 shadow-[0_24px_60px_rgba(0,0,0,0.82)] backdrop-blur-md ${
          isTie
            ? 'border-white/25 bg-[#0C0D10]/95'
            : isMajor
              ? 'border-[#F59E0B] bg-gradient-to-r from-[#1A1406]/95 via-[#0E1118]/95 to-[#0C1826]/95 shadow-[0_0_40px_rgba(245,158,11,0.28)]'
              : 'border-[#38BDF8]/70 bg-[#0B111B]/95 shadow-[0_0_28px_rgba(56,189,248,0.2)]'
        }`}
      >
        {/* Subtle confetti ONLY for major wins (Sudden Death & Match Victory) */}
        {celebration.showConfetti && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            {CONFETTI_PIECES.map((piece) => (
              <span
                key={piece.id}
                style={{
                  left: piece.left,
                  top: '-8px',
                  backgroundColor: piece.color,
                  ['--confetti-dx' as string]: piece.dx,
                  ['--confetti-rot' as string]: piece.rot,
                  ['--confetti-delay' as string]: piece.delay,
                  ['--confetti-dur' as string]: piece.dur,
                }}
                className="animate-confetti-fall absolute h-2 w-1.5 rounded-[1px]"
              />
            ))}
          </div>
        )}

        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            {!isTie && (
              <span
                className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                  isMajor ? 'bg-[#F59E0B]/20 text-[#FCD34D]' : 'bg-[#38BDF8]/15 text-[#38BDF8]'
                }`}
              >
                <Trophy className="h-4 w-4" aria-hidden="true" />
              </span>
            )}
            <div className="min-w-0 space-y-0.5">
              <p
                className={`font-display text-xl uppercase leading-none tracking-[0.04em] sm:text-2xl ${
                  isTie ? 'text-white' : isMajor ? 'text-[#FCD34D]' : 'text-[#38BDF8]'
                }`}
              >
                {celebration.headline}
              </p>
              {celebration.detail && (
                <p className="truncate text-xs font-medium text-[#CBD5E1]">
                  {celebration.detail}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss celebration"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#64748B] transition-colors hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
