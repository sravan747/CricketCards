import { Trophy } from 'lucide-react';
import type { FinalResultDto } from '../types/api.ts';
import type { AppPage } from '../types/game.ts';
import { Button } from '../components/common/Button.tsx';
import { EmptyState } from '../components/common/EmptyState.tsx';
import { MatchHistoryTable } from '../components/game/MatchHistoryTable.tsx';
import { WinnerBurst } from '../components/game/WinnerBurst.tsx';

interface FinalResultPageProps {
  result: FinalResultDto | null;
  onPlayAgain: () => void;
  onNavigate: (page: AppPage) => void;
}

export function FinalResultPage({
  result,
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

  return (
    <div className="animate-rise-in space-y-10">
      {/* Winner Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-[#38BDF8]/50 bg-gradient-to-br from-[#0D3828] via-[#0D131D] to-[#050507] p-7 shadow-[0_24px_60px_rgba(0,0,0,0.5)] sm:p-10">
        <WinnerBurst variant={result.isJointChampions ? 'tie' : 'win'} />
        <div className="relative z-10 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-3">
            <p className="inline-flex items-center gap-2 text-xs font-bold tracking-wide text-[#FCD34D]">
              <Trophy className="animate-trophy-pop h-5 w-5 text-[#F59E0B]" aria-hidden="true" />
              {result.isJointChampions
                ? 'Joint Champions'
                : result.decidedInSuddenDeath
                  ? 'Sudden Death Champion'
                  : 'Match Champion'}
            </p>
            <h1 className="font-display text-balance text-5xl uppercase leading-none text-[#F8FAFC] sm:text-7xl">
              {championNames}
            </h1>
            <p className="text-sm text-[#E2E8F0]">
              {result.totalRegulationRoundsPlayed} regulation rounds
              {result.totalSuddenDeathRoundsPlayed > 0 && (
                <>
                  <span aria-hidden="true" className="mx-2 text-[#334155]">·</span>
                  <span>
                    {result.totalSuddenDeathRoundsPlayed}{' '}
                    {result.totalSuddenDeathRoundsPlayed === 1
                      ? 'sudden-death round'
                      : 'sudden-death rounds'}
                  </span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Button size="lg" onClick={onPlayAgain}>
              Play Again
            </Button>
            <Button variant="secondary" size="lg" onClick={() => onNavigate('home')}>
              Return Home
            </Button>
          </div>
        </div>
      </section>

      {/* Final Standings & Winner Stats */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#F8FAFC]/12 bg-[#0C0D10] overflow-hidden lg:col-span-7">
          <div className="border-b border-[#F8FAFC]/10 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">Final Standings</h2>
          </div>
          <div className="divide-y divide-[#F8FAFC]/8">
            {result.finalStandings.map((standing, idx) => {
              const isWinner = result.winnerParticipantIds.includes(standing.participantId);
              return (
                <div
                  key={standing.participantId}
                  className={`flex items-center justify-between gap-4 px-5 py-4 ${
                    isWinner ? 'bg-[#083424]' : ''
                  }`}
                >
                  <div className="flex items-baseline gap-3 min-w-0">
                    <span className="font-mono-stat text-sm text-[#64748B]">{idx + 1}.</span>
                    <div className="min-w-0">
                      <p className="truncate text-base font-semibold text-[#F8FAFC]">
                        {standing.displayName}
                      </p>
                      <p className="text-xs text-[#94A3B8]">
                        {isWinner
                          ? result.isJointChampions
                            ? 'Joint champion'
                            : 'Champion'
                          : standing.isEliminated
                            ? 'Eliminated before sudden death'
                            : 'Finalist'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-mono-stat text-2xl font-bold text-[#FCD34D]">
                      {standing.score}
                    </span>
                    <span className="ml-1 text-xs text-[#64748B]">pts</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-[#F8FAFC]/12 bg-[#0C0D10] p-5 lg:col-span-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#F8FAFC]">Winning Categories</h2>
          <div className="divide-y divide-[#F8FAFC]/8">
            {result.winningCategories.map((item) => (
              <div
                key={`${item.phase}-${item.roundNumber}`}
                className="flex items-center justify-between gap-3 py-2.5 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-[#F8FAFC]">{item.categoryLabel}</p>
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

      <MatchHistoryTable history={result.roundHistory} />
    </div>
  );
}
