import { ArrowDown } from 'lucide-react';
import {
  ComparisonDirection,
  type AvailableCategoryDto,
  type PlayerDto,
  type StatCategory,
} from '../../types/api.ts';
import { CATEGORY_LIST, ROLE_LABELS } from '../../types/game.ts';
import { formatInteger, formatStatValue } from '../../utils/formatters.ts';
import { CountryEmblem } from './CountryEmblem.tsx';
import { PlayerAvatar } from './PlayerAvatar.tsx';

interface PlayerCardFaceProps {
  player: PlayerDto;
  /** Optional server-computed category availability when playing directly on the card */
  availableCategories?: AvailableCategoryDto[];
  selectedCategory?: StatCategory | null;
  onSelectCategory?: (category: StatCategory) => void;
  disabled?: boolean;
  /** Show subtle stacked deck layers behind the top card */
  stackCount?: number;
  /** Label shown subtly at top of card (e.g. player owner or "Top card") */
  eyebrow?: string;
  /** Highlight stat for reveal showdown or detail inspection */
  highlightCategory?: StatCategory;
  isWinner?: boolean;
  isTie?: boolean;
  compact?: boolean;
  pointsBadge?: string;
}

export function PlayerCardFace({
  player,
  availableCategories,
  selectedCategory = null,
  onSelectCategory,
  disabled = false,
  stackCount = 0,
  eyebrow,
  highlightCategory,
  isWinner = false,
  isTie = false,
  compact = false,
  pointsBadge,
}: PlayerCardFaceProps) {
  const isInteractive = Boolean(onSelectCategory && availableCategories);
  const availMap = new Map(
    (availableCategories ?? []).map((item) => [item.category, item]),
  );

  const stackLayers = Math.min(3, Math.max(0, stackCount - 1));

  const borderClass = isWinner
    ? isTie
      ? 'border-[#F59E0B]'
      : 'border-[#38BDF8]'
    : isInteractive && selectedCategory
      ? 'border-[#F59E0B]/70'
      : 'border-[#F8FAFC]/16';

  const groups = [
    { key: 'BATTING', label: 'Batting', items: CATEGORY_LIST.filter((c) => c.group === 'BATTING') },
    { key: 'BOWLING', label: 'Bowling', items: CATEGORY_LIST.filter((c) => c.group === 'BOWLING') },
    { key: 'FIELDING', label: 'Fielding', items: CATEGORY_LIST.filter((c) => c.group === 'FIELDING') },
  ];

  const activeHighlight = highlightCategory ?? selectedCategory ?? undefined;
  const highlightMeta = compact && activeHighlight
    ? CATEGORY_LIST.find((c) => c.category === activeHighlight)
    : undefined;

  return (
    <div className={`relative h-full ${isInteractive ? 'mx-auto w-full max-w-[392px]' : ''}`}>
      {/* Tactile stacked deck edges underneath the top card */}
      {stackLayers >= 2 && (
        <div
          aria-hidden="true"
          className="absolute inset-0 translate-x-[6px] translate-y-[6px] rounded-2xl border border-white/10 bg-[#050507]"
        />
      )}
      {stackLayers >= 1 && (
        <div
          aria-hidden="true"
          className="absolute inset-0 translate-x-[3px] translate-y-[3px] rounded-2xl border border-[#F8FAFC]/12 bg-[#081C15]"
        />
      )}

      <article
        className={`relative flex h-full flex-col overflow-hidden rounded-2xl border bg-[#0C0D10] transition-all duration-150 ${borderClass} ${
          isWinner && !isTie
            ? 'shadow-[0_0_32px_rgba(56,189,248,0.28)]'
            : isWinner && isTie
              ? 'shadow-[0_0_26px_rgba(245,158,11,0.22)]'
              : 'shadow-[0_18px_42px_rgba(0,0,0,0.42)]'
        }`}
      >
        {/* Subtle shimmer sweep on winning card */}
        {isWinner && !isTie && (
          <div
            aria-hidden="true"
            className="animate-winner-shimmer pointer-events-none absolute inset-y-0 left-0 z-10 w-1/2 bg-gradient-to-r from-transparent via-[#F8FAFC]/18 to-transparent"
          />
        )}

        {/* Stadium Card Header with Real Player Photo */}
        <header className="border-b border-[#F8FAFC]/12 bg-gradient-to-r from-[#113327] to-[#0D281F] px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-3.5">
            <PlayerAvatar
              name={player.name}
              image={player.image}
              size={compact ? 'md' : 'lg'}
            />
            <div className="min-w-0 flex-1 space-y-0.5">
              {(eyebrow || pointsBadge) && (
                <p className="flex flex-wrap items-center gap-x-1.5 text-[11px] font-semibold">
                  {eyebrow && (
                    <span
                      className={
                        isWinner
                          ? isTie
                            ? 'text-[#FCD34D]'
                            : 'text-[#7DD3FC]'
                          : 'text-[#F59E0B]'
                      }
                    >
                      {eyebrow}
                    </span>
                  )}
                  {eyebrow && pointsBadge && (
                    <span aria-hidden="true" className="text-[#334155]">·</span>
                  )}
                  {pointsBadge && (
                    <span
                      className={
                        isWinner
                          ? isTie
                            ? 'text-[#FCD34D]'
                            : 'text-[#7DD3FC]'
                          : 'text-[#94A3B8]'
                      }
                    >
                      {pointsBadge}
                    </span>
                  )}
                </p>
              )}
              <div className="flex items-start justify-between gap-2">
                <h3
                  className={`font-display truncate uppercase leading-[1.02] text-[#F8FAFC] ${
                    compact ? 'text-[26px]' : 'text-[32px]'
                  }`}
                >
                  {player.name}
                </h3>
                <CountryEmblem countryCode={player.countryCode} country={player.country} />
              </div>
              <p className="text-xs text-[#94A3B8]">
                <span>{ROLE_LABELS[player.role]}</span>
                <span aria-hidden="true" className="mx-1.5 text-[#334155]">·</span>
                <span className="font-mono-stat text-[11px]">{formatInteger(player.stats.matches)} M</span>
              </p>
            </div>
          </div>
        </header>

        {/* Showdown Hero Stat Strip (revealed cards only) */}
        {highlightMeta && (
          <div
            className={`flex items-baseline justify-between border-b border-[#F8FAFC]/12 px-4 py-3 sm:px-5 ${
              isWinner
                ? isTie
                  ? 'bg-[#1C1606]'
                  : 'bg-[#083424]'
                : 'bg-[#050507]'
            }`}
          >
            <span className="text-xs font-semibold text-[#E2E8F0]">{highlightMeta.label}</span>
            <span
              className={`font-mono-stat text-2xl font-bold ${
                isWinner
                  ? isTie
                    ? 'animate-stat-pop text-[#FCD34D]'
                    : 'animate-stat-pop text-[#7DD3FC]'
                  : 'text-[#F8FAFC]'
              }`}
            >
              {formatStatValue(highlightMeta.category, player.stats)}
            </span>
          </div>
        )}

        {/* Stats Body — clickable directly on the card when playing */}
        <div className={`flex-1 ${compact ? 'px-3 py-3 space-y-2.5' : 'px-3 py-3 space-y-3 sm:px-4'}`}>
          {groups.map((group) => (
            <div key={group.key} className="space-y-0.5">
              <p className="px-2 pb-0.5 text-[10px] font-bold tracking-wider uppercase text-[#64748B]">
                {group.label}
              </p>

              <div className={compact ? 'grid grid-cols-2 gap-x-2 gap-y-0.5' : 'divide-y divide-[#F8FAFC]/8'}>
                {group.items.map((item) => {
                  const valueDisplay = formatStatValue(item.category, player.stats);
                  const isMissing = valueDisplay === '—';
                  const avail = availMap.get(item.category);
                  const isLowerBetter =
                    avail?.comparisonDirection === ComparisonDirection.LOWER_BETTER ||
                    item.category === 'BOWLING_AVERAGE' ||
                    item.category === 'BOWLING_ECONOMY' ||
                    item.category === 'BOWLING_STRIKE_RATE';

                  if (isInteractive && avail) {
                    const isSelected = selectedCategory === item.category;
                    const canPick = avail.enabled && !disabled;

                    return (
                      <button
                        key={item.category}
                        type="button"
                        disabled={!canPick}
                        aria-pressed={isSelected}
                        title={!avail.enabled ? (avail.disabledReason ?? 'Unavailable') : undefined}
                        onClick={() => onSelectCategory?.(item.category)}
                        className={`flex min-h-[40px] w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left transition-all duration-150 ${
                          !avail.enabled
                            ? 'cursor-not-allowed text-[#334155]'
                            : isSelected
                              ? 'cursor-pointer bg-[#101926] text-[#F8FAFC] ring-1 ring-[#F59E0B] scale-[1.01]'
                              : 'cursor-pointer text-[#E2E8F0] hover:bg-[#133328] hover:translate-x-0.5 active:scale-[0.98]'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-1.5 text-xs">
                          <span className="truncate font-semibold">{item.label}</span>
                          {isLowerBetter && (
                            <ArrowDown
                              aria-label="Lower is better"
                              className={`h-3 w-3 shrink-0 ${avail.enabled ? 'text-[#FB7185]' : 'text-[#39554A]'}`}
                            />
                          )}
                        </span>
                        <span
                          className={`font-mono-stat shrink-0 text-sm font-bold ${
                            !avail.enabled
                              ? 'text-[#334155]'
                              : isSelected
                                ? 'text-[#FCD34D]'
                                : 'text-[#F8FAFC]'
                          }`}
                        >
                          {valueDisplay}
                        </span>
                      </button>
                    );
                  }

                  const isHighlighted = activeHighlight === item.category;
                  return (
                    <div
                      key={item.category}
                      className={`flex items-baseline justify-between gap-2 rounded-md px-2 py-1 text-xs ${
                        isHighlighted
                          ? isWinner
                            ? isTie
                              ? 'bg-[#1C1606] text-[#FCD34D]'
                              : 'bg-[#083424] text-[#7DD3FC]'
                            : 'bg-[#133328] text-[#F8FAFC]'
                          : ''
                      }`}
                    >
                      <span className="truncate text-[#94A3B8]">
                        {compact ? item.shortLabel : item.label}
                      </span>
                      <span
                        className={`font-mono-stat shrink-0 font-semibold ${
                          isMissing
                            ? 'text-[#334155]'
                            : isHighlighted
                              ? isWinner
                                ? isTie
                                  ? 'text-[#FCD34D]'
                                  : 'text-[#7DD3FC]'
                                : 'text-[#F8FAFC]'
                              : 'text-[#F8FAFC]'
                        }`}
                      >
                        {valueDisplay}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Quiet minimal footer */}
        <footer className="flex items-center justify-between border-t border-[#F8FAFC]/10 bg-[#050507] px-4 py-2 text-[11px] text-[#64748B] sm:px-5">
          <span>{player.country}</span>
          <span className="tabular-nums">{player.metadata.lastUpdated}</span>
        </footer>
      </article>
    </div>
  );
}
