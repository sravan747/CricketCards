import { ArrowDown, ArrowUp, Eye, EyeOff, Trophy } from 'lucide-react';
import {
  ComparisonDirection,
  RoundOutcome,
  type AvailableCategoryDto,
  type PlayerDto,
  type RoundResultDto,
  type StatCategory,
  type TurnStateDto,
} from '../../types/api.ts';
import { CATEGORY_LIST } from '../../types/game.ts';
import { formatDecimal, formatInteger, formatStatValue } from '../../utils/formatters.ts';
import { PlayerAvatar } from './PlayerAvatar.tsx';

interface CompactStatPickerProps {
  turn: TurnStateDto | null;
  roundResult: RoundResultDto | null;
  chooserDisplayName: string;
  remainingCards: number;
  score: number;
  isLastStanding: boolean;
  isChooserReady: boolean;
  selectedCategory: StatCategory | null;
  onSelectCategory: (category: StatCategory) => void;
  onRevealTurn: () => void;
  onHideTurn: () => void;
  disabled?: boolean;
  nextChooserName?: string | null;
}

/**
 * Always-visible bottom stat dock directly beneath the semicircle card table.
 * Minimal monochrome palette with single muted gold accent for lower-is-better stats & winners.
 * Shows active chooser's stats, or after a round shows the winner's increased card count
 * until the next chooser's stats slide smoothly in.
 */
