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
      className="animate-rise-in mx-auto flex max-w-md flex-col items-center py-6 text-center"
    >
      <p className={`text-xs font-semibold ${isSuddenDeath ? 'text-[#FCD34D]' : 'text-[#38BDF8]'}`}>
        {roundLabel}
      </p>

      <h2 className="font-display mt-2 text-5xl uppercase leading-none text-[#F8FAFC] sm:text-6xl">
        Pass to <span className="text-[#F59E0B]">{playerName}</span>
      </h2>

      <div className="my-8 animate-float-main">
        <PlayerCardBack
          ownerName={playerName}
          remainingCards={remainingCards}
          score={score}
          isChooser
        />
      </div>

      <Button size="lg" onClick={onConfirmReady} disabled={isLoading}>
        <Eye className="h-4 w-4" aria-hidden="true" />
        {isLoading ? 'Drawing top card...' : 'Show my top card'}
      </Button>
    </section>
  );
}
