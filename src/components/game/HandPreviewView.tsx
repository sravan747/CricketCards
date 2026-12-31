import { ChevronLeft, ChevronRight, Eye, EyeOff, FastForward, RotateCcw, Shuffle } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ParticipantHandDto, ParticipantStandingDto } from '../../types/api.ts';
import { PlayerCardBack } from '../cards/PlayerCardBack.tsx';
import { PlayerCardFace } from '../cards/PlayerCardFace.tsx';
import { Button } from '../common/Button.tsx';

interface HandPreviewViewProps {
  standings: ParticipantStandingDto[];
  inspectedIds: string[];
  activeHand: ParticipantHandDto | null;
  isLoading: boolean;
  onRequestHand: (participantId: string) => Promise<void>;
  onCloseHand: () => void;
  onBeginMatch: () => void;
}

interface FlyingCard {
  id: number;
  targetSeatIndex: number;
  targetName: string;
  slotNumber: number;
  tx: number;
  ty: number;
  rot: number;
}

function buildRandomDealSequence(count: number, cardsPerPlayer: number): number[] {
  const sequence: number[] = [];
  for (let round = 0; round < cardsPerPlayer; round += 1) {
    const seats = Array.from({ length: count }, (_, idx) => idx);
    for (let i = seats.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [seats[i], seats[j]] = [seats[j], seats[i]];
    }
    sequence.push(...seats);
  }
  return sequence;
}

function getSeatVector(seatIdx: number, totalSeats: number): { tx: number; ty: number; rot: number } {
  const spreads: Record<number, Array<{ tx: number; ty: number; rot: number }>> = {
    2: [
      { tx: -160, ty: 155, rot: -10 },
      { tx: 160, ty: 155, rot: 10 },
    ],
    3: [
      { tx: -210, ty: 155, rot: -12 },
      { tx: 0, ty: 170, rot: 2 },
      { tx: 210, ty: 155, rot: 12 },
    ],
    4: [
      { tx: -245, ty: 155, rot: -14 },
      { tx: -82, ty: 172, rot: -5 },
      { tx: 82, ty: 172, rot: 5 },
      { tx: 245, ty: 155, rot: 14 },
    ],
  };
  const table = spreads[totalSeats] ?? spreads[2];
  return table[seatIdx] ?? { tx: 0, ty: 155, rot: 0 };
}

