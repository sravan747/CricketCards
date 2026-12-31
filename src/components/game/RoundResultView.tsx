import { ArrowDown, ArrowRight, ArrowUp, Pause, Play, Trophy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  ComparisonDirection,
  MatchPhase,
  RoundOutcome,
  type RoundResultDto,
} from '../../types/api.ts';
import { formatComparisonDirection, formatDecimal, formatInteger } from '../../utils/formatters.ts';
import { PlayerAvatar } from '../cards/PlayerAvatar.tsx';
import { Button } from '../common/Button.tsx';
import { WinnerBurst } from './WinnerBurst.tsx';

const AUTO_NEXT_SECONDS = 4;

interface RoundResultViewProps {
  result: RoundResultDto;
  onContinue: () => void;
  isContinuing: boolean;
}

export function RoundResultView({
  result,
  onContinue,
  isContinuing,
}: RoundResultViewProps) {
  const [secondsLeft, setSecondsLeft] = useState(AUTO_NEXT_SECONDS);
  const [isPaused, setIsPaused] = useState(false);
  const [isHiding, setIsHiding] = useState(false);
  const hasTriggeredRef = useRef(false);
  const onContinueRef = useRef(onContinue);
  onContinueRef.current = onContinue;

  useEffect(() => {
    setSecondsLeft(AUTO_NEXT_SECONDS);
    setIsPaused(false);
    setIsHiding(false);
    hasTriggeredRef.current = false;
  }, [result.matchId, result.roundNumber]);

  const triggerContinue = () => {
    if (hasTriggeredRef.current) return;
    hasTriggeredRef.current = true;
    setIsHiding(true);
    window.setTimeout(() => {
      onContinueRef.current();
    }, 300);
  };

  useEffect(() => {
    if (isPaused || isContinuing || hasTriggeredRef.current) return;
    if (secondsLeft <= 0) {
      triggerContinue();
      return;
    }
    const timer = window.setTimeout(() => setSecondsLeft((prev) => prev - 1), 1000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, isPaused, isContinuing]);

  const isTie = result.outcome === RoundOutcome.TIE;
  const isSuddenDeath = result.phase === MatchPhase.SUDDEN_DEATH;
  const isLowerBetter = result.comparisonDirection === ComparisonDirection.LOWER_BETTER;
  const isLastStanding = result.gameMode === 'LAST_STANDING';
  const winnerNames = result.revealedCards.filter((c) => c.isBestValue).map((c) => c.displayName);

  const ctaLabel =
    result.nextActionHint === 'ENTER_SUDDEN_DEATH'
      ? 'Start Sudden Death'
      : result.nextActionHint === 'CONTINUE_SUDDEN_DEATH'
        ? 'Next Sudden Death'
        : result.nextActionHint === 'VIEW_FINAL_RESULT'
          ? 'View Final Result'
          : 'Next Round';

  const standingsMap = new Map(result.updatedStandings.map((s) => [s.participantId, s]));

  return (
    <section
      aria-label="Round reveal result"
      className={`relative flex w-full flex-col items-center justify-center gap-4 ${
        isHiding ? 'animate-slow-hide' : ''
      }`}
    >
      {/* Minimal Monochrome Revealed Collector Cards */}
      <div className="flex flex-wrap items-stretch justify-center gap-3.5 sm:gap-6">
        {result.revealedCards.map((entry, idx) => {
          const standing = standingsMap.get(entry.participantId);
          const isWin = entry.isBestValue && !isTie;
          const isOpp = entry.participantId !== result.chooserParticipantId;
          const deltaLabel = isLastStanding
            ? isWin && result.cardsWon > 0
              ? `+${result.cardsWon} cards (${standing?.remainingCards ?? 0})`
              : `${standing?.remainingCards ?? 0} left`
            : entry.pointsAwarded > 0
              ? `+${entry.pointsAwarded} ${entry.pointsAwarded === 1 ? 'pt' : 'pts'}`
              : `${standing?.score ?? 0} pts`;

          const secondaryLabel =
            result.selectedCategory === 'RUNS'
              ? 'Avg'
              : result.selectedCategory === 'WICKETS'
                ? 'Econ'
                : 'Runs';
          const secondaryValue =
            result.selectedCategory === 'RUNS'
              ? formatDecimal(entry.card.stats.battingAverage)
              : result.selectedCategory === 'WICKETS'
                ? formatDecimal(entry.card.stats.bowlingEconomy)
                : formatInteger(entry.card.stats.runs);

          return (
            <div
              key={entry.participantId}
              style={{
                ['--slap-rot' as string]: idx % 2 === 0 ? '-1.5deg' : '1.5deg',
                animationDelay: `${idx * 70}ms`,
              }}
              className={`relative ${isOpp ? 'animate-slap-opp' : 'animate-slap-self'} w-[166px] sm:w-[192px]`}
            >
              {isWin && <WinnerBurst variant="win" />}
              {isTie && entry.isBestValue && idx === 0 && <WinnerBurst variant="tie" />}

              {isWin && (
                <div
                  aria-hidden="true"
                  className="animate-win-ring pointer-events-none absolute -inset-1 rounded-[18px] border border-[#d4a84f]/55"
                />
              )}

              <div className={isWin ? 'animate-win-card-lift' : ''}>
                <div
                  className={`animate-reveal-flip relative flex h-full flex-col overflow-hidden rounded-2xl border p-3 text-center ${
                    isWin
                      ? 'border-[#d4a84f] bg-[#151412] shadow-[0_12px_28px_rgba(0,0,0,0.65)]'
                      : isTie && entry.isBestValue
                        ? 'border-white/40 bg-[#13151a]'
                        : 'border-white/10 bg-[#0d0f12] opacity-70'
                  }`}
                >
                  <div className="mb-2.5 flex items-center justify-between gap-1 text-[10px] font-semibold">
                    <span className="font-mono-stat uppercase tracking-[0.06em] text-[#8b929e]">
                      {entry.card.countryCode}
                    </span>
                    <span className="flex min-w-0 items-center gap-1 truncate text-[#8b929e]">
                      {isWin && (
                        <Trophy className="h-3 w-3 shrink-0 text-[#d4a84f]" aria-hidden="true" />
                      )}
                      <span className={isWin ? 'text-[#d4a84f]' : ''}>{entry.displayName}</span>
                    </span>
                  </div>

                  <div
                    className={`mx-auto mb-2 rounded-xl border bg-[#07080a] p-0.5 ${
                      isWin ? 'border-[#d4a84f]/65' : 'border-white/15'
                    }`}
                  >
                    <PlayerAvatar name={entry.card.name} image={entry.card.image} size="lg" />
                  </div>

                  <p className="font-display line-clamp-2 min-h-[34px] text-[14px] uppercase leading-tight text-[#f5f5f7]">
                    {entry.card.name}
                  </p>
                  <p className="truncate text-[10px] text-[#8b929e]">
                    {entry.card.country}
                  </p>

                  <div className="mt-2 border-t border-white/10 pt-2">
                    <div className="grid grid-cols-2 gap-1.5 text-left">
                      <div className="rounded-lg border border-white/[0.06] bg-[#07080a] px-2 py-1.5">
                        <p className="truncate text-[9px] font-medium text-[#8b929e]">
                          {result.categoryLabel}
                        </p>
                        <p
                          className={`font-mono-stat truncate text-sm font-bold leading-tight ${
                            isWin ? 'animate-count-bump text-[#d4a84f]' : 'text-[#f5f5f7]'
                          }`}
                        >
                          {entry.categoryValueDisplay}
                        </p>
                      </div>
                      <div className="rounded-lg border border-white/[0.06] bg-[#07080a] px-2 py-1.5">
                        <p className="truncate text-[9px] font-medium text-[#8b929e]">
                          {secondaryLabel}
                        </p>
                        <p className="font-mono-stat truncate text-sm font-bold leading-tight text-[#8b929e]">
                          {secondaryValue}
                        </p>
                      </div>
                    </div>
                  </div>

                  <p
                    className={`font-mono-stat mt-2 text-[10px] font-semibold ${
                      isWin ? 'animate-count-bump text-[#d4a84f]' : 'text-[#8b929e]'
                    }`}
                  >
                    {deltaLabel}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Minimal Result & Next Round Bar */}
      <div className="animate-celebration-in w-full max-w-xl overflow-hidden rounded-xl border border-white/12 bg-[#0d0f12]">
        <div className="flex flex-col items-center justify-between gap-2.5 px-4 py-2.5 text-center sm:flex-row sm:text-left">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center justify-center gap-x-1.5 text-[11px] text-[#8b929e] sm:justify-start">
              <span className="font-semibold text-[#f5f5f7]">
                {isSuddenDeath ? `SD ${result.suddenDeathRound}` : `R${result.regulationRound}`}
              </span>
              <span>·</span>
              <span>{result.categoryLabel}</span>
              <span className="inline-flex items-center gap-0.5">
                {isLowerBetter ? (
                  <ArrowDown className="h-3 w-3 text-[#d4a84f]" aria-hidden="true" />
                ) : (
                  <ArrowUp className="h-3 w-3 text-[#8b929e]" aria-hidden="true" />
                )}
                {formatComparisonDirection(result.comparisonDirection)}
              </span>
            </p>
            <p className="font-display text-lg uppercase leading-tight text-[#f5f5f7]">
              {isTie ? (
                <>Tie · <span className="text-white">{winnerNames.join(' & ')}</span></>
              ) : (
                <><span className="text-[#d4a84f]">{winnerNames[0]}</span> takes the trick</>
              )}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsPaused((p) => !p)}
              aria-label={isPaused ? 'Resume countdown' : 'Pause countdown'}
            >
              {isPaused ? (
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="font-mono-stat">{secondsLeft}s</span>
                </>
              )}
            </Button>

            <Button size="sm" onClick={triggerContinue} disabled={isContinuing || isHiding}>
              {isContinuing ? 'Next...' : ctaLabel}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>

        <div className="h-[2px] w-full bg-[#07080a]" aria-hidden="true">
          <div
            key={`${result.roundNumber}-${isPaused ? 'p' : 'r'}`}
            style={{ animationPlayState: isPaused || isContinuing ? 'paused' : 'running' }}
            className={`h-full w-full ${
              isPaused ? 'bg-white/25 scale-x-100' : 'animate-countdown-bar bg-[#d4a84f]'
            }`}
          />
        </div>
      </div>
    </section>
  );
}
