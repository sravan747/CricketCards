import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import type { PlayerPoolId, PlayerPoolInfoDto } from '../types/api.ts';
import { apiClient } from '../services/apiClient.ts';
import { Button } from '../components/common/Button.tsx';
import { ErrorNotice } from '../components/common/ErrorNotice.tsx';
import type { MatchErrorState } from '../hooks/useMatchController.ts';
import { MAX_NAME_LENGTH, validateParticipantNames } from '../utils/validation.ts';

interface MatchSetupPageProps {
  onStartMatch: (names: string[], poolId: PlayerPoolId) => Promise<void>;
  isLoading: boolean;
  apiError: MatchErrorState | null;
  onClearError: () => void;
}

const DEFAULT_NAMES = ['Vardhan', 'Teja', 'Sravan', 'Kiran'];
const COUNTS = [2, 3, 4] as const;

export function MatchSetupPage({
  onStartMatch,
  isLoading,
  apiError,
  onClearError,
}: MatchSetupPageProps) {
  const [pools, setPools] = useState<PlayerPoolInfoDto[]>([]);
  const [poolId, setPoolId] = useState<PlayerPoolId>('ALL');
  const [playerCount, setPlayerCount] = useState<number>(2);
  const [names, setNames] = useState<string[]>(DEFAULT_NAMES.slice(0, 2));
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);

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

  const selectedPool = pools.find((p) => p.id === poolId);
  const maxAllowed = selectedPool?.maxPlayers ?? (poolId === 'INDIA' ? 2 : 4);
  const cardsPerPlayer = selectedPool?.cardsPerPlayer ?? (poolId === 'INDIA' ? 5 : 10);

  const handleCountChange = (count: number) => {
    if (count > maxAllowed) return;
    setPlayerCount(count);
    setHasAttemptedSubmit(false);
    onClearError();
    setNames((prev) => {
      if (count > prev.length) {
        const next = [...prev];
        for (let i = prev.length; i < count; i += 1) {
          next.push(DEFAULT_NAMES[i] ?? '');
        }
        return next;
      }
      return prev.slice(0, count);
    });
  };

  const handlePoolChange = (nextPool: PlayerPoolId) => {
    setPoolId(nextPool);
    onClearError();
    const nextMax = pools.find((p) => p.id === nextPool)?.maxPlayers ?? (nextPool === 'INDIA' ? 2 : 4);
    if (playerCount > nextMax) {
      setPlayerCount(nextMax);
      setNames((prev) => prev.slice(0, nextMax));
    }
  };

  const handleNameChange = (index: number, value: string) => {
    onClearError();
    setNames((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  };

  const validation = validateParticipantNames(names);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setHasAttemptedSubmit(true);
    if (!validation.isValid) {
      return;
    }
    await onStartMatch(validation.cleanedNames, poolId);
  };

  return (
    <div className="animate-rise-in mx-auto max-w-md space-y-6 py-4">
      <div className="text-center space-y-1.5">
        <p className="text-xs font-semibold tracking-[0.1em] text-[#38BDF8]">
          Quick Local Match
        </p>
        <h1 className="font-display text-5xl uppercase leading-none text-[#F8FAFC]">
          Pass &amp; <span className="text-[#F59E0B]">Play</span>
        </h1>
        <p className="text-sm text-[#94A3B8]">
          {cardsPerPlayer} unique cards dealt to each player on one device
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-6 rounded-2xl border border-[#F8FAFC]/12 bg-[#0C0D10]/95 p-6 shadow-[0_24px_60px_rgba(0,0,0,0.4)]"
      >
        <div className="space-y-1.5">
          <label htmlFor="quick-pool" className="block text-xs font-semibold text-[#94A3B8]">
            Player pool
          </label>
          <select
            id="quick-pool"
            value={poolId}
            onChange={(e) => handlePoolChange(e.target.value as PlayerPoolId)}
            className="min-h-[44px] w-full rounded-lg border border-[#F8FAFC]/14 bg-[#050507] px-3.5 text-sm text-[#F8FAFC] focus:border-[#F59E0B]"
          >
            {(pools.length > 0
              ? pools
              : ([
                  { id: 'ALL', label: 'All Players', playerCount: 94 },
                  { id: 'ALL_MIX', label: 'All Mix', playerCount: 48 },
                  { id: 'IPL', label: 'IPL Stars', playerCount: 69 },
                  { id: 'WORLD_CUP', label: 'World Cup Legends', playerCount: 73 },
                  { id: 'INDIA', label: 'Indian Stars', playerCount: 10 },
                ] as PlayerPoolInfoDto[])
            ).map((p) => (
              <option key={p.id} value={p.id}>
                {p.label} ({p.playerCount} cards)
              </option>
            ))}
          </select>
        </div>

        <div
          role="group"
          aria-label="Select player count"
          className="grid grid-cols-3 gap-1.5 rounded-xl border border-[#F8FAFC]/12 bg-[#050507] p-1"
        >
          {COUNTS.map((count) => {
            const disabled = count > maxAllowed;
            const active = playerCount === count && !disabled;
            return (
              <button
                key={count}
                type="button"
                disabled={disabled}
                onClick={() => handleCountChange(count)}
                aria-pressed={active}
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

        <div className="space-y-3">
          {names.map((value, index) => {
            const fieldError = hasAttemptedSubmit ? validation.fieldErrors[index] : undefined;
            const inputId = `participant-name-${index}`;
            return (
              <div key={index} className="space-y-1">
                <label htmlFor={inputId} className="block text-xs font-semibold text-[#94A3B8]">
                  Player {index + 1}
                </label>
                <input
                  id={inputId}
                  type="text"
                  value={value}
                  maxLength={MAX_NAME_LENGTH + 4}
                  onChange={(e) => handleNameChange(index, e.target.value)}
                  placeholder="Display name"
                  aria-invalid={Boolean(fieldError)}
                  className={`min-h-[44px] w-full rounded-lg border bg-[#050507] px-3.5 text-sm text-[#F8FAFC] placeholder-[#6B8C7E] ${
                    fieldError ? 'border-[#E11D48]' : 'border-[#F8FAFC]/14 focus:border-[#F59E0B]'
                  }`}
                />
                {fieldError && <p className="text-xs text-[#FDA4AF]">{fieldError}</p>}
              </div>
            );
          })}
        </div>

        {apiError && (
          <ErrorNotice
            title="Could not deal cards"
            message={apiError.message}
            errorCode={apiError.errorCode}
            fieldErrors={apiError.fieldErrors}
            onRetry={() => void onStartMatch(validation.cleanedNames, poolId)}
          />
        )}

        <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
          {isLoading ? 'Shuffling deck...' : `Deal ${cardsPerPlayer} Cards Each`}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </form>
    </div>
  );
}