export function CompactStatPicker({
  turn,
  roundResult,
  chooserDisplayName,
  remainingCards,
  score,
  isLastStanding,
  isChooserReady,
  selectedCategory,
  onSelectCategory,
  onRevealTurn,
  onHideTurn,
  disabled = false,
  nextChooserName = null,
}: CompactStatPickerProps) {
  // Post-round state: keep the dock mounted showing winner's bumped card count & winning stat
  if (roundResult) {
    const isTie = roundResult.outcome === RoundOutcome.TIE;
    const winnerEntry =
      roundResult.revealedCards.find((c) => c.isBestValue) ?? roundResult.revealedCards[0];
    const winnerStanding = roundResult.updatedStandings.find(
      (s) => s.participantId === winnerEntry?.participantId,
    );
    const card: PlayerDto | undefined = winnerEntry?.card;
    const delta = winnerEntry?.cardsDelta ?? 0;
    const newCount = winnerStanding?.remainingCards ?? remainingCards;
    const prevCount = Math.max(0, newCount - Math.max(0, delta));
    const displayCount = isLastStanding
      ? isTie
        ? `${newCount} cards`
        : `${prevCount} → ${newCount} cards`
      : `${winnerStanding?.score ?? score} pts`;

    return (
      <div
        key={`result-dock-${roundResult.roundNumber}`}
        className="animate-next-card-in grid min-h-[214px] gap-3 rounded-2xl border border-white/10 bg-[#0d0f12] p-3 md:grid-cols-12 md:items-stretch"
      >
        <div
          className={`flex flex-col justify-between rounded-xl border p-3 md:col-span-4 md:text-center ${
            isTie ? 'border-white/18 bg-[#12151a]' : 'border-[#d4a84f]/45 bg-[#161410]'
          }`}
        >
          <div className="flex w-full items-center justify-between text-[10px] font-semibold">
            <span className="font-mono-stat uppercase tracking-[0.06em] text-[#8b929e]">
              {card?.countryCode ?? '—'}
            </span>
            <span className="inline-flex items-center gap-1 text-[#d4a84f]">
              {!isTie && <Trophy className="h-3 w-3" aria-hidden="true" />}
              {isTie ? 'Round Tie' : 'Winner'}
            </span>
          </div>

          <div className="my-2 flex flex-col items-center gap-1.5">
            {card && (
              <div className="rounded-xl border border-white/18 bg-[#07080a] p-0.5">
                <PlayerAvatar name={card.name} image={card.image} size="lg" />
              </div>
            )}
            <h3 className="font-display line-clamp-2 text-[15px] uppercase leading-tight text-[#f5f5f7]">
              {winnerEntry?.displayName ?? chooserDisplayName}
            </h3>
            <p
              key={`bump-${roundResult.roundNumber}`}
              className="animate-count-bump font-mono-stat text-xs font-bold text-[#d4a84f]"
            >
              {displayCount}
              {!isTie && isLastStanding && roundResult.cardsWon > 0 && ` (+${roundResult.cardsWon})`}
              {!isTie && !isLastStanding && winnerEntry && winnerEntry.pointsAwarded > 0 && ` (+${winnerEntry.pointsAwarded})`}
            </p>
          </div>

          <p className="font-mono-stat border-t border-white/10 pt-2 text-[10px] uppercase tracking-[0.06em] text-[#8b929e]">
            {nextChooserName ? `Next stats: ${nextChooserName}` : 'Final result ready'}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 lg:grid-cols-5 md:col-span-8">
          {CATEGORY_LIST.map((item) => {
            const isCalled = item.category === roundResult.selectedCategory;
            const valueDisplay = card ? formatStatValue(item.category, card.stats) : '—';
            return (
              <div
                key={item.category}
                className={`flex min-h-[48px] flex-col justify-between rounded-lg border px-2 py-1.5 text-left ${
                  isCalled
                    ? 'border-[#d4a84f]/70 bg-[#1a1710] text-[#f5f5f7]'
                    : 'border-white/[0.05] bg-[#08090c] text-[#525864]'
                }`}
              >
                <span className="truncate text-[10px] font-medium">
                  {item.shortLabel}
                </span>
                <span
                  className={`font-mono-stat text-[13px] font-bold leading-tight ${
                    isCalled ? 'animate-count-bump text-[#d4a84f]' : 'text-[#525864]'
                  }`}
                >
                  {valueDisplay}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Hidden/privacy state keeps exact same dock footprint (zero jump)
  if (!isChooserReady || !turn) {
    return (
      <div className="flex min-h-[214px] flex-col items-center justify-center gap-3 rounded-2xl border border-white/10 bg-[#0d0f12] p-6 text-center">
        <p className="font-mono-stat text-[11px] uppercase tracking-[0.1em] text-[#8b929e]">
          {chooserDisplayName}&apos;s turn · {remainingCards} cards
        </p>
        <h3 className="font-display text-2xl uppercase leading-none text-[#f5f5f7]">
          Cards hidden for pass-play
        </h3>
        <button
          type="button"
          disabled={disabled}
          onClick={onRevealTurn}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-white/25 bg-[#f5f5f7] px-5 text-sm font-semibold text-[#0a0b0d] transition-colors hover:bg-white disabled:opacity-50 cursor-pointer"
        >
          <Eye className="h-4 w-4" aria-hidden="true" />
          Show {chooserDisplayName}&apos;s stats
        </button>
      </div>
    );
  }

  const player = turn.chooserPrivateCard;
  const availableCategories: AvailableCategoryDto[] = turn.availableCategories;
  const availMap = new Map(availableCategories.map((item) => [item.category, item]));

  const isBowlerCard =
    (player.stats.wickets ?? 0) >= 25 && (player.stats.runs ?? 0) < 600;
  const tile1Label = isBowlerCard ? 'Wkts' : 'Runs';
  const tile1Value = isBowlerCard
    ? formatInteger(player.stats.wickets)
    : formatInteger(player.stats.runs);
  const tile2Label = isBowlerCard ? 'Econ' : 'Avg';
  const tile2Value = isBowlerCard
    ? formatDecimal(player.stats.bowlingEconomy)
    : formatDecimal(player.stats.battingAverage);

  return (
    <div
      key={`turn-dock-${turn.chooserParticipantId}-${player.id}`}
      className="animate-next-card-in grid min-h-[214px] gap-3 rounded-2xl border border-white/10 bg-[#0d0f12] p-3 md:grid-cols-12 md:items-stretch"
    >
      {/* Minimal Collector Card (Left) — full name never clipped */}
      <div className="flex items-center gap-3 rounded-xl border border-white/12 bg-[#111317] p-3 md:col-span-4 md:flex-col md:justify-between md:p-3.5 md:text-center">
        <div className="hidden w-full items-center justify-between text-[10px] font-semibold md:flex">
          <span className="font-mono-stat uppercase tracking-[0.06em] text-[#8b929e]">
            {player.countryCode}
          </span>
          <button
            type="button"
            onClick={onHideTurn}
            title="Hide card before passing device"
            className="inline-flex items-center gap-1 text-[#8b929e] hover:text-white cursor-pointer"
          >
            <EyeOff className="h-3 w-3" aria-hidden="true" />
            Hide
          </button>
        </div>

        <div className="shrink-0 rounded-xl border border-white/18 bg-[#07080a] p-0.5">
          <PlayerAvatar name={player.name} image={player.image} size="lg" />
        </div>

        <div className="min-w-0 flex-1 md:w-full md:flex-none">
          <div className="mb-0.5 flex items-center justify-between gap-2 text-[10px] font-semibold md:hidden">
            <span className="font-mono-stat uppercase text-[#8b929e]">{player.countryCode}</span>
            <button
              type="button"
              onClick={onHideTurn}
              className="inline-flex items-center gap-1 text-[#8b929e] hover:text-white cursor-pointer"
            >
              <EyeOff className="h-3 w-3" aria-hidden="true" />
              Hide
            </button>
          </div>
          <h3 className="font-display line-clamp-2 text-[15px] uppercase leading-tight text-[#f5f5f7] md:mt-1 md:text-[17px]">
            {player.name}
          </h3>
          <p className="truncate text-[11px] text-[#8b929e]">
            {player.country}
          </p>

          <div className="mt-2.5 hidden w-full border-t border-white/10 pt-2 md:block">
            <div className="grid grid-cols-2 gap-1.5 text-left">
              <div className="rounded-lg border border-white/[0.06] bg-[#07080a] px-2.5 py-1.5">
                <p className="text-[10px] font-medium text-[#8b929e]">{tile1Label}</p>
                <p className="font-mono-stat text-sm font-bold text-[#f5f5f7]">{tile1Value}</p>
              </div>
              <div className="rounded-lg border border-white/[0.06] bg-[#07080a] px-2.5 py-1.5">
                <p className="text-[10px] font-medium text-[#8b929e]">{tile2Label}</p>
                <p className="font-mono-stat text-sm font-bold text-[#d4a84f]">{tile2Value}</p>
              </div>
            </div>
            <p className="mt-2 font-mono-stat text-[9px] uppercase tracking-[0.08em] text-[#8b929e]">
              {turn.chooserDisplayName} ·{' '}
              <span key={`cards-${remainingCards}`} className="animate-count-bump text-[#d4a84f]">
                {remainingCards} left
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* All 14 Stats Grid (Right) — minimal monochrome recessed tiles with staggered entrance */}
      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 lg:grid-cols-5 md:col-span-8">
        {CATEGORY_LIST.map((item, idx) => {
          const avail = availMap.get(item.category);
          if (!avail) return null;
          const valueDisplay = formatStatValue(item.category, player.stats);
          const isLowerBetter =
            avail.comparisonDirection === ComparisonDirection.LOWER_BETTER ||
            item.category === 'BOWLING_AVERAGE' ||
            item.category === 'BOWLING_ECONOMY' ||
            item.category === 'BOWLING_STRIKE_RATE';
          const isSelected = selectedCategory === item.category;
          const canPick = avail.enabled && !disabled;

          return (
            <button
              key={item.category}
              type="button"
              disabled={!canPick}
              aria-pressed={isSelected}
              style={{ animationDelay: `${idx * 20}ms` }}
              title={
                !avail.enabled
                  ? (avail.disabledReason ?? 'Unavailable')
                  : isLowerBetter
                    ? 'Lower value wins'
                    : 'Higher value wins'
              }
              onClick={() => onSelectCategory(item.category)}
              className={`animate-tile-stagger flex min-h-[48px] flex-col justify-between rounded-lg border px-2 py-1.5 text-left transition-transform duration-150 ${
                !avail.enabled
                  ? 'cursor-not-allowed border-white/[0.04] bg-[#07080a]/60 text-[#3f444e]'
                  : isSelected
                    ? 'cursor-pointer border-white/75 bg-[#1b1f26] text-white'
                    : 'cursor-pointer border-white/[0.08] bg-[#07080a] text-[#f5f5f7] hover:-translate-y-0.5 hover:border-white/40 hover:bg-[#14171d] active:scale-[0.96]'
              }`}
            >
              <span className="flex w-full items-center justify-between gap-1 text-[10px]">
                <span className="truncate font-medium text-[#8b929e]">{item.shortLabel}</span>
                {avail.enabled &&
                  (isLowerBetter ? (
                    <ArrowDown className="h-2.5 w-2.5 shrink-0 text-[#d4a84f]" aria-hidden="true" />
                  ) : (
                    <ArrowUp className="h-2.5 w-2.5 shrink-0 text-[#68707d]" aria-hidden="true" />
                  ))}
              </span>
              <span
                className={`font-mono-stat text-[13px] font-bold leading-tight ${
                  !avail.enabled
                    ? 'text-[#3f444e]'
                    : isSelected
                      ? 'text-white'
                      : isLowerBetter
                        ? 'text-[#d4a84f]'
                        : 'text-[#f5f5f7]'
                }`}
              >
                {valueDisplay}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
