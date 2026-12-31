import { ArrowRight, KeyRound, Play, Plus, RefreshCw, Users } from 'lucide-react';
import { useEffect, useState, type MouseEvent } from 'react';
import {
  PlayingRole,
  type PlayerPoolId,
  type PlayerPoolInfoDto,
  type PlayerSummaryDto,
} from '../types/api.ts';
import type { AppPage } from '../types/game.ts';
import { ROLE_LABELS } from '../types/game.ts';
import { apiClient } from '../services/apiClient.ts';
import { formatDecimal, formatInteger } from '../utils/formatters.ts';
import { PlayerAvatar } from '../components/cards/PlayerAvatar.tsx';
import { Button } from '../components/common/Button.tsx';

interface HomePageProps {
  onNavigate: (page: AppPage) => void;
  onCreateRoomWithPool: (poolId: PlayerPoolId) => void;
  hasActiveMatch: boolean;
}

const CARD_BACK_IMAGE = '/src/assets/images/card_back_texture_1798717430268.jpg';

const FALLBACK_POOLS: PlayerPoolInfoDto[] = [
  {
    id: 'ALL',
    label: 'All Players',
    shortLabel: 'All',
    description: 'Full international T20I deck across 11 nations.',
    playerCount: 94,
    maxPlayers: 4,
    cardsPerPlayer: 10,
    regulationRounds: 8,
    suddenDeathRounds: 2,
  },
  {
    id: 'ALL_MIX',
    label: 'All Mix',
    shortLabel: 'All Mix',
    description: 'Balanced cross-nation blend of batters, keepers, all-rounders, and bowlers.',
    playerCount: 48,
    maxPlayers: 4,
    cardsPerPlayer: 10,
    regulationRounds: 8,
    suddenDeathRounds: 2,
  },
  {
    id: 'IPL',
    label: 'IPL Stars',
    shortLabel: 'IPL',
    description: 'T20I stars who have featured in the Indian Premier League.',
    playerCount: 69,
    maxPlayers: 4,
    cardsPerPlayer: 10,
    regulationRounds: 8,
    suddenDeathRounds: 2,
  },
  {
    id: 'WORLD_CUP',
    label: 'World Cup Legends',
    shortLabel: 'World Cup',
    description: 'Marquee performers from T20 World Cup powerhouse squads.',
    playerCount: 73,
    maxPlayers: 4,
    cardsPerPlayer: 10,
    regulationRounds: 8,
    suddenDeathRounds: 2,
  },
  {
    id: 'INDIA',
    label: 'Indian Stars',
    shortLabel: 'India',
    description: 'Head-to-head Indian T20I icons (2 players · 5 cards each).',
    playerCount: 10,
    maxPlayers: 2,
    cardsPerPlayer: 5,
    regulationRounds: 4,
    suddenDeathRounds: 1,
  },
];

const SHOWCASE_NAMES = [
  'Virat Kohli',
  'Babar Azam',
  'Jos Buttler',
  'Jasprit Bumrah',
];

const INITIAL_SHOWCASE_FALLBACK: PlayerSummaryDto = {
  id: 'showcase-initial',
  name: '94 T20I Icons',
  country: '11 Nations',
  countryCode: 'T20',
  role: PlayingRole.ALL_ROUNDER,
  matches: 94,
  runs: null,
  battingAverage: null,
  wickets: null,
  bowlingEconomy: null,
  image: null,
  metadata: {
    source: 'CricStats T20I',
    sourceUrl: 'https://github.com/patilamay/cricstats',
    lastUpdated: '2026',
  },
};

const MARQUEE_ITEMS = [
  '94 International T20I Icons',
  '11 Cricketing Nations',
  'Live Random Card Dealing',
  'Real-Time Room Chat & GIFs',
  '5 Curated Deck Pools',
  '71 Verified Portraits',
  'Instant SSE Lobby Sync',
  'Sudden Death Tie-Breakers',
];

