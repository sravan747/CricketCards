import { ArrowDown, ArrowRight, ArrowUp, Pause, Play, Trophy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  ComparisonDirection,
  MatchPhase,
  RoundOutcome,
  type RoundResultDto,
} from '../../types/api.ts';
import { formatComparisonDirection } from '../../utils/formatters.ts';
import { PlayerCardFace } from '../cards/PlayerCardFace.tsx';
import { Button } from '../common/Button.tsx';
import { WinnerBurst } from './WinnerBurst.tsx';

const AUTO_NEXT_SECONDS = 5;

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
  const hasTriggeredRef = useRef(false);
  const onContinueRef = useRef(onContinue);
  onContinueRef.current = onContinue;

  useEffect(() => {
    setSecondsLeft(AUTO_NEXT_SECONDS);
    setIsPaused(false);
    hasTriggeredRef.current = false;
  }, [result.matchId, result.roundNumber]);

  useEffect(() => {
    if (isPaused || isContinuing || hasTriggeredRef.current) {
      return;
    }
    if (secondsLeft <= 0) {
      hasTriggeredRef.current = true;
      onContinueRef.current();
      return;
    }

    const timer = window.setTimeout(() => {
      setSecondsLeft((prev) => prev - 1);
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [secondsLeft, isPaused, isContinuing]);

  const isTie = result.outcome === RoundOutcome.TIE;
  const isSuddenDeath = result.phase === MatchPhase.SUDDEN_DEATH;
  const isLowerBetter = result.comparisonDirection === ComparisonDirection.LOWER_BETTER;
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
    <section aria-label="Round reveal result" className="animate-fade-in space-y-6">
      {/* Result Strip with 5s countdown track */}
      <div className="overflow-hidden rounded-2xl border border-[#F8FAFC]/12 bg-[#0C0D10]">
        <div className="flex flex-col items-center justify-between gap-4 px-5 py-4 text-center sm:flex-row sm:text-left">
          <div className="space-y-1">
            <p className="flex flex-wrap items-center justify-center gap-x-2 text-xs font-semibold text-[#94A3B8] sm:justify-start">
              <span className={isSuddenDeath ? 'text-[#FCD34D]' : 'text-[#38BDF8]'}>
                {isSuddenDeath ? `Sudden Death ${result.suddenDeathRound}` : `Round ${result.regulationRound}`}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#F8FAFC]">{result.categoryLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                {isLowerBetter ? (
                  <ArrowDown className="h-3 w-3 text-[#FB7185]" aria-hidden="true" />
                ) : (
                  <ArrowUp className="h-3 w-3 text-[#38BDF8]" aria-hidden="true" />
                )}
                {formatComparisonDirection(result.comparisonDirection)}
              </span>
            </p>
            <h2 className="font-display flex items-center justify-center gap-2 text-3xl uppercase leading-none text-[#F8FAFC] sm:justify-start sm:text-4xl">
              {!isTie && (
                <Trophy
                  className="animate-trophy-pop h-6 w-6 shrink-0 text-[#F59E0B]"
                  aria-hidden="true"
                />
              )}
              <span>
                {isTie
                  ? `Tie · ${winnerNames.join(' & ')}`
                  : `${winnerNames[0]} wins the round`}
              </span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 shrink-0">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsPaused((prev) => !prev)}
              aria-label={isPaused ? 'Resume auto-advance countdown' : 'Pause auto-advance countdown'}
            >
              {isPaused ? (
                <>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  Resume
                </>
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  {secondsLeft}s
                </>
              )}
            </Button>

            <Button
              size="md"
              onClick={() => {
                hasTriggeredRef.current = true;
                onContinue();
              }}
              disabled={isContinuing}
            >
              {isContinuing ? 'Next...' : ctaLabel}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>

        {/* 5-second countdown track */}
        <div className="h-[3px] w-full bg-[#050507]" aria-hidden="true">
          <div
            key={`${result.roundNumber}-${isPaused ? 'paused' : 'running'}`}
            style={{
              animationPlayState: isPaused || isContinuing ? 'paused' : 'running',
            }}
            className={`h-full w-full ${
              isPaused ? 'bg-[#64748B] scale-x-100' : 'animate-countdown-bar bg-[#F59E0B]'
            }`}
          />
        </div>
      </div>

      {/* Showdown Cards Side by Side with 3D Flip + Winner Celebration */}
      <div
        className={`grid gap-6 pt-3 ${
          result.revealedCards.length === 2
            ? 'mx-auto max-w-2xl grid-cols-1 sm:grid-cols-2'
            : result.revealedCards.length === 3
              ? 'grid-cols-1 md:grid-cols-3'
              : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4'
        }`}
      >
        {result.revealedCards.map((entry, idx) => {
          const standing = standingsMap.get(entry.participantId);
          const pointsText = isSuddenDeath
            ? entry.isBestValue
              ? isTie
                ? 'Tied'
                : 'Champion'
              : 'Out'
            : entry.pointsAwarded > 0
              ? `+${entry.pointsAwarded} ${entry.pointsAwarded === 1 ? 'pt' : 'pts'}`
              : '0 pts';

          const totalText = standing ? `${standing.score} pts` : undefined;

          return (
            <div
              key={entry.participantId}
              className={`relative h-full ${
                entry.isBestValue
                  ? isTie
                    ? 'animate-tie-glow z-10'
                    : 'animate-winner-lift z-10'
                  : 'opacity-80 transition-opacity duration-500'
              }`}
            >
              {entry.isBestValue && <WinnerBurst variant={isTie ? 'tie' : 'win'} />}

              <div
                style={{ animationDelay: `${idx * 110}ms` }}
                className="animate-card-reveal h-full"
              >
                <PlayerCardFace
                  player={entry.card}
                  highlightCategory={result.selectedCategory}
                  isWinner={entry.isBestValue}
                  isTie={isTie && entry.isBestValue}
                  eyebrow={entry.isBestValue && !isTie ? `${entry.displayName} · Winner` : entry.displayName}
                  pointsBadge={totalText ? `${pointsText} · ${totalText}` : pointsText}
                  compact
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
