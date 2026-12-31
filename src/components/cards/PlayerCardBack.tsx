interface PlayerCardBackProps {
  ownerName: string;
  remainingCards?: number;
  score?: number;
  compact?: boolean;
  mini?: boolean;
  isChooser?: boolean;
}

export function PlayerCardBack({
  ownerName,
  remainingCards,
  score,
  compact = false,
  mini = false,
  isChooser = false,
}: PlayerCardBackProps) {
  const stackLayers =
    typeof remainingCards === 'number'
      ? Math.min(mini ? 1 : 2, Math.max(0, remainingCards - 1))
      : mini
        ? 0
        : 1;

  const widthClass = mini
    ? 'w-[56px] sm:w-[64px]'
    : compact
      ? 'w-[88px] sm:w-[98px]'
      : 'w-[144px] sm:w-[158px]';

  return (
    <div className={`relative mx-auto ${widthClass}`}>
      {stackLayers >= 2 && (
        <div
          aria-hidden="true"
          className="absolute inset-0 translate-x-[4px] translate-y-[4px] rounded-xl border border-white/10 bg-[#08090c]"
        />
      )}
      {stackLayers >= 1 && (
        <div
          aria-hidden="true"
          className="absolute inset-0 translate-x-[2px] translate-y-[2px] rounded-xl border border-white/14 bg-[#0f1115]"
        />
      )}

      <div
        aria-label={`Sravan face-down card stack for ${ownerName}`}
        className={`ccb-sravan-back relative aspect-[5/7] w-full overflow-hidden rounded-xl border shadow-[0_8px_18px_rgba(0,0,0,0.55)] ${
          isChooser ? 'border-[#d4a84f]/75' : 'border-white/18'
        }`}
      >
        {/* Minimal embossed frame with SRAVAN wordmark */}
        <div
          aria-hidden="true"
          className={`absolute flex flex-col items-center justify-center rounded-lg border ${
            mini ? 'inset-1' : 'inset-1.5'
          } ${isChooser ? 'border-[#d4a84f]/35' : 'border-white/12'}`}
        >
          {!mini && (
            <>
              <span className="absolute left-1.5 top-1 font-mono-stat text-[7px] font-bold tracking-[0.08em] text-white/40">
                SC
              </span>
              <span className="absolute bottom-1 right-1.5 rotate-180 font-mono-stat text-[7px] font-bold tracking-[0.08em] text-white/40">
                SC
              </span>
            </>
          )}

          <div className="flex flex-col items-center justify-center">
            <span
              className={`inline-block rounded-full border ${
                isChooser ? 'border-[#d4a84f]/65' : 'border-white/25'
              } ${mini ? 'mb-0.5 h-1.5 w-1.5' : 'mb-1.5 h-3.5 w-3.5'}`}
            />
            <span
              className={`font-display select-none uppercase leading-none text-[#f5f5f7] ${
                mini
                  ? 'text-[9px] tracking-[0.1em]'
                  : compact
                    ? 'text-[12px] tracking-[0.16em]'
                    : 'text-[17px] tracking-[0.2em]'
              }`}
            >
              SRAVAN
            </span>
            {!mini && (
              <span
                className={`mt-1 h-[1px] ${
                  isChooser ? 'bg-[#d4a84f]/60' : 'bg-white/25'
                } ${compact ? 'w-8' : 'w-12'}`}
              />
            )}
          </div>
        </div>

        {!mini && (
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#08090c] via-[#08090c]/90 to-transparent px-1.5 pb-1.5 pt-4 text-center">
            <p
              className={`font-display truncate uppercase leading-tight text-[#f5f5f7] ${
                compact ? 'text-[10px]' : 'text-xs'
              }`}
            >
              {ownerName}
            </p>
            {(typeof remainingCards === 'number' || typeof score === 'number') && (
              <p className="font-mono-stat text-[9px] text-[#d4a84f]">
                {typeof remainingCards === 'number' ? `${remainingCards}c` : ''}
                {typeof remainingCards === 'number' && typeof score === 'number' ? ' · ' : ''}
                {typeof score === 'number' ? `${score}p` : ''}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
