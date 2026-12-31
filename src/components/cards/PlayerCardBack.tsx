import { useState } from 'react';

interface PlayerCardBackProps {
  ownerName: string;
  remainingCards?: number;
  score?: number;
  compact?: boolean;
  isChooser?: boolean;
}

const CARD_BACK_IMAGE = '/src/assets/images/card_back_texture_1798717430268.jpg';

export function PlayerCardBack({
  ownerName,
  remainingCards,
  score,
  compact = false,
  isChooser = false,
}: PlayerCardBackProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const stackLayers = typeof remainingCards === 'number' ? Math.min(3, Math.max(0, remainingCards - 1)) : 2;

  return (
    <div className={`relative mx-auto ${compact ? 'w-[110px]' : 'w-[228px]'}`}>
      {/* Subtle stacked deck layers behind top card */}
      {stackLayers >= 2 && (
        <div
          aria-hidden="true"
          className="absolute inset-0 translate-x-[5px] translate-y-[5px] rounded-xl border border-white/10 bg-[#050507]"
        />
      )}
      {stackLayers >= 1 && (
        <div
          aria-hidden="true"
          className="absolute inset-0 translate-x-[2.5px] translate-y-[2.5px] rounded-xl border border-white/12 bg-[#0C0D10]"
        />
      )}

      <div
        className={`relative aspect-[3/4] w-full overflow-hidden rounded-xl border bg-[#0C0D10] shadow-[0_16px_38px_rgba(0,0,0,0.68)] ${
          isChooser ? 'border-[#38BDF8] shadow-[0_0_24px_rgba(56,189,248,0.28)]' : 'border-white/15'
        }`}
      >
        {!imageFailed ? (
          <img
            src={CARD_BACK_IMAGE}
            alt={`Face-down card stack for ${ownerName}`}
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="h-full w-full object-cover grayscale contrast-[1.12] brightness-90"
          />
        ) : (
          <div
            aria-hidden="true"
            className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_center,#171C28_0%,#050507_74%)]"
          >
            <div className="h-14 w-14 rounded-full border border-[#38BDF8]/40" />
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#030305]/95 via-[#030305]/80 to-transparent px-2.5 pb-2.5 pt-7 text-center">
          <p className={`truncate font-semibold text-[#F8FAFC] ${compact ? 'text-xs' : 'text-sm'}`}>
            {ownerName}
          </p>
          <p className="font-mono-stat text-[11px] text-[#FCD34D]">
            {typeof score === 'number' ? `${score} pts` : ''}
            {typeof score === 'number' && typeof remainingCards === 'number' ? ' · ' : ''}
            {typeof remainingCards === 'number' ? `${remainingCards} left` : ''}
          </p>
        </div>
      </div>
    </div>
  );
}
