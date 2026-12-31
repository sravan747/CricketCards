import { ArrowDown, ArrowUp } from 'lucide-react';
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
  availableCategories?: AvailableCategoryDto[];
  selectedCategory?: StatCategory | null;
  onSelectCategory?: (category: StatCategory) => void;
  disabled?: boolean;
  stackCount?: number;
  eyebrow?: string;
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
      ? 'border-white/50'
      : 'border-[#F59E0B]'
    : isInteractive && selectedCategory
      ? 'border-[#38BDF8]'
      : isInteractive
        ? 'border-white/20 hover:border-[#38BDF8]/65'
        : 'border-white/18';

  const groups = [
    { key: 'BATTING', label: 'Batting', items: CATEGORY_LIST.filter((c) => c.group === 'BATTING') },
    { key: 'BOWLING', label: 'Bowling', items: CATEGORY_LIST.filter((c) => c.group === 'BOWLING') },
    { key: 'FIELDING', label: 'Fielding', items: CATEGORY_LIST.filter((c) => c.group === 'FIELDING') },
  ];

  const activeHighlight = highlightCategory ?? selectedCategory ?? undefined;
  const highlightMeta =
    compact && activeHighlight
      ? CATEGORY_LIST.find((c) => c.category === activeHighlight)
      : undefined;

  return (
    <div className={`relative h-full ${isInteractive ? 'mx-auto w-full max-w-[440px]' : ''}`}>
      {/* Physical card stack thickness matching Home showcase */}
      {stackLayers >= 2 && (
        <div
          aria-hidden="true"
          className="absolute inset-0 translate-x-[7px] translate-y-[7px] rounded-2xl border border-white/10 bg-[#050507] shadow-[0_14px_30px_rgba(0,0,0,0.65)]"
        />
      )}
      {stackLayers >= 1 && (
        <div
          aria-hidden="true"
          className="absolute inset-0 translate-x-[3.5px] translate-y-[3.5px] rounded-2xl border border-white/14 bg-[#0C0D10]"
        />
      )}

      <article
        className={`relative flex h-full flex-col overflow-hidden rounded-2xl border bg-gradient-to-b from-[#171A24] via-[#0F1117] to-[#08090C] transition-all duration-200 ${borderClass} ${
          isWinner && !isTie
            ? 'shadow-[0_24px_60px_rgba(0,0,0,0.85),0_0_38px_rgba(245,158,11,0.28)]'
            : isWinner && isTie
              ? 'shadow-[0_24px_60px_rgba(0,0,0,0.85),0_0_26px_rgba(56,189,248,0.2)]'
              : 'shadow-[0_24px_60px_rgba(0,0,0,0.85),0_0_30px_rgba(56,189,248,0.1)]'
        }`}
      >
        {/* Iconic Home-Page diagonal glossy sheen */}
        {(isInteractive || (isWinner && !isTie)) && (
          <span
            aria-hidden="true"
            className={`${
              isWinner && !isTie ? 'animate-winner-shimmer' : 'animate-sheen-loop'
            } pointer-events-none absolute inset-y-0 left-0 z-10 w-1/2 bg-gradient-to-r from-transparent via-white/12 to-transparent`}
          />
        )}

        {/* Top Collector Bar matching Home showcase card */}
        <header className="relative z-10 border-b border-white/10 px-4 pb-3.5 pt-3">
          <div className="mb-2.5 flex items-center justify-between gap-2 text-[10px] font-semibold">
            <span className="flex items-center gap-1.5 min-w-0">
              <span className="font-mono-stat font-bold text-[#38BDF8]">{player.countryCode}</span>
              {eyebrow && (
                <>
                  <span aria-hidden="true" className="text-white/25">·</span>
                  <span
                    className={`truncate uppercase tracking-[0.08em] ${
                      isWinner && !isTie ? 'text-[#FCD34D]' : 'text-[#94A3B8]'
                    }`}
                  >
                    {eyebrow}
                  </span>
                </>
              )}
            </span>

            {pointsBadge ? (
              <span
                className={`font-mono-stat shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                  isWinner && !isTie
                    ? 'border-[#F59E0B]/50 bg-[#F59E0B]/15 text-[#FCD34D]'
                    : 'border-white/12 bg-[#050507] text-[#E2E8F0]'
                }`}
              >
                {pointsBadge}
              </span>
            ) : (
              <span className="font-mono-stat shrink-0 text-[#64748B]">
                {formatInteger(player.stats.matches)} M
              </span>
            )}
          </div>

          <div className="flex items-center gap-3.5">
            <div
              className={`shrink-0 rounded-xl bg-[#050507] p-0.5 ${
                isWinner && !isTie
                  ? 'ring-2 ring-[#F59E0B]'
                  : 'ring-1 ring-white/20'
              }`}
            >
              <PlayerAvatar
                name={player.name}
                image={player.image}
                size={compact ? 'md' : 'lg'}
              />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h3
                  className={`font-display truncate uppercase leading-none text-white ${
                    compact ? 'text-[22px]' : 'text-[28px]'
                  }`}
                >
                  {player.name}
                </h3>
                <CountryEmblem countryCode={player.countryCode} country={player.country} />
              </div>

              <p className="mt-1 text-[11px] text-[#94A3B8]">
                <span>{ROLE_LABELS[player.role]}</span>
                <span aria-hidden="true" className="mx-1.5 text-white/20">·</span>
                <span>{player.country}</span>
              </p>
            </div>
          </div>
        </header>

        {/* Showdown Hero Stat Banner (revealed cards on table) */}
        {highlightMeta && (
          <div
            className={`relative z-10 flex items-baseline justify-between border-b border-white/10 px-4 py-2.5 ${
              isWinner && !isTie
                ? 'bg-gradient-to-r from-[#2A1E05] via-[#1B1406] to-[#0B0C10]'
                : isWinner && isTie
                  ? 'bg-[#101A28]'
                  : 'bg-[#050507]'
            }`}
          >
            <span className="font-display text-xs uppercase tracking-[0.08em] text-[#CBD5E1]">
              {highlightMeta.label}
            </span>
            <span
              className={`font-mono-stat text-2xl font-bold ${
                isWinner && !isTie
                  ? 'animate-stat-pop text-[#FCD34D]'
                  : isWinner && isTie
                    ? 'animate-stat-pop text-[#38BDF8]'
                    : 'text-white'
              }`}
            >
              {formatStatValue(highlightMeta.category, player.stats)}
            </span>
          </div>
        )}

        {/* Home-Page-Style Recessed Obsidian Stat Tiles */}
        <div className={`relative z-10 flex-1 ${compact ? 'p-3 space-y-2.5' : 'p-3.5 space-y-3'}`}>
          {groups.map((group) => (
            <div key={group.key} className="space-y-1.5">
              <p className="px-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#64748B]">
                {group.label}
              </p>

              <div className="grid grid-cols-2 gap-1.5">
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
                        title={
                          !avail.enabled
                            ? (avail.disabledReason ?? 'Unavailable')
                            : isLowerBetter
                              ? 'Lower value wins this stat'
                              : 'Higher value wins this stat'
                        }
                        onClick={() => onSelectCategory?.(item.category)}
                        className={`flex min-h-[44px] flex-col justify-between rounded-lg border px-2.5 py-1.5 text-left transition-all duration-150 ${
                          !avail.enabled
                            ? 'cursor-not-allowed border-white/[0.04] bg-[#050507]/60 text-[#334155]'
                            : isSelected
                              ? 'cursor-pointer border-[#38BDF8] bg-[#102236] text-white shadow-[0_0_16px_rgba(56,189,248,0.2)]'
                              : 'cursor-pointer border-white/[0.08] bg-[#050507] text-[#E2E8F0] hover:border-[#38BDF8]/65 hover:bg-[#0E1624] active:scale-[0.98]'
                        }`}
                      >
                        <span className="flex w-full items-center justify-between gap-1 text-[10px]">
                          <span className="truncate font-medium text-[#94A3B8]">
                            {item.shortLabel}
                          </span>
                          {avail.enabled &&
                            (isLowerBetter ? (
                              <ArrowDown className="h-2.5 w-2.5 shrink-0 text-[#FCD34D]" aria-hidden="true" />
                            ) : (
                              <ArrowUp className="h-2.5 w-2.5 shrink-0 text-[#38BDF8]/70" aria-hidden="true" />
                            ))}
                        </span>
                        <span
                          className={`font-mono-stat text-sm font-bold leading-tight ${
                            !avail.enabled
                              ? 'text-[#334155]'
                              : isSelected
                                ? 'text-[#38BDF8]'
                                : isLowerBetter
                                  ? 'text-[#FCD34D]'
                                  : 'text-white'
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
                      className={`rounded-lg border px-2 py-1.5 text-[10px] ${
                        isHighlighted
                          ? isWinner && !isTie
                            ? 'border-[#F59E0B]/60 bg-[#251A05]'
                            : isWinner && isTie
                              ? 'border-[#38BDF8]/50 bg-[#0D1E2E]'
                              : 'border-white/20 bg-white/[0.06]'
                          : 'border-white/[0.06] bg-[#050507]'
                      }`}
                    >
                      <span className="block truncate text-[#64748B]">
                        {compact ? item.shortLabel : item.label}
                      </span>
                      <span
                        className={`font-mono-stat text-xs font-semibold ${
                          isMissing
                            ? 'text-[#334155]'
                            : isHighlighted && isWinner && !isTie
                              ? 'text-[#FCD34D]'
                              : isHighlighted && isWinner && isTie
                                ? 'text-[#38BDF8]'
                                : 'text-white'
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

        {/* Minimal Collector Footer */}
        <footer className="relative z-10 flex items-center justify-between border-t border-white/10 bg-[#050507]/90 px-4 py-2 text-[10px] text-[#64748B]">
          <span className="font-mono-stat uppercase tracking-[0.06em]">T20I Card</span>
          <span className="tabular-nums">{player.metadata.lastUpdated}</span>
        </footer>
      </article>
    </div>
  );
}
