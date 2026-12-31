import type { ParticipantStandingDto } from '../../types/api.ts';

interface ScoreboardProps {
  standings: ParticipantStandingDto[];
  chooserParticipantId?: string;
  isSuddenDeath?: boolean;
  highlightIds?: string[];
}

export function Scoreboard({
  standings,
  chooserParticipantId,
  isSuddenDeath = false,
  highlightIds = [],
}: ScoreboardProps) {
  const ordered = [...standings].sort((a, b) => a.seatIndex - b.seatIndex);

  return (
    <section aria-label="Scoreboard" className="rounded-2xl border border-[#F8FAFC]/12 bg-[#0C0D10]">
      <div className="flex items-center justify-between border-b border-[#F8FAFC]/10 px-4 py-3 sm:px-5">
        <h2 className="text-xs font-semibold tracking-wide text-[#94A3B8]">Scoreboard</h2>
        <span className="text-xs text-[#64748B]">
          {isSuddenDeath ? 'Sudden death active' : 'Points · Cards remaining'}
        </span>
      </div>

      <div className="divide-y divide-[#F8FAFC]/8">
        {ordered.map((player) => {
          const isChooser = player.participantId === chooserParticipantId;
          const isHighlighted = highlightIds.includes(player.participantId);
          return (
            <div
              key={player.participantId}
              className={`flex items-center justify-between gap-4 px-4 py-3 sm:px-5 ${
                isHighlighted
                  ? 'bg-[#083424]'
                  : isChooser
                    ? 'bg-[#13151B]'
                    : player.isEliminated
                      ? 'opacity-50'
                      : ''
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="truncate text-sm font-semibold text-[#F8FAFC]">
                    {player.displayName}
                  </span>
                  {isChooser && !player.isEliminated && (
                    <span className="text-xs font-semibold text-[#38BDF8]">Chooser</span>
                  )}
                  {isSuddenDeath && player.inSuddenDeath && (
                    <span className="text-xs font-semibold text-[#FCD34D]">Contender</span>
                  )}
                  {player.isEliminated && (
                    <span className="text-xs text-[#64748B]">Eliminated</span>
                  )}
                </div>
                <p className="font-mono-stat text-xs text-[#64748B]">
                  {player.remainingCards} {player.remainingCards === 1 ? 'card' : 'cards'} left
                </p>
              </div>

              <div className="text-right shrink-0">
                <span className="font-mono-stat text-xl font-bold text-[#FCD34D]">
                  {player.score}
                </span>
                <span className="ml-1 text-xs text-[#64748B]">pts</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
