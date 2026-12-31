import { ExternalLink, Search, X } from 'lucide-react';
import { useState } from 'react';
import type { PlayerPoolId } from '../types/api.ts';
import { ROLE_LABELS } from '../types/game.ts';
import { usePlayers } from '../hooks/usePlayers.ts';
import { formatDecimal, formatInteger } from '../utils/formatters.ts';
import { PlayerAvatar } from '../components/cards/PlayerAvatar.tsx';
import { PlayerCardFace } from '../components/cards/PlayerCardFace.tsx';
import { Button } from '../components/common/Button.tsx';
import { EmptyState } from '../components/common/EmptyState.tsx';
import { ErrorNotice } from '../components/common/ErrorNotice.tsx';
import { LoadingState } from '../components/common/LoadingState.tsx';

export function PlayerStatsPage() {
  const [search, setSearch] = useState('');
  const [country, setCountry] = useState('ALL');
  const [pool, setPool] = useState<PlayerPoolId>('ALL');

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
  } = usePlayers(search, country, pool);

  return (
    <div className="animate-rise-in space-y-8">
      <div className="space-y-2">
        <p className="text-xs font-semibold tracking-[0.1em] text-[#38BDF8]">
          Men&apos;s International T20I Dataset
          {dataset ? ` · Updated ${dataset.latestMatchDate}` : ''}
        </p>
        <h1 className="font-display text-5xl uppercase leading-none text-[#F8FAFC] sm:text-6xl">
          Player <span className="text-[#F59E0B]">Statistics</span>
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-[#94A3B8]">
          Browse real T20I career records by deck pool. Missing statistics appear as dashes (—) and are never converted to zero.
        </p>
      </div>

      {/* Category Pool Filter Tabs */}
      {pools.length > 0 && (
        <div
          role="tablist"
          aria-label="Filter players by deck pool"
          className="flex flex-wrap items-center gap-2 border-b border-[#F8FAFC]/12 pb-3"
        >
          {pools.map((p) => {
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
                    ? 'bg-[#F59E0B] text-[#050507]'
                    : 'border border-[#F8FAFC]/12 bg-[#0C0D10] text-[#94A3B8] hover:border-[#F59E0B]/40 hover:text-[#F8FAFC]'
                }`}
              >
                {p.label}{' '}
                <span className={`font-mono-stat ml-1 text-[11px] ${active ? 'text-[#050507]/75' : 'text-[#64748B]'}`}>
                  {p.playerCount}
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
            placeholder="Search by player or country..."
            aria-label="Search players"
            className="min-h-[44px] w-full rounded-lg border border-[#F8FAFC]/14 bg-[#0C0D10] pl-10 pr-4 text-sm text-[#F8FAFC] placeholder-[#6B8C7E] focus:border-[#F59E0B]"
          />
        </div>

        <select
          value={country}
          onChange={(e) => setCountry(e.target.value)}
          aria-label="Filter by country"
          className="min-h-[44px] rounded-lg border border-[#F8FAFC]/14 bg-[#0C0D10] px-3.5 text-sm text-[#F8FAFC] focus:border-[#F59E0B] sm:w-52"
        >
          <option value="ALL">All countries</option>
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
        <LoadingState message="Loading player statistics..." />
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
          <div className={`rounded-2xl border border-[#F8FAFC]/12 bg-[#0C0D10] overflow-hidden ${selectedPlayer || isDetailLoading || detailError ? 'lg:col-span-7' : 'lg:col-span-12'}`}>
            <div className="flex items-center justify-between border-b border-[#F8FAFC]/10 px-4 py-3 text-xs text-[#94A3B8] sm:px-5">
              <span>{players.length} {players.length === 1 ? 'player' : 'players'}</span>
              <span>Select a player for full card stats</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#F8FAFC]/10 bg-[#050507] text-xs font-semibold text-[#64748B]">
                    <th className="px-4 py-3 sm:px-5">Player</th>
                    <th className="px-3 py-3 text-right">M</th>
                    <th className="px-3 py-3 text-right">Runs</th>
                    <th className="px-3 py-3 text-right">Bat Avg</th>
                    <th className="px-3 py-3 text-right">Wkts</th>
                    <th className="px-4 py-3 text-right sm:px-5">Econ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F8FAFC]/8">
                  {players.map((player) => {
                    const isSelected = selectedPlayer?.id === player.id;
                    return (
                      <tr
                        key={player.id}
                        onClick={() => void selectPlayer(player.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-[#101926]' : 'hover:bg-[#13151B]'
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
                              <p className="truncate font-semibold text-[#F8FAFC]">
                                {player.name}
                              </p>
                              <p className="text-xs text-[#64748B]">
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
          </div>

          {(selectedPlayer || isDetailLoading || detailError) && (
            <aside aria-label="Player detail" className="space-y-4 lg:col-span-5 lg:sticky lg:top-24">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold tracking-wide text-[#94A3B8]">
                  Player Detail
                </h2>
                <button
                  type="button"
                  onClick={clearSelectedPlayer}
                  aria-label="Close player detail"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#F8FAFC]/14 text-[#94A3B8] hover:border-[#F59E0B]/50 hover:text-[#F8FAFC] cursor-pointer"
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
                  <PlayerCardFace player={selectedPlayer} />

                  <div className="rounded-xl border border-[#F8FAFC]/12 bg-[#0C0D10] p-4 text-xs text-[#94A3B8] space-y-2">
                    <p className="font-semibold text-[#F8FAFC]">Data Source &amp; Attribution</p>
                    <p>
                      Source:{' '}
                      <span className="text-[#F8FAFC]">{selectedPlayer.metadata.source}</span>
                    </p>
                    <p>
                      Last updated:{' '}
                      <span className="font-mono-stat text-[#F8FAFC]">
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
                        className="inline-flex items-center gap-1.5 text-[#FCD34D] underline underline-offset-2 hover:text-[#F8FAFC]"
                      >
                        View CricStats data release
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </div>

                  <div className="rounded-xl border border-[#F8FAFC]/12 bg-[#0C0D10] p-4 text-xs text-[#94A3B8] space-y-2">
                    <p className="font-semibold text-[#F8FAFC]">Photo Credit</p>
                    {selectedPlayer.image && selectedPlayer.image.verified ? (
                      <>
                        <p>
                          Photographer:{' '}
                          <span className="text-[#F8FAFC]">
                            {selectedPlayer.image.photographer}
                          </span>
                        </p>
                        <p>
                          License:{' '}
                          {selectedPlayer.image.licenseUrl ? (
                            <a
                              href={selectedPlayer.image.licenseUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#F8FAFC] underline underline-offset-2 hover:text-[#FCD34D]"
                            >
                              {selectedPlayer.image.license}
                            </a>
                          ) : (
                            <span className="text-[#F8FAFC]">{selectedPlayer.image.license}</span>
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
                          className="inline-flex items-center gap-1.5 text-[#FCD34D] underline underline-offset-2 hover:text-[#F8FAFC]"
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
    </div>
  );
}