const POOL_BADGE_STYLES: Record<PlayerPoolId, { accent: string; code: string; ring: string }> = {
  ALL: { accent: 'text-[#38BDF8]', code: 'ALL', ring: 'border-white/10 hover:border-[#38BDF8]/55' },
  ALL_MIX: { accent: 'text-[#F59E0B]', code: 'MIX', ring: 'border-white/10 hover:border-[#F59E0B]/55' },
  IPL: { accent: 'text-[#818CF8]', code: 'IPL', ring: 'border-white/10 hover:border-[#818CF8]/55' },
  WORLD_CUP: { accent: 'text-[#FCD34D]', code: 'WC', ring: 'border-white/10 hover:border-[#FCD34D]/55' },
  INDIA: { accent: 'text-[#FB7185]', code: 'IND', ring: 'border-white/10 hover:border-[#FB7185]/55' },
  WOMEN_T20I: { accent: 'text-[#38BDF8]', code: 'WT20', ring: 'border-white/10 hover:border-[#38BDF8]/55' },
};

export function HomePage({ onNavigate, onCreateRoomWithPool, hasActiveMatch }: HomePageProps) {
  const [cardBackFailed, setCardBackFailed] = useState(false);
  const [pools, setPools] = useState<PlayerPoolInfoDto[]>(FALLBACK_POOLS);
  const [featuredPlayers, setFeaturedPlayers] = useState<PlayerSummaryDto[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [tilt, setTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });

  useEffect(() => {
    let active = true;
    apiClient
      .getPools()
      .then((res) => {
        if (active && Array.isArray(res.pools) && res.pools.length > 0) {
          setPools(res.pools);
        }
      })
      .catch(() => {});

    apiClient
      .getPlayers()
      .then((res) => {
        if (!active || !Array.isArray(res.players) || res.players.length === 0) return;
        const prioritized = SHOWCASE_NAMES.map((name) =>
          res.players.find((p) => p.name === name),
        ).filter((p): p is PlayerSummaryDto => Boolean(p));
        const extraVerified = res.players.filter(
          (p) => p.image?.verified && !prioritized.some((existing) => existing.id === p.id),
        );
        const poolList = [...prioritized, ...extraVerified].slice(0, 5);
        if (poolList.length > 0) {
          setFeaturedPlayers(poolList);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (featuredPlayers.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % featuredPlayers.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [featuredPlayers.length]);

  const currentCard = featuredPlayers[activeIndex] ?? INITIAL_SHOWCASE_FALLBACK;
  const hasRealCard = featuredPlayers.length > 0;

  const handleCardMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - y) * 14,
      ry: (x - 0.5) * 18,
    });
  };

  const handleCardMouseLeave = () => {
    setTilt({ rx: 0, ry: 0 });
  };

  const handleDealNext = () => {
    if (featuredPlayers.length > 1) {
      setActiveIndex((prev) => (prev + 1) % featuredPlayers.length);
    }
  };

  return (
    <div className="space-y-14 pb-10">
      {/* Centered CrickAuction-Inspired Obsidian Hero */}
      <section className="animate-rise-in space-y-9 pt-2 sm:pt-4">
        <div className="mx-auto max-w-3xl space-y-4 text-center">
          <h1 className="font-display text-balance text-5xl uppercase tracking-[0.04em] leading-[0.98] text-white sm:text-6xl lg:text-7xl">
            Cricket <span className="text-[#38BDF8]">Card Battle</span>
          </h1>
          <p className="mx-auto max-w-xl text-sm leading-relaxed text-[#94A3B8] sm:text-base">
            Play real-time T20I stat duels with friends using verified international career data, live random card dealing, and room chat with GIFs.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Button variant="secondary" size="sm" onClick={() => onNavigate('players')}>
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              Explore 94 Players
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>

        {/* Iconic Split Obsidian Hub Panel */}
        <div className="overflow-hidden rounded-3xl border border-white/10 bg-[#0C0D10] shadow-[0_30px_90px_rgba(0,0,0,0.75)]">
          <div className="grid divide-y divide-white/10 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            {/* Left Column: Live Deck Counter + Sample Pulls (mirrors CrickAuction hub) */}
            <div className="space-y-5 p-6 sm:p-8 lg:col-span-6">
              {/* Highlighted Obsidian Stat Banner */}
              <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#101828] via-[#0C0F16] to-[#08090C] p-5">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-5 -bottom-6 h-32 w-32 rotate-12 rounded-2xl border border-white/10 bg-white/[0.03]"
                />
                <div className="flex items-center gap-2 text-xs font-medium text-[#7DD3FC]">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-live-ping absolute inline-flex h-full w-full rounded-full bg-[#38BDF8] opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-[#38BDF8]" />
                  </span>
                  Live T20I Deck
                </div>
                <div className="mt-2 flex items-baseline gap-3">
                  <p className="font-mono-stat text-4xl font-bold text-white">94</p>
                  <p className="text-xs text-[#94A3B8]">
                    Verified career cards · 11 nations · 5 pools
                  </p>
                </div>
              </div>

              {/* Sample Cards Feed */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#64748B]">
                    Sample Player Cards
                  </p>
                  {hasRealCard && (
                    <button
                      type="button"
                      onClick={handleDealNext}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#94A3B8] hover:text-white cursor-pointer"
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      Deal next ({activeIndex + 1}/{featuredPlayers.length})
                    </button>
                  )}
                </div>

                <ul className="divide-y divide-white/[0.07] rounded-xl border border-white/[0.08] bg-[#08090C]">
                  {(hasRealCard ? featuredPlayers.slice(0, 4) : []).map((player, idx) => {
                    const active = idx === activeIndex;
                    return (
                      <li key={player.id}>
                        <button
                          type="button"
                          onClick={() => setActiveIndex(idx)}
                          className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                            active ? 'bg-[#131823]' : 'hover:bg-white/[0.03]'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="inline-flex h-7 w-10 shrink-0 items-center justify-center rounded-md border border-white/10 bg-[#13151B] font-mono-stat text-[10px] font-bold text-[#CBD5E1]">
                              {player.countryCode}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-white">
                                {player.name}
                              </p>
                              <p className="truncate text-[11px] text-[#64748B]">
                                {ROLE_LABELS[player.role]} · {formatInteger(player.matches)} matches
                              </p>
                            </div>
                          </div>
                          <span className="font-mono-stat shrink-0 text-xs font-semibold text-[#38BDF8]">
                            {player.wickets && player.wickets >= 50 && (player.runs ?? 0) < 1000
                              ? `${formatInteger(player.wickets)} wkts`
                              : `${formatInteger(player.runs)} runs`}
                          </span>
                        </button>
                      </li>
                    );
                  })}

                  {!hasRealCard && (
                    <li className="px-4 py-6 text-center text-xs text-[#64748B]">
                      Loading verified CricStats players...
                    </li>
                  )}
                </ul>
              </div>

              {/* Compact Stats Strip */}
              <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#64748B]">
                <span className="whitespace-nowrap">2–4 players</span>
                <span aria-hidden="true" className="text-white/15">·</span>
                <span className="whitespace-nowrap">Win round +3 pts</span>
                <span aria-hidden="true" className="text-white/15">·</span>
                <span className="whitespace-nowrap">Tie +1 pt</span>
                <span aria-hidden="true" className="text-white/15">·</span>
                <span className="whitespace-nowrap">Sudden death finale</span>
              </p>
            </div>

            {/* Right Column: Enter the Arena + Interactive 3D Card Preview */}
            <div className="flex flex-col items-center justify-center gap-4 bg-[#07080B] p-5 sm:p-6 lg:col-span-6">
              {/* Interactive 3D Tilting Showcase Card */}
              <div
                onMouseMove={handleCardMouseMove}
                onMouseLeave={handleCardMouseLeave}
                className="relative flex h-[250px] w-[280px] items-center justify-center"
                style={{ perspective: '1100px' }}
              >
                <div
                  aria-hidden="true"
                  className="animate-float-back-left absolute h-[210px] w-[150px] overflow-hidden rounded-2xl border border-white/12 bg-[#0C0D10] shadow-[0_20px_40px_rgba(0,0,0,0.7)]"
                >
                  {!cardBackFailed ? (
                    <img
                      src={CARD_BACK_IMAGE}
                      alt=""
                      referrerPolicy="no-referrer"
                      onError={() => setCardBackFailed(true)}
                      className="h-full w-full object-cover opacity-45 grayscale"
                    />
                  ) : (
                    <div className="h-full w-full bg-[#111318]" />
                  )}
                </div>

                <div
                  aria-hidden="true"
                  className="animate-float-back-right absolute h-[210px] w-[150px] overflow-hidden rounded-2xl border border-[#38BDF8]/30 bg-[#0C0D10] shadow-[0_20px_40px_rgba(0,0,0,0.7)]"
                >
                  {!cardBackFailed ? (
                    <img
                      src={CARD_BACK_IMAGE}
                      alt=""
                      referrerPolicy="no-referrer"
                      onError={() => setCardBackFailed(true)}
                      className="h-full w-full object-cover opacity-35 grayscale"
                    />
                  ) : (
                    <div className="h-full w-full bg-[#131823]" />
                  )}
                </div>

                <div
                  style={{
                    transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                    transition:
                      tilt.rx === 0 && tilt.ry === 0
                        ? 'transform 380ms cubic-bezier(0.16,1,0.3,1)'
                        : 'transform 90ms linear',
                  }}
                  className="relative z-10"
                >
                  <div className="animate-float-main">
                    <button
                      key={currentCard.id}
                      type="button"
                      onClick={handleDealNext}
                      aria-label={
                        hasRealCard
                          ? `Deal next featured card (showing ${currentCard.name})`
                          : 'Featured collector deck card'
                      }
                      className="animate-hero-cycle group relative flex h-[236px] w-[192px] flex-col justify-between overflow-hidden rounded-2xl border border-white/20 bg-gradient-to-b from-[#171A24] via-[#0F1117] to-[#08090C] p-3.5 text-left shadow-[0_24px_60px_rgba(0,0,0,0.85),0_0_30px_rgba(56,189,248,0.12)] cursor-pointer hover:border-[#38BDF8]/70"
                    >
                      <span
                        aria-hidden="true"
                        className="animate-sheen-loop pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/15 to-transparent"
                      />

                      <div className="relative z-10 flex items-center justify-between text-[10px] font-semibold">
                        <span className="font-mono-stat text-[#38BDF8]">{currentCard.countryCode}</span>
                        <span className="text-[#64748B]">{hasRealCard ? 'Live Card' : 'Deck'}</span>
                      </div>

                      <div className="relative z-10 flex flex-col items-center gap-1.5 text-center">
                        <div className="rounded-xl bg-[#050507] p-0.5 ring-1 ring-white/20">
                          {hasRealCard ? (
                            <PlayerAvatar name={currentCard.name} image={currentCard.image} size="md" />
                          ) : (
                            <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-[#13151B]">
                              <span className="font-display text-2xl font-bold text-[#38BDF8]">T20</span>
                            </div>
                          )}
                        </div>
                        <div className="w-full">
                          <p className="font-display truncate text-lg uppercase leading-none text-white">
                            {currentCard.name}
                          </p>
                          <p className="truncate text-[10px] text-[#94A3B8]">
                            {hasRealCard ? currentCard.country : '11 Nations'}
                          </p>
                        </div>
                      </div>

                      <div className="relative z-10 grid grid-cols-2 gap-1 border-t border-white/10 pt-2 text-[10px]">
                        <div className="rounded bg-[#050507] px-2 py-1">
                          <span className="block text-[#64748B]">{hasRealCard ? 'Runs' : 'Cards'}</span>
                          <span className="font-mono-stat font-semibold text-white">
                            {hasRealCard ? formatInteger(currentCard.runs) : '94'}
                          </span>
                        </div>
                        <div className="rounded bg-[#050507] px-2 py-1">
                          <span className="block text-[#64748B]">{hasRealCard ? 'Avg' : 'Decks'}</span>
                          <span className="font-mono-stat font-semibold text-[#FCD34D]">
                            {hasRealCard ? formatDecimal(currentCard.battingAverage) : '5'}
                          </span>
                        </div>
                      </div>
                    </button>
                  </div>
                </div>
              </div>

              {/* Action Stack (CrickAuction Welcome Panel Style) */}
              <div className="w-full max-w-sm space-y-3 text-center">
                <div className="space-y-1">
                  <h2 className="font-display text-2xl uppercase tracking-[0.06em] text-white">
                    Welcome, Captain
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Host a live room or enter a friend&apos;s 6-character code
                  </p>
                </div>

                <Button size="lg" fullWidth onClick={() => onNavigate('create-room')}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Create Room
                </Button>

                <div className="flex items-center gap-3 text-[10px] uppercase tracking-[0.14em] text-[#475569]">
                  <span className="h-px flex-1 bg-white/10" />
                  or
                  <span className="h-px flex-1 bg-white/10" />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <Button variant="secondary" size="md" onClick={() => onNavigate('join-room')}>
                    <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                    Join Room
                  </Button>
                  {hasActiveMatch ? (
                    <Button variant="secondary" size="md" onClick={() => onNavigate('match')}>
                      Resume Match
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  ) : (
                    <Button variant="secondary" size="md" onClick={() => onNavigate('setup')}>
                      <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                      Pass &amp; Play
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Smooth Broadcast Marquee */}
      <div
        aria-label="Deck highlights"
        className="marquee-wrap overflow-hidden border-y border-white/10 bg-[#08090C] py-3"
      >
        <div className="animate-marquee items-center gap-10">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
            <span
              key={idx}
              className="flex shrink-0 items-center gap-10 whitespace-nowrap font-display text-base uppercase tracking-[0.08em] text-[#CBD5E1]"
            >
              <span>{item}</span>
              <span aria-hidden="true" className="text-[#38BDF8]">◆</span>
            </span>
          ))}
        </div>
      </div>

      {/* Curated Deck Pools Grid (CrickAuction Mini-Games Style) */}
      <section className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="space-y-1">
            <h2 className="font-display text-3xl uppercase tracking-[0.04em] text-white sm:text-4xl">
              Curated <span className="text-[#38BDF8]">Decks</span>
            </h2>
            <p className="max-w-xl text-sm text-[#94A3B8]">
              Pick a deck pool to host a room instantly. Every match deals cards randomly with a live dealing animation.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('players')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#94A3B8] hover:text-white cursor-pointer"
          >
            All players
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {pools.map((pool, idx) => {
            const style = POOL_BADGE_STYLES[pool.id];
            return (
              <button
                key={pool.id}
                type="button"
                onClick={() => onCreateRoomWithPool(pool.id)}
                style={{ animationDelay: `${100 + idx * 60}ms` }}
                className={`animate-rise-in group flex flex-col justify-between gap-5 rounded-2xl border bg-[#0C0D10] p-5 text-left transition-all duration-200 hover:-translate-y-1 hover:bg-[#111319] cursor-pointer ${style.ring}`}
              >
                <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#06070A] px-4 py-4">
                  <span className={`font-display text-2xl font-bold tracking-[0.08em] ${style.accent}`}>
                    {style.code}
                  </span>
                  <span className="font-mono-stat text-2xl font-bold text-white">
                    {pool.playerCount}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-xl uppercase text-white group-hover:text-[#38BDF8] transition-colors">
                      {pool.label}
                    </h3>
                    <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#94A3B8] group-hover:text-white">
                      Host →
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#94A3B8]">{pool.description}</p>
                  <p className="pt-1 font-mono-stat text-[11px] text-[#64748B]">
                    Up to {pool.maxPlayers}P · {pool.cardsPerPlayer} cards each
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* About the Game */}
      <section className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#38BDF8]">
              About the Game
            </p>
            <h2 className="font-display text-3xl uppercase tracking-[0.04em] text-white sm:text-4xl">
              How Every Match Plays
            </h2>
          </div>
          <Button variant="ghost" size="sm" onClick={() => onNavigate('how-to-play')}>
            Read full rules
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              step: '01',
              title: 'Create, Join & Chat',
              copy: 'Host picks a deck, shares a 6-character code or invite link, and everyone chats with cricket reaction GIFs inside the live lobby.',
            },
            {
              step: '02',
              title: 'Live Random Deal',
              copy: 'When the match starts, cards shuffle and fly randomly across the table to each player stack before anyone peeks privately.',
            },
            {
              step: '03',
              title: 'Call a Stat & Duel',
              copy: 'Tap any batting, bowling, or fielding stat on your top card. Higher wins—except Economy, Bowling Avg, and Bowl SR where lower wins.',
            },
          ].map((item, idx) => (
            <div
              key={item.step}
              style={{ animationDelay: `${100 + idx * 70}ms` }}
              className="animate-rise-in rounded-2xl border border-white/10 bg-[#0C0D10] p-6 transition-colors hover:border-white/25"
            >
              <p className="font-mono-stat text-xs font-bold text-[#38BDF8]">{item.step}</p>
              <h3 className="font-display mt-3 text-xl uppercase text-white">{item.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">{item.copy}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
