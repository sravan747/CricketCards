import { MatchPhase, RoundOutcome, type RoundResultDto } from '../../types/api.ts';

interface MatchHistoryTableProps {
  history: RoundResultDto[];
}

export function MatchHistoryTable({ history }: MatchHistoryTableProps) {
  if (history.length === 0) {
    return null;
  }

  return (
    <section aria-label="Match round history" className="rounded-2xl border border-[#F8FAFC]/12 bg-[#0C0D10] overflow-hidden">
      <div className="border-b border-[#F8FAFC]/10 px-4 py-3.5 sm:px-5">
        <h3 className="text-sm font-semibold text-[#F8FAFC]">Round-by-Round History</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#F8FAFC]/10 bg-[#050507] text-xs font-semibold text-[#64748B]">
              <th className="px-4 py-3 sm:px-5">Round</th>
              <th className="px-4 py-3">Chooser</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3 text-right">Best Value</th>
              <th className="px-4 py-3 sm:px-5">Result</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F8FAFC]/8">
            {history.map((round) => {
              const winnerNames = round.revealedCards
                .filter((c) => c.isBestValue)
                .map((c) => c.displayName);
              const isSD = round.phase === MatchPhase.SUDDEN_DEATH;
              return (
                <tr key={round.roundNumber} className="hover:bg-[#13151B]">
                  <td className="px-4 py-3 font-semibold text-[#F8FAFC] sm:px-5 whitespace-nowrap">
                    {isSD ? `SD ${round.suddenDeathRound}` : `R${round.regulationRound}`}
                  </td>
                  <td className="px-4 py-3 text-[#E2E8F0]">{round.chooserDisplayName}</td>
                  <td className="px-4 py-3 text-[#E2E8F0]">{round.categoryLabel}</td>
                  <td className="px-4 py-3 text-right font-mono-stat font-semibold text-[#38BDF8]">
                    {round.bestValueDisplay}
                  </td>
                  <td className="px-4 py-3 text-[#F8FAFC] sm:px-5">
                    {round.outcome === RoundOutcome.TIE
                      ? `Tie · ${winnerNames.join(' & ')}`
                      : winnerNames[0]}
                    {!isSD && (
                      <span className="ml-2 text-xs text-[#64748B]">
                        {round.outcome === RoundOutcome.TIE ? '(+1 each)' : '(+3)'}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
