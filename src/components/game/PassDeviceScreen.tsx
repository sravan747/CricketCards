import { Eye } from 'lucide-react';
import { PlayerCardBack } from '../cards/PlayerCardBack.tsx';
import { Button } from '../common/Button.tsx';

interface PassDeviceScreenProps {
  playerName: string;
  roundLabel: string;
  remainingCards: number;
  score: number;
  isSuddenDeath: boolean;
  onConfirmReady: () => void;
  isLoading?: boolean;
}

export function PassDeviceScreen({
  playerName,
  roundLabel,
  remainingCards,
  score,
  isSuddenDeath,
  onConfirmReady,
  isLoading = false,
}: PassDeviceScreenProps) {
  return (
    <section
      aria-label="Pass the device"
      className="mx-auto flex max-w-sm flex-col items-center py-1 text-center"
    >
      <p
        className={`font-mono-stat text-[11px] font-semibold uppercase tracking-[0.12em] ${
          isSuddenDeath ? 'text-[#d4a84f]' : 'text-[#8b929e]'
        }`}
      >
        {roundLabel}
      </p>

      <h2 className="font-display mt-1 text-3xl uppercase leading-none text-[#f5f5f7] sm:text-4xl">
        Pass to <span className="text-[#d4a84f]">{playerName}</span>
      </h2>

      <p className="mt-1.5 text-xs text-[#8b929e]">
        {remainingCards} cards in hand · tap to peek &amp; call a stat
      </p>

      <div className="my-4">
        <PlayerCardBack
          ownerName={playerName}
          remainingCards={remainingCards}
          score={score}
          isChooser
        />
      </div>

      <Button size="lg" onClick={onConfirmReady} disabled={isLoading}>
        <Eye className="h-4 w-4" aria-hidden="true" />
        {isLoading ? 'Drawing...' : 'Show my top card'}
      </Button>
    </section>
  );
}
