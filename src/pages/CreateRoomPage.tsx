import { ArrowRight, Check, Scale, Shuffle } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { MatchMode, PlayerPoolId, PlayerPoolInfoDto, RoomSessionDto } from '../types/api.ts';
import { ApiClientError, apiClient } from '../services/apiClient.ts';
import { Button } from '../components/common/Button.tsx';
import { ErrorNotice } from '../components/common/ErrorNotice.tsx';
import { MAX_NAME_LENGTH } from '../utils/validation.ts';

interface CreateRoomPageProps {
  initialPoolId?: PlayerPoolId;
  onRoomCreated: (session: RoomSessionDto) => void;
  onSwitchToJoin: () => void;
}

const SEAT_OPTIONS = [2, 3, 4] as const;
const CARD_OPTIONS = [5, 8, 10] as const;
const ROUND_LIMIT_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 0, label: 'Until cards end' },
  { value: 16, label: '16 rounds cap' },
  { value: 24, label: '24 rounds cap' },
  { value: 32, label: '32 rounds cap' },
];

export function CreateRoomPage({
  initialPoolId = 'ALL',
  onRoomCreated,
  onSwitchToJoin,
}: CreateRoomPageProps) {
  const [pools, setPools] = useState<PlayerPoolInfoDto[]>([]);
  const [poolId, setPoolId] = useState<PlayerPoolId>(initialPoolId);
  const [hostName, setHostName] = useState('');
  const [maxPlayers, setMaxPlayers] = useState<number>(4);
  const [gameMode, setGameMode] = useState<MatchMode>('LAST_STANDING');
  const [cardsPerPlayer, setCardsPerPlayer] = useState<number>(10);
  const [maxRounds, setMaxRounds] = useState<number>(0);
  const [balanceShuffle, setBalanceShuffle] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<{ message: string; errorCode?: string } | null>(null);

  useEffect(() => {
    setPoolId(initialPoolId);
  }, [initialPoolId]);

  useEffect(() => {
    let active = true;
    apiClient
      .getPools()
      .then((res) => {
        if (active) setPools(res.pools);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const poolList: PlayerPoolInfoDto[] =
    pools.length > 0
      ? pools
      : [
          { id: 'ALL', label: "Men's T20I Legends", shortLabel: "Men's All", description: 'Expanded Men’s T20I deck.', playerCount: 320, maxPlayers: 4, cardsPerPlayer: 10, regulationRounds: 8, suddenDeathRounds: 2, gender: 'MEN' },
          { id: 'WORLD_CUP', label: 'World Cup Giants', shortLabel: 'World Cup', description: 'High-cap veterans (35+ caps).', playerCount: 140, maxPlayers: 4, cardsPerPlayer: 10, regulationRounds: 8, suddenDeathRounds: 2, gender: 'MEN' },
          { id: 'ALL_MIX', label: 'Global T20I Mix', shortLabel: 'Global Mix', description: 'Full Member & Associate stars.', playerCount: 180, maxPlayers: 4, cardsPerPlayer: 10, regulationRounds: 8, suddenDeathRounds: 2, gender: 'MEN' },
          { id: 'IPL', label: 'IPL Stars (T20I Stats)', shortLabel: 'IPL Stars', description: 'Verified IPL-era T20I records.', playerCount: 69, maxPlayers: 4, cardsPerPlayer: 10, regulationRounds: 8, suddenDeathRounds: 2, gender: 'MEN' },
          { id: 'INDIA', label: 'India T20I Squad', shortLabel: 'India', description: 'India T20I internationals (15+ caps).', playerCount: 65, maxPlayers: 4, cardsPerPlayer: 10, regulationRounds: 8, suddenDeathRounds: 2, gender: 'MEN' },
          { id: 'WOMEN_T20I', label: "Women's T20I Stars", shortLabel: "Women's", description: 'Separate Women’s T20I deck.', playerCount: 180, maxPlayers: 4, cardsPerPlayer: 10, regulationRounds: 8, suddenDeathRounds: 2, gender: 'WOMEN' },
        ];

  const selectedPool = poolList.find((p) => p.id === poolId) ?? poolList[0];
  const allowedMax = selectedPool?.maxPlayers ?? 4;
  const maxCardsForPool = Math.max(
    3,
    Math.floor((selectedPool?.playerCount ?? 320) / Math.min(maxPlayers, allowedMax)),
  );

  useEffect(() => {
    if (maxPlayers > allowedMax) {
      setMaxPlayers(allowedMax);
    }
  }, [allowedMax, maxPlayers]);

  useEffect(() => {
    if (cardsPerPlayer > maxCardsForPool) {
      setCardsPerPlayer(maxCardsForPool >= 8 ? 8 : maxCardsForPool >= 5 ? 5 : maxCardsForPool);
    }
  }, [maxCardsForPool, cardsPerPlayer]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = hostName.trim();
    if (!cleaned) {
      setError({ message: 'Enter your name to host the room.', errorCode: 'VALIDATION_ERROR' });
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const session = await apiClient.createRoom({
        hostName: cleaned,
        poolId,
        maxPlayers: Math.min(maxPlayers, allowedMax),
        gameMode,
        cardsPerPlayer: Math.min(cardsPerPlayer, maxCardsForPool),
        maxRounds: gameMode === 'LAST_STANDING' ? maxRounds : selectedPool.regulationRounds,
        balanceShuffle,
      });
      onRoomCreated(session);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError({ message: err.message, errorCode: err.errorCode });
      } else {
        setError({ message: 'Could not create room. Please try again.' });
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="animate-rise-in mx-auto max-w-3xl space-y-7 py-4">
      <div className="space-y-2 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#38BDF8]">
          Host a Table
        </p>
        <h1 className="font-display text-balance text-4xl uppercase leading-none tracking-[0.03em] text-white sm:text-5xl">
          Create a <span className="text-[#38BDF8]">Private Room</span>
        </h1>
        <p className="mx-auto max-w-lg text-sm text-[#94A3B8]">
          Configure the match rules, deck pool, and balanced dealing before inviting friends with a 6-character code.
        </p>
      </div>

      {/* Mode Switcher */}
      <div className="mx-auto grid max-w-xs grid-cols-2 gap-1 rounded-xl border border-white/10 bg-[#0C0D10] p-1">
        <button
          type="button"
          aria-pressed="true"
          className="min-h-[40px] rounded-lg bg-white text-xs font-semibold text-[#050507] cursor-default"
        >
          Create Room
        </button>
        <button
          type="button"
          onClick={onSwitchToJoin}
          aria-pressed="false"
          className="min-h-[40px] rounded-lg text-xs font-semibold text-[#94A3B8] transition-colors hover:text-white cursor-pointer"
        >
          Join Room
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-7 rounded-3xl border border-white/10 bg-[#0C0D10] p-6 shadow-[0_24px_60px_rgba(0,0,0,0.6)] sm:p-8"
      >
        {/* Host Name */}
        <div className="space-y-2">
          <label htmlFor="host-name" className="block text-sm font-semibold text-white">
            Your display name
          </label>
          <input
            id="host-name"
            type="text"
            value={hostName}
            maxLength={MAX_NAME_LENGTH}
            onChange={(e) => {
              setHostName(e.target.value);
              setError(null);
            }}
            placeholder="e.g. Vardhan"
            autoComplete="nickname"
            className="min-h-[46px] w-full rounded-xl border border-white/12 bg-[#050507] px-4 text-sm text-white placeholder-[#64748B] focus:border-[#38BDF8]"
          />
        </div>

        {/* Game Rules Mode */}
        <div className="space-y-2.5">
          <div className="flex items-baseline justify-between">
            <p className="text-sm font-semibold text-white">Match format</p>
            <span className="text-xs text-[#64748B]">Host setting</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setGameMode('LAST_STANDING')}
              aria-pressed={gameMode === 'LAST_STANDING'}
              className={`rounded-xl border p-4 text-left transition-all cursor-pointer ${
                gameMode === 'LAST_STANDING'
                  ? 'border-[#38BDF8] bg-[#0D1A2B]'
                  : 'border-white/10 bg-[#050507] hover:border-white/25'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-lg uppercase leading-none text-white">
                  Last Standing
                </span>
                {gameMode === 'LAST_STANDING' && (
                  <Check className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
                )}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">
                Winner collects played cards to the bottom of their deck and calls the next stat. Ends when opponents run out of cards.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setGameMode('FIXED_ROUNDS')}
              aria-pressed={gameMode === 'FIXED_ROUNDS'}
              className={`rounded-xl border p-4 text-left transition-all cursor-pointer ${
                gameMode === 'FIXED_ROUNDS'
                  ? 'border-[#38BDF8] bg-[#0D1A2B]'
                  : 'border-white/10 bg-[#050507] hover:border-white/25'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-lg uppercase leading-none text-white">
                  Fixed Rounds
                </span>
                {gameMode === 'FIXED_ROUNDS' && (
                  <Check className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
                )}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">
                Fast sprint of {selectedPool.regulationRounds} regulation rounds plus sudden death if leaders finish tied on points.
              </p>
            </button>
          </div>
        </div>

        {/* Cards & Room Size */}
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <p className="text-sm font-semibold text-white">Room size</p>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-white/10 bg-[#050507] p-1">
              {SEAT_OPTIONS.map((count) => {
                const disabled = count > allowedMax;
                const active = maxPlayers === count && !disabled;
                return (
                  <button
                    key={count}
                    type="button"
                    disabled={disabled}
                    onClick={() => setMaxPlayers(count)}
                    className={`min-h-[40px] rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                      disabled
                        ? 'cursor-not-allowed text-[#334155]'
                        : active
                          ? 'cursor-pointer bg-white text-[#050507]'
                          : 'cursor-pointer text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {count} Players
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-semibold text-white">Cards per player</p>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-white/10 bg-[#050507] p-1">
              {CARD_OPTIONS.map((count) => {
                const disabled = count > maxCardsForPool;
                const active = cardsPerPlayer === count && !disabled;
                return (
                  <button
                    key={count}
                    type="button"
                    disabled={disabled}
                    onClick={() => setCardsPerPlayer(count)}
                    className={`min-h-[40px] rounded-lg font-mono-stat text-xs font-semibold transition-all whitespace-nowrap ${
                      disabled
                        ? 'cursor-not-allowed text-[#334155]'
                        : active
                          ? 'cursor-pointer bg-white text-[#050507]'
                          : 'cursor-pointer text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {count} cards
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Optional Safety Cap for Last Standing */}
        {gameMode === 'LAST_STANDING' && (
          <div className="space-y-2">
            <div className="flex items-baseline justify-between">
              <p className="text-sm font-semibold text-white">Match ending rule</p>
              <span className="text-xs text-[#64748B]">Prevents endless games</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-[#050507] p-1 sm:grid-cols-4">
              {ROUND_LIMIT_OPTIONS.map((opt) => {
                const active = maxRounds === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setMaxRounds(opt.value)}
                    className={`min-h-[38px] rounded-lg px-2 text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#102236] text-[#7DD3FC] ring-1 ring-[#38BDF8]/50'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Balanced Shuffle Toggle */}
        <button
          type="button"
          onClick={() => setBalanceShuffle((v) => !v)}
          aria-pressed={balanceShuffle}
          className={`flex w-full items-center justify-between gap-4 rounded-xl border p-4 text-left transition-all cursor-pointer ${
            balanceShuffle
              ? 'border-[#38BDF8]/50 bg-[#0D1A2B]'
              : 'border-white/10 bg-[#050507] hover:border-white/25'
          }`}
        >
          <div className="flex items-start gap-3">
            <span
              className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                balanceShuffle ? 'bg-[#38BDF8]/15 text-[#38BDF8]' : 'bg-white/10 text-[#94A3B8]'
              }`}
            >
              {balanceShuffle ? (
                <Scale className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Shuffle className="h-4 w-4" aria-hidden="true" />
              )}
            </span>
            <div>
              <p className="text-sm font-semibold text-white">
                {balanceShuffle ? 'Balanced shuffle enabled' : 'Pure random shuffle'}
              </p>
              <p className="text-xs text-[#94A3B8]">
                {balanceShuffle
                  ? 'Distributes top-rated stars and specialists evenly across seats so nobody starts with all the strongest cards.'
                  : 'Completely unseeded random draw from the full player pool.'}
              </p>
            </div>
          </div>
          <span
            className={`shrink-0 text-xs font-semibold ${
              balanceShuffle ? 'text-[#38BDF8]' : 'text-[#64748B]'
            }`}
          >
            {balanceShuffle ? 'On' : 'Off'}
          </span>
        </button>

        {/* Player Pool Selector */}
        <div className="space-y-2.5">
          <div className="flex items-baseline justify-between">
            <p className="text-sm font-semibold text-white">Player deck pool</p>
            <span className="text-xs text-[#64748B]">Verified T20I stats</span>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {poolList.map((pool) => {
              const active = poolId === pool.id;
              return (
                <button
                  key={pool.id}
                  type="button"
                  onClick={() => setPoolId(pool.id)}
                  aria-pressed={active}
                  className={`flex flex-col gap-1 rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                    active
                      ? 'border-[#38BDF8] bg-[#0D1A2B]'
                      : 'border-white/10 bg-[#050507] hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-lg uppercase leading-none text-white">
                      {pool.label}
                    </span>
                    {active ? (
                      <Check className="h-4 w-4 text-[#38BDF8] shrink-0" aria-hidden="true" />
                    ) : (
                      <span className="font-mono-stat text-xs text-[#64748B]">
                        {pool.playerCount}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#94A3B8]">{pool.description}</p>
                  <p className="font-mono-stat pt-0.5 text-[11px] text-[#64748B]">
                    {pool.playerCount} players · Up to {pool.maxPlayers} seats
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <ErrorNotice
            title="Could not create room"
            message={error.message}
            errorCode={error.errorCode}
          />
        )}

        <Button type="submit" size="lg" fullWidth disabled={isLoading}>
          {isLoading ? 'Creating room...' : 'Create Room & Get Code'}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </form>
    </div>
  );
}