export function HandPreviewView({
  standings,
  inspectedIds,
  activeHand,
  isLoading,
  onRequestHand,
  onCloseHand,
  onBeginMatch,
}: HandPreviewViewProps) {
  const [cardIndex, setCardIndex] = useState(0);
  const [selectedParticipantId, setSelectedParticipantId] = useState<string | null>(null);

  const ordered = useMemo(
    () => [...standings].sort((a, b) => a.seatIndex - b.seatIndex),
    [standings],
  );
  const dealtCount = ordered[0]?.remainingCards ?? 10;
  const totalToDeal = ordered.length * dealtCount;

  // Live random dealing animation state
  const [dealRunKey, setDealRunKey] = useState(0);
  const [isDealing, setIsDealing] = useState(false);
  const [hasFinishedDeal, setHasFinishedDeal] = useState(false);
  const [dealtCounts, setDealtCounts] = useState<Record<string, number>>(() =>
    Object.fromEntries(ordered.map((p) => [p.participantId, p.remainingCards])),
  );
  const [flyingCard, setFlyingCard] = useState<FlyingCard | null>(null);
  const [lastHitId, setLastHitId] = useState<string | null>(null);
  const [dealLog, setDealLog] = useState<string[]>([]);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
      window.clearInterval(id);
    }
    timersRef.current = [];
  };

  // Run the live random card distribution animation on mount (client only) and when replayed
  useEffect(() => {
    if (ordered.length === 0 || dealtCount <= 0) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setDealtCounts(Object.fromEntries(ordered.map((p) => [p.participantId, p.remainingCards])));
      setIsDealing(false);
      setHasFinishedDeal(true);
      setFlyingCard(null);
      return;
    }

    clearTimers();
    const sequence = buildRandomDealSequence(ordered.length, dealtCount);
    const localCounts: Record<string, number> = Object.fromEntries(
      ordered.map((p) => [p.participantId, 0]),
    );

    setDealtCounts({ ...localCounts });
    setIsDealing(true);
    setHasFinishedDeal(false);
    setDealLog(['Shuffling master deck...']);
    setFlyingCard(null);

    let step = 0;
    const stepMs = totalToDeal > 20 ? 115 : 155;

    const startDelay = window.setTimeout(() => {
      const interval = window.setInterval(() => {
        if (step >= sequence.length) {
          window.clearInterval(interval);
          setFlyingCard(null);
          setIsDealing(false);
          setHasFinishedDeal(true);
          setLastHitId(null);
          return;
        }

        const seatIdx = sequence[step];
        const target = ordered[seatIdx];
        if (!target) {
          step += 1;
          return;
        }

        localCounts[target.participantId] = (localCounts[target.participantId] ?? 0) + 1;
        const slotNumber = localCounts[target.participantId];
        const vec = getSeatVector(seatIdx, ordered.length);

        setFlyingCard({
          id: step + dealRunKey * 1000,
          targetSeatIndex: seatIdx,
          targetName: target.displayName,
          slotNumber,
          tx: vec.tx,
          ty: vec.ty,
          rot: vec.rot,
        });
        setDealtCounts({ ...localCounts });
        setLastHitId(target.participantId);
        setDealLog((prev) => [
          `Card #${slotNumber} dealt randomly → ${target.displayName}`,
          ...prev.slice(0, 3),
        ]);
        step += 1;
      }, stepMs);

      timersRef.current.push(interval);
    }, 320);

    timersRef.current.push(startDelay);

    return () => {
      clearTimers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dealRunKey, ordered.length, dealtCount]);

  const handleSkipAnimation = () => {
    clearTimers();
    setDealtCounts(Object.fromEntries(ordered.map((p) => [p.participantId, p.remainingCards])));
    setFlyingCard(null);
    setLastHitId(null);
    setIsDealing(false);
    setHasFinishedDeal(true);
  };

  const handleReplayDeal = () => {
    setDealRunKey((k) => k + 1);
  };

  const allViewed = ordered.every((p) => inspectedIds.includes(p.participantId));
  const nextUnseen = ordered.find((p) => !inspectedIds.includes(p.participantId));
  const dealtSoFar = Object.values(dealtCounts).reduce((acc, n) => acc + n, 0);
  const progressPct = totalToDeal > 0 ? Math.min(100, Math.round((dealtSoFar / totalToDeal) * 100)) : 100;

  // Active player privately browsing their dealt hand
  if (activeHand) {
    const currentCard = activeHand.cards[cardIndex] ?? activeHand.cards[0];
    const isTopCard = cardIndex === 0;
    const total = activeHand.totalCards || activeHand.cards.length;
    const isReserve = total >= 10 ? cardIndex >= 8 : cardIndex >= total - 1;
    const eyebrow = isTopCard
      ? `Card 1 of ${total} · Top card (plays Round 1)`
      : isReserve
        ? `Card ${cardIndex + 1} of ${total} · Reserve (Sudden Death)`
        : `Card ${cardIndex + 1} of ${total}`;

    return (
      <section aria-label="Your dealt hand" className="animate-fade-in mx-auto max-w-xl space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#38BDF8]">{activeHand.displayName}&apos;s hand</p>
            <h2 className="font-display text-3xl uppercase leading-none text-white sm:text-4xl">
              Your {total} <span className="text-[#F59E0B]">Dealt Cards</span>
            </h2>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setCardIndex(0);
              setSelectedParticipantId(null);
              onCloseHand();
            }}
          >
            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            Hide cards
          </Button>
        </div>

        <div key={cardIndex} className="animate-hand-flip mx-auto w-full max-w-[360px]">
          <PlayerCardFace
            player={currentCard}
            eyebrow={eyebrow}
            stackCount={activeHand.cards.length - cardIndex}
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <Button
            variant="secondary"
            size="sm"
            disabled={cardIndex === 0}
            onClick={() => setCardIndex((i) => Math.max(0, i - 1))}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Prev
          </Button>

          <div className="flex flex-wrap justify-center gap-1" role="tablist" aria-label="Hand positions">
            {activeHand.cards.map((_, idx) => {
              const active = idx === cardIndex;
              return (
                <button
                  key={idx}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCardIndex(idx)}
                  className={`h-8 w-8 rounded-lg font-mono-stat text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-white text-[#050507] scale-105'
                      : (activeHand.totalCards >= 10 ? idx >= 8 : idx >= activeHand.totalCards - 1)
                        ? 'bg-[#251A06] text-[#FCD34D] border border-[#F59E0B]/40'
                        : 'bg-[#13151B] text-[#94A3B8] hover:text-white hover:bg-[#1E222D]'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <Button
            variant="secondary"
            size="sm"
            disabled={cardIndex >= activeHand.cards.length - 1}
            onClick={() => setCardIndex((i) => Math.min(activeHand.cards.length - 1, i + 1))}
          >
            Next
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="flex justify-center pt-1">
          <Button
            size="lg"
            onClick={() => {
              setCardIndex(0);
              setSelectedParticipantId(null);
              onCloseHand();
            }}
          >
            Done — Put stack face-down
          </Button>
        </div>
      </section>
    );
  }

  // Pass-device gate for a selected player
  if (selectedParticipantId) {
    const target = ordered.find((p) => p.participantId === selectedParticipantId)!;
    return (
      <section
        aria-label="Pass device to view hand"
        className="animate-fade-in mx-auto flex max-w-md flex-col items-center space-y-6 py-4 text-center"
      >
        <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#38BDF8]">
          Private hand peek
        </p>
        <h2 className="font-display text-4xl uppercase leading-none text-white sm:text-5xl">
          Pass to <span className="text-[#F59E0B]">{target.displayName}</span>
        </h2>
        <div className="animate-float-main py-2">
          <PlayerCardBack
            ownerName={target.displayName}
            remainingCards={target.remainingCards}
            isChooser
          />
        </div>
        <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Button
            size="lg"
            disabled={isLoading}
            onClick={() => {
              setCardIndex(0);
              void onRequestHand(target.participantId);
            }}
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            {isLoading ? 'Opening stack...' : `View my ${target.remainingCards} cards`}
          </Button>
          <Button variant="ghost" size="lg" onClick={() => setSelectedParticipantId(null)}>
            Back
          </Button>
        </div>
      </section>
    );
  }

  // Live Random Card Distribution Arena + Ready Stacks
  return (
    <section
      aria-label="Cards dealt"
      className="animate-rise-in mx-auto max-w-4xl space-y-7 py-2 text-center"
    >
      <div className="space-y-2">
        <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-[#38BDF8]">
          <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
          {isDealing
            ? `Dealing live · ${dealtSoFar}/${totalToDeal} cards distributed`
            : `${dealtCount} cards dealt to each player`}
        </p>
        <h1 className="font-display text-4xl uppercase leading-none text-white sm:text-5xl">
          {isDealing ? (
            <>
              Balanced <span className="text-[#38BDF8]">Live Deal</span>
            </>
          ) : (
            <>
              Check your <span className="text-[#38BDF8]">cards</span>
            </>
          )}
        </h1>
        <p className="mx-auto max-w-lg text-xs text-[#94A3B8] sm:text-sm">
          {isDealing
            ? 'Cards are shuffled and distributed face-down across the table.'
            : 'Each player can look through their stack once before Round 1. Matches are played from your top card down.'}
        </p>
      </div>

      {/* Physical Card Table Dealing Arena */}
      <div className="ccb-table-rail">
        <div className="ccb-table-mat p-6 sm:p-8">
          <div aria-hidden="true" className="ccb-table-ring" />
          <div className="relative z-10">
        {/* Progress Rail */}
        <div className="mb-6 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-medium text-[#94A3B8]">
            <span className="font-mono-stat uppercase tracking-[0.08em]">
              {isDealing ? 'Shuffling & Dealing' : 'Distribution Complete'}
            </span>
            <span className="font-mono-stat font-semibold text-white">
              {progressPct}%
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] via-[#818CF8] to-[#F59E0B] transition-all duration-150"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Central Master Deck + Flying Card Trajectory */}
        <div className="relative flex flex-col items-center">
          <div className="relative mb-10 flex h-28 items-center justify-center">
            <div
              className={`relative flex h-24 w-16 items-center justify-center rounded-xl border border-[#38BDF8]/50 bg-gradient-to-br from-[#181E2E] to-[#08090C] shadow-[0_14px_30px_rgba(0,0,0,0.75)] ${
                isDealing ? 'animate-shuffle-riffle' : ''
              }`}
            >
              <span className="font-mono-stat text-xs font-bold text-[#38BDF8]">
                {Math.max(0, totalToDeal - dealtSoFar)}
              </span>
            </div>

            {flyingCard && (
              <div
                key={flyingCard.id}
                aria-hidden="true"
                style={{
                  ['--deal-tx' as string]: `${flyingCard.tx}px`,
                  ['--deal-ty' as string]: `${flyingCard.ty}px`,
                  ['--deal-rot' as string]: `${flyingCard.rot}deg`,
                }}
                className="animate-fly-deal pointer-events-none absolute left-1/2 top-1/2 z-20 flex h-20 w-14 items-center justify-center rounded-lg border border-white/60 bg-gradient-to-br from-[#38BDF8]/30 via-[#13151B] to-[#050507] shadow-[0_12px_28px_rgba(56,189,248,0.35)]"
              >
                <span className="font-mono-stat text-[10px] font-bold text-white">
                  #{flyingCard.slotNumber}
                </span>
              </div>
            )}
          </div>

          {/* Player Seat Stacks */}
          <div
            className={`grid w-full justify-items-center gap-5 ${
              ordered.length === 2
                ? 'mx-auto max-w-lg grid-cols-2'
                : ordered.length === 3
                  ? 'mx-auto max-w-2xl grid-cols-3'
                  : 'grid-cols-2 sm:grid-cols-4'
            }`}
          >
            {ordered.map((player) => {
              const seen = inspectedIds.includes(player.participantId);
              const liveCount = dealtCounts[player.participantId] ?? player.remainingCards;
              const isHit = lastHitId === player.participantId && isDealing;

              return (
                <button
                  key={player.participantId}
                  type="button"
                  disabled={isDealing}
                  onClick={() => setSelectedParticipantId(player.participantId)}
                  className={`group flex w-full flex-col items-center gap-3 rounded-2xl border p-4 transition-all ${
                    isHit
                      ? 'animate-seat-hit border-[#38BDF8] bg-[#111827] shadow-[0_0_24px_rgba(56,189,248,0.22)]'
                      : seen
                        ? 'border-[#38BDF8]/40 bg-[#0D131D]/90'
                        : 'border-white/10 bg-[#07090F]/80 hover:border-white/25'
                  } ${isDealing ? 'cursor-default' : 'cursor-pointer'}`}
                >
                  <div className={isDealing ? '' : 'transition-transform duration-200 group-hover:-translate-y-1.5'}>
                    <PlayerCardBack
                      ownerName={player.displayName}
                      remainingCards={liveCount}
                      compact
                    />
                  </div>
                  <div className="space-y-0.5 text-center">
                    <p className="font-mono-stat text-xs font-semibold text-white">
                      {liveCount}/{player.remainingCards} dealt
                    </p>
                    <span
                      className={`block text-[11px] font-semibold ${
                        isDealing
                          ? 'text-[#64748B]'
                          : seen
                            ? 'text-[#38BDF8]'
                            : 'text-[#CBD5E1] group-hover:text-white'
                      }`}
                    >
                      {isDealing
                        ? 'Receiving...'
                        : seen
                          ? 'Viewed · View again'
                          : 'View cards'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Live Deal Feed Log */}
          {dealLog.length > 0 && (
            <div className="mt-6 w-full max-w-md rounded-xl border border-white/10 bg-[#05060A]/90 px-4 py-2.5 text-left">
              <p className="truncate font-mono-stat text-[11px] text-[#38BDF8]">
                {dealLog[0]}
              </p>
            </div>
          )}
        </div>

        {/* Animation Controls */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {isDealing ? (
            <Button variant="secondary" size="sm" onClick={handleSkipAnimation}>
              <FastForward className="h-3.5 w-3.5" aria-hidden="true" />
              Skip animation
            </Button>
          ) : (
            hasFinishedDeal && (
              <Button variant="ghost" size="sm" onClick={handleReplayDeal}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Replay deal animation
              </Button>
            )
          )}
        </div>
        </div>
        </div>
      </div>

      {/* Primary Next Actions */}
      <div className="flex flex-col items-center justify-center gap-3 pt-1 sm:flex-row">
        {nextUnseen ? (
          <Button
            size="lg"
            disabled={isDealing}
            onClick={() => setSelectedParticipantId(nextUnseen.participantId)}
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            Pass to {nextUnseen.displayName}
          </Button>
        ) : null}
        <Button
          variant={allViewed ? 'primary' : 'secondary'}
          size="lg"
          disabled={isDealing}
          onClick={onBeginMatch}
        >
          {allViewed ? 'Start Round 1' : 'Skip & start Round 1'}
        </Button>
      </div>
    </section>
  );
}
