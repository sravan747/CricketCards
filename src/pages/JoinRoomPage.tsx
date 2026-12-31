import { ArrowRight } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { RoomSessionDto } from '../types/api.ts';
import { ApiClientError, apiClient } from '../services/apiClient.ts';
import { Button } from '../components/common/Button.tsx';
import { ErrorNotice } from '../components/common/ErrorNotice.tsx';
import { MAX_NAME_LENGTH } from '../utils/validation.ts';

interface JoinRoomPageProps {
  initialCode?: string;
  onRoomJoined: (session: RoomSessionDto) => void;
  onSwitchToCreate: () => void;
}

export function JoinRoomPage({
  initialCode = '',
  onRoomJoined,
  onSwitchToCreate,
}: JoinRoomPageProps) {
  const [code, setCode] = useState(initialCode);
  const [displayName, setDisplayName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<{ message: string; errorCode?: string } | null>(null);

  useEffect(() => {
    if (initialCode) {
      setCode(initialCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6));
    }
  }, [initialCode]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanedCode = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    const cleanedName = displayName.trim();

    if (cleanedCode.length !== 6) {
      setError({ message: 'Enter the 6-character room code.', errorCode: 'VALIDATION_ERROR' });
      return;
    }
    if (!cleanedName) {
      setError({ message: 'Enter your display name to join.', errorCode: 'VALIDATION_ERROR' });
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const session = await apiClient.joinRoom(cleanedCode, cleanedName);
      onRoomJoined(session);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError({ message: err.message, errorCode: err.errorCode });
      } else {
        setError({ message: 'Unable to join room. Check the code and try again.' });
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="animate-rise-in mx-auto max-w-md space-y-7 py-6">
      <div className="space-y-2 text-center">
        <p className="text-xs font-semibold tracking-[0.1em] text-[#38BDF8]">
          Enter a Table
        </p>
        <h1 className="font-display text-5xl uppercase leading-none text-[#F8FAFC]">
          Join a <span className="text-[#F59E0B]">Room</span>
        </h1>
        <p className="text-sm text-[#94A3B8]">
          Enter the 6-character code shared by the room host to take your seat live.
        </p>
      </div>

      {/* Mode Switcher */}
      <div className="mx-auto grid max-w-xs grid-cols-2 gap-1 rounded-xl border border-[#F8FAFC]/12 bg-[#0C0D10] p-1">
        <button
          type="button"
          onClick={onSwitchToCreate}
          aria-pressed="false"
          className="min-h-[38px] rounded-lg text-xs font-semibold text-[#94A3B8] transition-colors hover:text-[#F8FAFC] cursor-pointer"
        >
          Create Room
        </button>
        <button
          type="button"
          aria-pressed="true"
          className="min-h-[38px] rounded-lg bg-[#F59E0B] text-xs font-bold text-[#050507] cursor-default"
        >
          Join Room
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-5 rounded-2xl border border-[#F8FAFC]/12 bg-[#0C0D10]/95 p-6 shadow-[0_24px_60px_rgba(0,0,0,0.4)] sm:p-7"
      >
        <div className="space-y-1.5">
          <label htmlFor="room-code" className="block text-xs font-semibold text-[#94A3B8]">
            Room code
          </label>
          <input
            id="room-code"
            type="text"
            value={code}
            maxLength={6}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
              setError(null);
            }}
            placeholder="K7P4M2"
            autoComplete="off"
            className="min-h-[56px] w-full rounded-xl border border-[#F59E0B]/40 bg-[#050507] px-4 text-center font-mono-stat text-2xl font-bold tracking-[0.28em] uppercase text-[#FCD34D] placeholder-[#2C5647] focus:border-[#F59E0B]"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="join-name" className="block text-xs font-semibold text-[#94A3B8]">
            Your display name
          </label>
          <input
            id="join-name"
            type="text"
            value={displayName}
            maxLength={MAX_NAME_LENGTH}
            onChange={(e) => {
              setDisplayName(e.target.value);
              setError(null);
            }}
            placeholder="e.g. Maya"
            autoComplete="nickname"
            className="min-h-[46px] w-full rounded-lg border border-[#F8FAFC]/14 bg-[#050507] px-4 text-sm text-[#F8FAFC] placeholder-[#6B8C7E] focus:border-[#F59E0B]"
          />
        </div>

        {error && (
          <ErrorNotice
            title="Could not join room"
            message={error.message}
            errorCode={error.errorCode}
          />
        )}

        <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
          {isLoading ? 'Joining room...' : 'Join Room'}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </form>
    </div>
  );
}
