import type { FinalResultDto } from '../types/api.ts';
import type { AppPage } from '../types/game.ts';
import { CelebrationControls } from '../components/celebration/CelebrationControls.tsx';
import { TrophyVisual } from '../components/celebration/TrophyVisual.tsx';
import { Button } from '../components/common/Button.tsx';
import { EmptyState } from '../components/common/EmptyState.tsx';
import { MatchHistoryTable } from '../components/game/MatchHistoryTable.tsx';

interface FinalResultPageProps {
  result: FinalResultDto | null;
  reduceMotion?: boolean;
  onPlayAgain: () => void;
  onNavigate: (page: AppPage) => void;
}

const VICTORY_CONFETTI = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  left: `${4 + ((i * 4.1) % 92)}%`,
  dx: `${(i % 2 === 0 ? 1 : -1) * (20 + (i % 5) * 16)}px`,
  rot: `${(i % 2 === 0 ? 1 : -1) * (300 + (i % 4) * 110)}deg`,
  delay: `${(i % 8) * 0.09}s`,
  dur: `${2.2 + (i % 3) * 0.4}s`,
  color: i % 3 === 0 ? '#D4A84F' : i % 3 === 1 ? '#F5F5F7' : '#8B929E',
}));

export function FinalResultPage({
  result,
  reduceMotion = false,
  onPlayAgain,
  onNavigate,
}: FinalResultPageProps) {
  if (!result) {
    return (
      <EmptyState
        title="No finished match to show"
        description="Complete a match to review final standings, winning statistics, and round history."
        action={<Button onClick={onPlayAgain}>Start a Match</Button>}
      />
    );
  }

  const championNames = result.winners.map((w) => w.displayName).join(' & ');
  const isLastStanding = result.gameMode === 'LAST_STANDING';

  return (
    <div className="animate-rise-in space-y-8">
      {/* Champion Victory Celebration Seated on the Same Full-Size Card Table */}
      <div className="ccb-table-rail">
        <section className="ccb-table-mat ccb-table-mat-win flex min-h-[396px] flex-col items-center justify-center px-6 py-10 sm:min-h-[420px] sm:px-10">
          <div aria-hidden="true" className="ccb-semicircle-arc" />
          <div aria-hidden="true" className="ccb-table-ring" />

          {!reduceMotion && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              {VICTORY_CONFETTI.map((piece) => (
                <span
                  key={piece.id}
                  style={{
                    left: piece.left,
                    top: '-10px',
                    backgroundColor: piece.color,
                    ['--confetti-dx' as string]: piece.dx,
                    ['--confetti-rot' as string]: piece.rot,
                    ['--confetti-delay' as string]: piece.delay,
                    ['--confetti-dur' as string]: piece.dur,
                  }}
                  className="animate-confetti-fall absolute h-2.5 w-1.5 rounded-[1px]"
                />
              ))}
            </div>
          )}

          <div className="relative z-10 flex w-full max-w-4xl flex-col items-center gap-6 text-center">
            <div className="relative">
              <div
                aria-hidden="true"
                className="animate-win-ring absolute -inset-4 rounded-full border border-[#d4a84f]/35"
              />
              <TrophyVisual isJoint={result.isJointChampions} />
            </div>

            <div className="space-y-2">
              <p className="font-mono-stat text-xs font-semibold uppercase tracking-[0.14em] text-[#8b929e]">
                {result.isJointChampions
                  ? 'Joint Champions'
                  : result.decidedInSuddenDeath
                    ? 'Sudden Death Champion'
                    : isLastStanding
                      ? 'Last Player Standing'
                      : 'Match Champion'}
              </p>
              <h1 className="font-display text-balance text-4xl uppercase leading-none text-[#d4a84f] sm:text-6xl">
                {championNames}
              </h1>
              <p className="text-sm text-[#c8cdd6]">
                {result.totalRegulationRoundsPlayed} rounds played
                {result.totalSuddenDeathRoundsPlayed > 0 && (
                  <>
                    <span aria-hidden="true" className="mx-2 text-white/25">·</span>
                    <span>
                      {result.totalSuddenDeathRoundsPlayed} sudden-death{' '}
                      {result.totalSuddenDeathRoundsPlayed === 1 ? 'round' : 'rounds'}
                    </span>
                  </>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <CelebrationControls compact />
              <Button size="lg" onClick={onPlayAgain}>
                Play Again
              </Button>
              <Button variant="secondary" size="lg" onClick={() => onNavigate('home')}>
                Return Home
              </Button>
            </div>
          </div>
        </section>
      </div>

      {/* Final Standings & Winning Categories */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="ccb-reveal-left overflow-hidden rounded-2xl border border-white/10 bg-[#0d0f12] lg:col-span-7">
          <div className="border-b border-white/10 px-5 py-3.5">
            <h2 className="font-display text-xl uppercase leading-none text-white">Final Standings</h2>
          </div>
          <div className="divide-y divide-white/[0.08]">
            {result.finalStandings.map((standing, idx) => {
              const isWinner = result.winnerParticipantIds.includes(standing.participantId);
              return (
                <div
                  key={standing.participantId}
                  className={`flex items-center justify-between gap-4 px-5 py-4 ${
                    isWinner ? 'bg-[#171206]' : ''
                  }`}
                >
                  <div className="flex items-baseline gap-3 min-w-0">
                    <span className="font-mono-stat text-sm text-[#64748B]">{idx + 1}.</span>
                    <div className="min-w-0">
                      <p className="truncate text-base font-semibold text-white">
                        {standing.displayName}
                      </p>
                      <p className="text-xs text-[#94A3B8]">
                        {isWinner
                          ? result.isJointChampions
                            ? 'Joint champion'
                            : 'Champion'
                          : standing.isEliminated
                            ? 'Eliminated'
                            : 'Finalist'}
                        {isLastStanding && (
                          <>
                            <span aria-hidden="true" className="mx-1.5 text-white/25">·</span>
                            <span className="font-mono-stat">{standing.remainingCards} cards</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`font-mono-stat text-2xl font-bold ${
                        isWinner ? 'text-[#FCD34D]' : 'text-white'
                      }`}
                    >
                      {standing.score}
                    </span>
                    <span className="ml-1 text-xs text-[#64748B]">pts</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="ccb-reveal-right space-y-4 rounded-2xl border border-white/10 bg-[#0d0f12] p-5 lg:col-span-5">
          <h2 className="font-display text-xl uppercase leading-none text-white">Winning Categories</h2>
          <div className="divide-y divide-white/[0.08]">
            {result.winningCategories.map((item) => (
              <div
                key={`${item.phase}-${item.roundNumber}`}
                className="flex items-center justify-between gap-3 py-2.5 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-white">{item.categoryLabel}</p>
                  <p className="text-xs text-[#64748B]">
                    {item.phase === 'SUDDEN_DEATH' ? 'Sudden Death' : `Round ${item.roundNumber}`}
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    <span>{item.winnerDisplayNames.join(' & ')}</span>
                  </p>
                </div>
                <span className="font-mono-stat shrink-0 font-bold text-[#38BDF8]">
                  {item.bestValueDisplay}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="ccb-reveal">
        <MatchHistoryTable history={result.roundHistory} />
      </div>
    </div>
  );
}
