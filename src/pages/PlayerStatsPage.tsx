import { ExternalLink, Search, Shield, Users, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  CricketGender,
  PlayerPoolId,
  TeamsOverviewResponseDto,
} from '../types/api.ts';
import { ROLE_LABELS } from '../types/game.ts';
import { usePlayers } from '../hooks/usePlayers.ts';
import { apiClient } from '../services/apiClient.ts';
import { formatDecimal, formatInteger } from '../utils/formatters.ts';
import { PlayerAvatar } from '../components/cards/PlayerAvatar.tsx';
import { PlayerCardFace } from '../components/cards/PlayerCardFace.tsx';
import { Button } from '../components/common/Button.tsx';
import { EmptyState } from '../components/common/EmptyState.tsx';
import { ErrorNotice } from '../components/common/ErrorNotice.tsx';
import { LoadingState } from '../components/common/LoadingState.tsx';

type StatsSection = 'MEN' | 'WOMEN' | 'IPL_2026';

const PAGE_SIZE = 60;

export function PlayerStatsPage() {
  const [section, setSection] = useState<StatsSection>('MEN');
  const [search, setSearch] = useState('');
  const [country, setCountry] = useState('ALL');
  const [pool, setPool] = useState<PlayerPoolId>('ALL');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [teamsData, setTeamsData] = useState<TeamsOverviewResponseDto | null>(null);
  const [selectedIplTeam, setSelectedIplTeam] = useState<string | null>(null);

  const activeGender: CricketGender = section === 'WOMEN' ? 'WOMEN' : 'MEN';
  const effectivePool: PlayerPoolId = section === 'WOMEN' ? 'ALL' : pool;

  const {
    players,
    countries,
    pools,
    dataset,
    isLoading,
    error,
    reload,
    selectedPlayer,
    isDetailLoading,
    detailError,
    selectPlayer,
    clearSelectedPlayer,
  } = usePlayers(search, country, effectivePool, activeGender);

  useEffect(() => {
    let active = true;
    apiClient
      .getTeams()
      .then((res) => {
        if (active) setTeamsData(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [section, search, country, pool]);

  const menPools = pools.filter((p) => p.gender !== 'WOMEN' && p.id !== 'WOMEN_T20I');
  const visiblePlayers = players.slice(0, visibleCount);
  const hasMore = players.length > visibleCount;
  const activeTeamsCount =
    section === 'WOMEN' ? teamsData?.women.length ?? 0 : teamsData?.men.length ?? 0;

  return (
    <div className="animate-rise-in space-y-8">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#38BDF8]">
          Official 2026 Cricsheet T20I Archives
          {dataset ? ` · Updated ${dataset.latestMatchDate}` : ''}
          {dataset?.verifiedImagesCount
            ? ` · ${dataset.verifiedImagesCount} verified photos`
            : ''}
        </p>
        <h1 className="font-display text-5xl uppercase leading-none text-[#F8FAFC] sm:text-6xl">
          Player <span className="text-[#F59E0B]">Database</span>
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-[#94A3B8]">
          Men&apos;s T20I, Women&apos;s T20I, and IPL 2026 franchise rosters are strictly separated.
          Career totals are computed from official Cricsheet ball-by-ball records; missing values remain dashes (—).
        </p>
      </div>

      {/* Top Section Switcher: Men's T20I / Women's T20I / IPL 2026 */}
      <div
        role="tablist"
        aria-label="Cricket dataset section"
        className="inline-flex flex-wrap gap-1 rounded-xl border border-white/12 bg-[#0C0D10] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={section === 'MEN'}
          onClick={() => {
            setSection('MEN');
            setPool('ALL');
            setCountry('ALL');
            clearSelectedPlayer();
          }}
          className={`min-h-[40px] rounded-lg px-4 text-xs font-semibold transition-all cursor-pointer ${
            section === 'MEN'
              ? 'bg-white text-[#050507]'
              : 'text-[#94A3B8] hover:text-white'
          }`}
        >
          Men&apos;s T20I
          {dataset?.menTotalPlayers ? (
            <span className={`font-mono-stat ml-1.5 text-[11px] ${section === 'MEN' ? 'text-[#050507]/70' : 'text-[#38BDF8]'}`}>
              {dataset.menTotalPlayers.toLocaleString()}
            </span>
          ) : null}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={section === 'WOMEN'}
          onClick={() => {
            setSection('WOMEN');
            setPool('ALL');
            setCountry('ALL');
            clearSelectedPlayer();
          }}
          className={`min-h-[40px] rounded-lg px-4 text-xs font-semibold transition-all cursor-pointer ${
            section === 'WOMEN'
              ? 'bg-white text-[#050507]'
              : 'text-[#94A3B8] hover:text-white'
          }`}
        >
          Women&apos;s T20I
          {dataset?.womenTotalPlayers ? (
            <span className={`font-mono-stat ml-1.5 text-[11px] ${section === 'WOMEN' ? 'text-[#050507]/70' : 'text-[#38BDF8]'}`}>
              {dataset.womenTotalPlayers.toLocaleString()}
            </span>
          ) : null}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={section === 'IPL_2026'}
          onClick={() => {
            setSection('IPL_2026');
            clearSelectedPlayer();
          }}
          className={`min-h-[40px] rounded-lg px-4 text-xs font-semibold transition-all cursor-pointer ${
            section === 'IPL_2026'
              ? 'bg-[#F59E0B] text-[#050507]'
              : 'text-[#94A3B8] hover:text-white'
          }`}
        >
          IPL 2026 Franchises
          {teamsData?.ipl2026.teams.length ? (
            <span className={`font-mono-stat ml-1.5 text-[11px] ${section === 'IPL_2026' ? 'text-[#050507]/75' : 'text-[#FCD34D]'}`}>
              {teamsData.ipl2026.teams.length}
            </span>
          ) : null}
        </button>
      </div>

      {section === 'IPL_2026' ? (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#F59E0B]/30 bg-[#0C0D10] p-4 text-xs text-[#CBD5E1] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Shield className="h-4 w-4 shrink-0 text-[#F59E0B]" aria-hidden="true" />
              <span>{teamsData?.ipl2026.note ?? 'IPL 2026 franchise data is kept strictly separate from T20I career records.'}</span>
            </div>
            {teamsData?.ipl2026.sourceUrl && (
              <a
                href={teamsData.ipl2026.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#FCD34D] hover:text-white"
              >
                openIPL 2026
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {(teamsData?.ipl2026.teams ?? []).map((team) => {
              const expanded = selectedIplTeam === team.name;
              return (
                <div
                  key={team.name}
                  className={`rounded-2xl border bg-[#0C0D10] p-5 transition-colors ${
                    expanded ? 'border-[#F59E0B]/60' : 'border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono-stat text-[11px] uppercase tracking-[0.1em] text-[#F59E0B]">
                        #{team.position ?? '—'} · {team.shortCode} · 2026 Season
                      </p>
                      <h2 className="font-display mt-1 text-2xl uppercase leading-none text-white">
                        {team.name}
                      </h2>
                    </div>
                    <div className="text-right">
                      <p className="font-mono-stat text-2xl font-bold text-[#FCD34D]">
                        {team.points ?? '—'} <span className="text-xs font-normal text-[#94A3B8]">pts</span>
                      </p>
                      <p className="font-mono-stat text-[11px] text-[#94A3B8]">
                        {team.won ?? 0}W · {team.lost ?? 0}L · NRR {team.netRunRate ?? '—'}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                    <span className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8]">
                      <Users className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                      {team.squadCount} squad players recorded
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedIplTeam(expanded ? null : team.name)}
                      className="text-xs font-semibold text-[#38BDF8] hover:text-white cursor-pointer"
                    >
                      {expanded ? 'Hide squad' : 'View squad'}
                    </button>
                  </div>

                  {expanded && (
                    <div className="mt-3 max-h-60 overflow-y-auto rounded-xl border border-white/10 bg-[#050507] p-3">
                      <ul className="divide-y divide-white/[0.06] text-xs">
                        {team.players.map((pl) => (
                          <li key={pl.name} className="flex items-center justify-between py-1.5">
                            <span className="font-medium text-[#E2E8F0]">{pl.name}</span>
                            <span className="font-mono-stat text-[11px] text-[#94A3B8]">
                              {pl.role ?? '—'} · {pl.seasonMatches2026 ?? '—'}m
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <>
          {/* Category Pool Filter Tabs (Men's curated decks) */}
          {section === 'MEN' && menPools.length > 0 && (
            <div
              role="tablist"
              aria-label="Filter players by deck pool"
              className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-3"
            >
              {menPools.map((p) => {
                const active = pool === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setPool(p.id);
                      setCountry('ALL');
                    }}
                    className={`min-h-[38px] rounded-lg px-3.5 text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? 'bg-[#38BDF8] text-[#050507]'
                        : 'border border-white/12 bg-[#0C0D10] text-[#94A3B8] hover:border-[#38BDF8]/40 hover:text-white'
                    }`}
                  >
                    {p.id === 'ALL' ? 'All Men T20I' : p.label}{' '}
                    <span
                      className={`font-mono-stat ml-1 text-[11px] ${
                        active ? 'text-[#050507]/75' : 'text-[#64748B]'
                      }`}
                    >
                      {p.id === 'ALL' && dataset?.menTotalPlayers
                        ? dataset.menTotalPlayers.toLocaleString()
                        : p.playerCount}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Filters */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Search ${section === 'WOMEN' ? "women's" : "men's"} players or countries...`}
                aria-label="Search players"
                className="min-h-[44px] w-full rounded-lg border border-white/14 bg-[#0C0D10] pl-10 pr-4 text-sm text-white placeholder-[#64748B] focus:border-[#38BDF8]"
              />
            </div>

            <select
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              aria-label="Filter by country"
              className="min-h-[44px] rounded-lg border border-white/14 bg-[#0C0D10] px-3.5 text-sm text-white focus:border-[#38BDF8] sm:w-56"
            >
              <option value="ALL">
                All countries ({countries.length || activeTeamsCount})
              </option>
              {countries.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            {(search || country !== 'ALL') && (
              <Button
                variant="ghost"
                size="md"
                onClick={() => {
                  setSearch('');
                  setCountry('ALL');
                }}
              >
                Clear
              </Button>
            )}
          </div>

          {/* Main Content */}
          {error ? (
            <ErrorNotice
              title="Could not load players"
              message={error.message}
              errorCode={error.errorCode}
              onRetry={() => void reload()}
            />
          ) : isLoading ? (
            <LoadingState message="Loading 2026 T20I records..." />
          ) : players.length === 0 ? (
            <EmptyState
              title="No matching players"
              description="No players match your current search and country filter."
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearch('');
                    setCountry('ALL');
                  }}
                >
                  Reset filters
                </Button>
              }
            />
          ) : (
            <div className="grid items-start gap-6 lg:grid-cols-12">
              <div
                className={`rounded-2xl border border-white/12 bg-[#0C0D10] overflow-hidden ${
                  selectedPlayer || isDetailLoading || detailError
                    ? 'lg:col-span-7'
                    : 'lg:col-span-12'
                }`}
              >
                <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 text-xs text-[#94A3B8] sm:px-5">
                  <span>
                    Showing{' '}
                    <span className="font-mono-stat font-semibold text-white">
                      {visiblePlayers.length.toLocaleString()}
                    </span>{' '}
                    of{' '}
                    <span className="font-mono-stat font-semibold text-white">
                      {players.length.toLocaleString()}
                    </span>{' '}
                    {section === 'WOMEN' ? "women's" : "men's"} players
                  </span>
                  <span>Select a player for full card stats</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-white/10 bg-[#050507] text-xs font-semibold text-[#64748B]">
                        <th className="px-4 py-3 sm:px-5">Player</th>
                        <th className="px-3 py-3 text-right">M</th>
                        <th className="px-3 py-3 text-right">Runs</th>
                        <th className="px-3 py-3 text-right">Bat Avg</th>
                        <th className="px-3 py-3 text-right">Wkts</th>
                        <th className="px-4 py-3 text-right sm:px-5">Econ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {visiblePlayers.map((player) => {
                        const isSelected = selectedPlayer?.id === player.id;
                        return (
                          <tr
                            key={player.id}
                            onClick={() => void selectPlayer(player.id)}
                            className={`cursor-pointer transition-colors ${
                              isSelected ? 'bg-[#101D2E]' : 'hover:bg-[#13151B]'
                            }`}
                          >
                            <td className="px-4 py-3 sm:px-5">
                              <div className="flex items-center gap-3">
                                <PlayerAvatar
                                  name={player.name}
                                  image={player.image}
                                  size="sm"
                                />
                                <div className="min-w-0">
                                  <p className="truncate font-semibold text-white">
                                    {player.name}
                                  </p>
                                  <p className="text-xs text-[#64748B]">
                                    {player.flag ? `${player.flag} ` : ''}
                                    {player.country} · {ROLE_LABELS[player.role]}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-3 text-right font-mono-stat text-[#E2E8F0]">
                              {formatInteger(player.matches)}
                            </td>
                            <td className="px-3 py-3 text-right font-mono-stat font-semibold text-[#FCD34D]">
                              {formatInteger(player.runs)}
                            </td>
                            <td className="px-3 py-3 text-right font-mono-stat text-[#E2E8F0]">
                              {formatDecimal(player.battingAverage)}
                            </td>
                            <td className="px-3 py-3 text-right font-mono-stat text-[#38BDF8]">
                              {formatInteger(player.wickets)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono-stat text-[#E2E8F0] sm:px-5">
                              {formatDecimal(player.bowlingEconomy)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {hasMore && (
                  <div className="flex justify-center border-t border-white/10 p-4">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                    >
                      Show more ({(players.length - visibleCount).toLocaleString()} remaining)
                    </Button>
                  </div>
                )}
              </div>

              {(selectedPlayer || isDetailLoading || detailError) && (
                <aside
                  aria-label="Player detail"
                  className="space-y-4 lg:col-span-5 lg:sticky lg:top-24"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#94A3B8]">
                      Player Card &amp; Identity
                    </h2>
                    <button
                      type="button"
                      onClick={clearSelectedPlayer}
                      aria-label="Close player detail"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/14 text-[#94A3B8] hover:border-[#38BDF8]/50 hover:text-white cursor-pointer"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  {isDetailLoading ? (
                    <LoadingState message="Loading player card..." />
                  ) : detailError ? (
                    <ErrorNotice
                      title="Could not load player"
                      message={detailError.message}
                      errorCode={detailError.errorCode}
                    />
                  ) : selectedPlayer ? (
                    <div className="animate-card-reveal space-y-4">
                      <PlayerCardFace
                        player={selectedPlayer}
                        eyebrow={`${selectedPlayer.flag ? `${selectedPlayer.flag} ` : ''}${selectedPlayer.gender === 'WOMEN' ? "Women's T20I" : "Men's T20I"} · ${selectedPlayer.country}`}
                      />

                      <div className="rounded-xl border border-white/12 bg-[#0C0D10] p-4 text-xs text-[#94A3B8] space-y-2">
                        <p className="font-semibold text-white">Identity &amp; Source Attribution</p>
                        <p>
                          Source:{' '}
                          <span className="text-[#E2E8F0]">{selectedPlayer.metadata.source}</span>
                        </p>
                        <p className="font-mono-stat text-[11px] text-[#94A3B8]">
                          Cricsheet ID: {selectedPlayer.cricsheetId ?? selectedPlayer.id}
                          {selectedPlayer.espncricinfoId
                            ? ` · ESPNcricinfo: ${selectedPlayer.espncricinfoId}`
                            : ''}
                        </p>
                        <p>
                          Last updated:{' '}
                          <span className="font-mono-stat text-white">
                            {selectedPlayer.metadata.lastUpdated}
                          </span>
                        </p>
                        {selectedPlayer.metadata.careerMatchesNote && (
                          <p className="text-[#64748B]">{selectedPlayer.metadata.careerMatchesNote}</p>
                        )}
                        {selectedPlayer.metadata.sourceUrl && (
                          <a
                            href={selectedPlayer.metadata.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-[#38BDF8] underline underline-offset-2 hover:text-white"
                          >
                            Official Cricsheet archive
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        )}
                      </div>

                      <div className="rounded-xl border border-white/12 bg-[#0C0D10] p-4 text-xs text-[#94A3B8] space-y-2">
                        <p className="font-semibold text-white">Photo Credit</p>
                        {selectedPlayer.image && selectedPlayer.image.verified ? (
                          <>
                            <p>
                              Photographer:{' '}
                              <span className="text-white">{selectedPlayer.image.photographer}</span>
                            </p>
                            <p>
                              License:{' '}
                              {selectedPlayer.image.licenseUrl ? (
                                <a
                                  href={selectedPlayer.image.licenseUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-white underline underline-offset-2 hover:text-[#38BDF8]"
                                >
                                  {selectedPlayer.image.license}
                                </a>
                              ) : (
                                <span className="text-white">{selectedPlayer.image.license}</span>
                              )}
                            </p>
                            <p className="font-mono-stat text-[11px] text-[#64748B]">
                              Wikidata {selectedPlayer.image.wikidataId}
                              {selectedPlayer.image.espncricinfoId
                                ? ` · ESPNcricinfo ${selectedPlayer.image.espncricinfoId}`
                                : ''}
                            </p>
                            <a
                              href={selectedPlayer.image.sourcePageUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-[#38BDF8] underline underline-offset-2 hover:text-white"
                            >
                              View on Wikimedia Commons
                              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            </a>
                          </>
                        ) : (
                          <p className="text-[#64748B]">
                            No verified open-license photograph available on Wikimedia Commons. Initials monogram displayed.
                          </p>
                        )}
                      </div>
                    </div>
                  ) : null}
                </aside>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
