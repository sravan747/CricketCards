import { ArrowRight, Check } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { PlayerPoolId, PlayerPoolInfoDto, RoomSessionDto } from '../types/api.ts';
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

export function CreateRoomPage({
  initialPoolId = 'ALL',
  onRoomCreated,
  onSwitchToJoin,
}: CreateRoomPageProps) {
  const [pools, setPools] = useState<PlayerPoolInfoDto[]>([]);
  const [poolId, setPoolId] = useState<PlayerPoolId>(initialPoolId);
  const [hostName, setHostName] = useState('');
  const [maxPlayers, setMaxPlayers] = useState<number>(4);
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
      .catch(() => {
        // Silent fallback; submit will still validate on server
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedPool = pools.find((p) => p.id === poolId);
  const allowedMax = selectedPool?.maxPlayers ?? (poolId === 'INDIA' ? 2 : 4);

  useEffect(() => {
    if (maxPlayers > allowedMax) {
      setMaxPlayers(allowedMax);
    }
  }, [allowedMax, maxPlayers]);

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
    <div className="animate-rise-in mx-auto max-w-2xl space-y-7 py-4">
      <div className="space-y-2 text-center">
        <p className="text-xs font-semibold tracking-[0.1em] text-[#38BDF8]">
          Host a Match
        </p>
        <h1 className="font-display text-5xl uppercase leading-none text-[#F8FAFC] sm:text-6xl">
          Create a <span className="text-[#F59E0B]">Private Room</span>
        </h1>
        <p className="text-sm text-[#94A3B8]">
          Choose your deck pool, get a 6-character code, and invite or test with another player right inside the lobby.
        </p>
      </div>

      {/* Mode Switcher */}
      <div className="mx-auto grid max-w-xs grid-cols-2 gap-1 rounded-xl border border-[#F8FAFC]/12 bg-[#0C0D10] p-1">
        <button
          type="button"
          aria-pressed="true"
          className="min-h-[38px] rounded-lg bg-[#F59E0B] text-xs font-bold text-[#050507] cursor-default"
        >
          Create Room
        </button>
        <button
          type="button"
          onClick={onSwitchToJoin}
          aria-pressed="false"
          className="min-h-[38px] rounded-lg text-xs font-semibold text-[#94A3B8] transition-colors hover:text-[#F8FAFC] cursor-pointer"
        >
          Join Room
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-7 rounded-2xl border border-[#F8FAFC]/12 bg-[#0C0D10]/95 p-6 shadow-[0_24px_60px_rgba(0,0,0,0.4)] sm:p-8"
      >
        {/* Host Name */}
        <div className="space-y-1.5">
          <label htmlFor="host-name" className="block text-xs font-semibold text-[#94A3B8]">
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
            placeholder="e.g. Aarav"
            autoComplete="nickname"
            className="min-h-[46px] w-full rounded-lg border border-[#F8FAFC]/14 bg-[#050507] px-4 text-sm text-[#F8FAFC] placeholder-[#6B8C7E] focus:border-[#F59E0B]"
          />
        </div>

        {/* Player Pool Selector */}
        <div className="space-y-2.5">
          <div className="flex items-baseline justify-between">
            <p className="text-xs font-semibold text-[#94A3B8]">Player deck category</p>
            <span className="text-[11px] text-[#64748B]">Real T20I career stats</span>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {(pools.length > 0
              ? pools
              : ([
                  { id: 'ALL', label: 'All Players', shortLabel: 'All', description: 'Full international deck.', playerCount: 94, maxPlayers: 4, cardsPerPlayer: 10, regulationRounds: 8, suddenDeathRounds: 2 },
                  { id: 'ALL_MIX', label: 'All Mix', shortLabel: 'All Mix', description: 'Balanced nations & roles.', playerCount: 48, maxPlayers: 4, cardsPerPlayer: 10, regulationRounds: 8, suddenDeathRounds: 2 },
                  { id: 'IPL', label: 'IPL Stars', shortLabel: 'IPL', description: 'IPL-featured T20I stars.', playerCount: 69, maxPlayers: 4, cardsPerPlayer: 10, regulationRounds: 8, suddenDeathRounds: 2 },
                  { id: 'WORLD_CUP', label: 'World Cup Legends', shortLabel: 'World Cup', description: 'Major World Cup icons.', playerCount: 73, maxPlayers: 4, cardsPerPlayer: 10, regulationRounds: 8, suddenDeathRounds: 2 },
                  { id: 'INDIA', label: 'Indian Stars', shortLabel: 'India', description: 'Head-to-head India deck.', playerCount: 10, maxPlayers: 2, cardsPerPlayer: 5, regulationRounds: 4, suddenDeathRounds: 1 },
                ] as PlayerPoolInfoDto[])
            ).map((pool) => {
              const active = poolId === pool.id;
              return (
                <button
                  key={pool.id}
                  type="button"
                  onClick={() => setPoolId(pool.id)}
                  aria-pressed={active}
                  className={`flex flex-col gap-1 rounded-xl border p-3.5 text-left transition-all duration-150 cursor-pointer ${
                    active
                      ? 'border-[#F59E0B] bg-[#101926] shadow-[0_0_20px_rgba(245,158,11,0.16)]'
                      : 'border-[#F8FAFC]/12 bg-[#050507] hover:border-[#F8FAFC]/30 hover:bg-[#14171F]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-display text-2xl uppercase leading-none ${active ? 'text-[#FCD34D]' : 'text-[#F8FAFC]'}`}>
                      {pool.label}
                    </span>
                    {active ? (
                      <Check className="h-4 w-4 text-[#F59E0B] shrink-0" aria-hidden="true" />
                    ) : (
                      <span className="font-mono-stat text-[11px] text-[#64748B]">
                        {pool.playerCount}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] leading-snug text-[#94A3B8]">{pool.description}</p>
                  <p className="font-mono-stat pt-0.5 text-[10px] text-[#64748B]">
                    Up to {pool.maxPlayers}P · {pool.cardsPerPlayer} cards · {pool.regulationRounds}R + SD
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Max Players */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#94A3B8]">Room size</p>
          <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-[#F8FAFC]/12 bg-[#050507] p-1">
            {SEAT_OPTIONS.map((count) => {
              const disabled = count > allowedMax;
              const active = maxPlayers === count && !disabled;
              return (
                <button
                  key={count}
                  type="button"
                  disabled={disabled}
                  onClick={() => setMaxPlayers(count)}
                  className={`min-h-[40px] rounded-lg text-xs font-bold transition-all ${
                    disabled
                      ? 'cursor-not-allowed text-[#334155]'
                      : active
                        ? 'cursor-pointer bg-[#F59E0B] text-[#050507]'
                        : 'cursor-pointer text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  {count} Players
                </button>
              );
            })}
          </div>
          {allowedMax < 4 && (
            <p className="text-[11px] text-[#94A3B8]">
              Indian Stars has 10 unique cards—capped at 2 players (5 cards each) so decks never duplicate.
            </p>
          )}
        </div>

        {error && (
          <ErrorNotice
            title="Could not create room"
            message={error.message}
            errorCode={error.errorCode}
          />
        )}

        <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
          {isLoading ? 'Creating room...' : 'Create Room & Get Code'}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </form>
    </div>
  );
}
