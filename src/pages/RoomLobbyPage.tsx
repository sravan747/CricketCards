import { ArrowRight, Check, Copy, ExternalLink, Link2, UserPlus, Users } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type {
  MatchSnapshotDto,
  PlayerPoolId,
  PlayerPoolInfoDto,
  RoomChatMessageDto,
  RoomSessionDto,
  RoomSnapshotDto,
} from '../types/api.ts';
import { ApiClientError, apiClient } from '../services/apiClient.ts';
import { Button } from '../components/common/Button.tsx';
import { ErrorNotice } from '../components/common/ErrorNotice.tsx';
import { RoomChatPanel } from '../components/room/RoomChatPanel.tsx';
import { MAX_NAME_LENGTH } from '../utils/validation.ts';

interface RoomLobbyPageProps {
  session: RoomSessionDto;
  availableSessions: RoomSessionDto[];
  chatMessages: RoomChatMessageDto[];
  onChatMessage: (message: RoomChatMessageDto) => void;
  onSwitchSession: (participantId: string) => void;
  onExtraSessionJoined: (session: RoomSessionDto) => void;
  onOpenJoinWithCode: (code: string) => void;
  onRoomUpdated: (room: RoomSnapshotDto) => void;
  onMatchStarted: (match: MatchSnapshotDto) => void;
  onLeaveRoom: () => void;
}

export function RoomLobbyPage({
  session,
  availableSessions,
  chatMessages,
  onChatMessage,
  onSwitchSession,
  onExtraSessionJoined,
  onOpenJoinWithCode,
  onRoomUpdated,
  onMatchStarted,
  onLeaveRoom,
}: RoomLobbyPageProps) {
  const { room, participantId, seatToken } = session;
  const isHost = room.hostParticipantId === participantId;
  const currentMember = room.members.find((m) => m.participantId === participantId);

  const [pools, setPools] = useState<PlayerPoolInfoDto[]>([]);
  const [localName, setLocalName] = useState('');
  const [testJoinName, setTestJoinName] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<{ message: string; errorCode?: string } | null>(null);
  const [joinNotice, setJoinNotice] = useState<string | null>(null);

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

  // Automatically enter the match if host starts it from another tab/device
  useEffect(() => {
    if (room.status === 'IN_GAME' && room.matchId) {
      apiClient
        .getMatch(room.matchId)
        .then((snap) => onMatchStarted(snap))
        .catch(() => {});
    }
  }, [room.status, room.matchId, onMatchStarted]);

  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(room.code)}`
      : `?room=${encodeURIComponent(room.code)}`;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Clipboard blocked in some iframe contexts
    }
  };

  const handleCopyInviteLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard blocked in some iframe contexts
    }
  };

  const handlePoolChange = async (poolId: PlayerPoolId) => {
    if (!isHost || room.status !== 'WAITING') return;
    setIsBusy(true);
    setError(null);
    try {
      const updated = await apiClient.updateRoomPool(room.code, seatToken, poolId);
      onRoomUpdated(updated);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError({ message: err.message, errorCode: err.errorCode });
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleAddLocalPlayer = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = localName.trim();
    if (!cleaned) return;
    setIsBusy(true);
    setError(null);
    setJoinNotice(null);
    try {
      const updated = await apiClient.addLocalRoomPlayer(room.code, seatToken, cleaned);
      setLocalName('');
      onRoomUpdated(updated);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError({ message: err.message, errorCode: err.errorCode });
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleTestJoin = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = testJoinName.trim();
    if (!cleaned) {
      setError({ message: 'Enter a player name to test joining this room.', errorCode: 'VALIDATION_ERROR' });
      return;
    }
    setIsBusy(true);
    setError(null);
    setJoinNotice(null);
    try {
      const joinedSession = await apiClient.joinRoom(room.code, cleaned);
      setTestJoinName('');
      onExtraSessionJoined(joinedSession);
      onRoomUpdated(joinedSession.room);
      setJoinNotice(`${cleaned} joined via room code ${room.code}. Switch seats above to preview their view or chat.`);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError({ message: err.message, errorCode: err.errorCode });
      } else {
        setError({ message: 'Could not join room. Please try again.' });
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleStart = async () => {
    setIsBusy(true);
    setError(null);
    try {
      const result = await apiClient.startRoomMatch(room.code, seatToken);
      onRoomUpdated(result.room);
      onMatchStarted(result.match);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError({ message: err.message, errorCode: err.errorCode });
      } else {
        setError({ message: 'Could not start match.' });
      }
    } finally {
      setIsBusy(false);
    }
  };

  const isFull = room.members.length >= room.maxPlayers;
  const canStart = isHost && room.members.length >= 2 && room.status === 'WAITING';

  return (
    <div className="animate-rise-in mx-auto max-w-6xl space-y-6 py-2">
      {/* Header + Glowing Room Code */}
      <div className="relative flex flex-col items-center justify-between gap-6 overflow-hidden rounded-2xl border border-white/10 bg-[#0C0D10] p-6 shadow-[0_24px_60px_rgba(0,0,0,0.65)] sm:flex-row sm:p-7">
        <div className="space-y-1.5 text-center sm:text-left">
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-[#38BDF8]">
            <span className="h-2 w-2 rounded-full bg-[#38BDF8]" />
            Room Lobby · {room.poolLabel}
          </p>
          <h1 className="font-display text-4xl uppercase leading-none text-white sm:text-5xl">
            Waiting for <span className="text-[#38BDF8]">Players</span>
          </h1>
          <p className="text-xs text-[#94A3B8] sm:text-sm">
            {room.cardsPerPlayer} cards each · {room.regulationRounds} regulation rounds + sudden death
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-center gap-2.5">
          <div className="relative rounded-xl border border-[#38BDF8]/60 bg-[#050507] px-7 py-3 shadow-[0_0_28px_rgba(56,189,248,0.16)]">
            <span
              aria-hidden="true"
              className="animate-code-glow pointer-events-none absolute inset-0 rounded-xl ring-1 ring-[#38BDF8]/40"
            />
            <span className="font-mono-stat text-3xl font-bold tracking-[0.26em] text-white">
              {room.code}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-semibold">
            <button
              type="button"
              onClick={() => void handleCopyCode()}
              className="inline-flex items-center gap-1.5 text-[#94A3B8] hover:text-white cursor-pointer"
            >
              {copiedCode ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                  Code copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy code
                </>
              )}
            </button>
            <span aria-hidden="true" className="text-white/20">·</span>
            <button
              type="button"
              onClick={() => void handleCopyInviteLink()}
              className="inline-flex items-center gap-1.5 text-[#94A3B8] hover:text-white cursor-pointer"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                  Invite link copied
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy invite link
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Multi-Seat Switcher */}
      {availableSessions.length > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#38BDF8]/30 bg-[#0D131D] px-4 py-3">
          <p className="flex items-center gap-2 text-xs font-semibold text-[#7DD3FC]">
            <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
            Switch active seat view:
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            {availableSessions.map((s) => {
              const member = room.members.find((m) => m.participantId === s.participantId);
              const active = s.participantId === participantId;
              return (
                <button
                  key={s.participantId}
                  type="button"
                  onClick={() => onSwitchSession(s.participantId)}
                  aria-pressed={active}
                  className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-white text-[#050507]'
                      : 'border border-white/14 bg-[#050507] text-[#CBD5E1] hover:border-white/35 hover:text-white'
                  }`}
                >
                  {member?.displayName ?? s.participantId}
                  {member?.isHost ? ' (Host)' : ' (Guest)'}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Quick Join & Test Bar */}
      {!isFull && room.status === 'WAITING' && (
        <section
          aria-label="Join and test this room"
          className="rounded-2xl border border-[#F59E0B]/35 bg-[#12100A] p-5"
        >
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="space-y-1">
              <h2 className="font-display text-xl uppercase leading-none text-[#FCD34D]">
                Test Joining This Room
              </h2>
              <p className="text-xs leading-relaxed text-[#CBD5E1]">
                Share the invite link in another tab, open the Join page with code{' '}
                <span className="font-mono-stat font-semibold text-white">{room.code}</span>{' '}
                pre-filled, or join right here as Player {room.members.length + 1}.
              </p>
            </div>

            <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center">
              <form onSubmit={handleTestJoin} className="flex gap-2">
                <input
                  type="text"
                  value={testJoinName}
                  maxLength={MAX_NAME_LENGTH}
                  onChange={(e) => {
                    setTestJoinName(e.target.value);
                    setError(null);
                  }}
                  placeholder="Player 2 name (e.g. Maya)"
                  aria-label="Test player name to join room"
                  className="min-h-[40px] w-48 rounded-lg border border-white/15 bg-[#050507] px-3 text-xs text-white placeholder-[#64748B] focus:border-[#38BDF8]"
                />
                <Button type="submit" size="sm" disabled={isBusy}>
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  Join Here
                </Button>
              </form>
              <Button variant="secondary" size="sm" onClick={() => onOpenJoinWithCode(room.code)}>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                Join Page
              </Button>
            </div>
          </div>
          {joinNotice && (
            <p className="animate-fade-in mt-3 text-xs font-medium text-[#7DD3FC]">
              {joinNotice}
            </p>
          )}
        </section>
      )}

      {/* 3-Column Obsidian Hub: Seated | Deck Category | Live Chat with GIFs */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Players Seated */}
        <section className="space-y-4 rounded-2xl border border-white/10 bg-[#0C0D10] p-5 lg:col-span-4">
          <h2 className="font-display text-2xl uppercase leading-none text-white">
            Seated{' '}
            <span className="font-mono-stat text-base text-[#38BDF8]">
              ({room.members.length}/{room.maxPlayers})
            </span>
          </h2>

          <ul className="space-y-2">
            {room.members.map((member, idx) => (
              <li
                key={member.participantId}
                style={{ animationDelay: `${idx * 60}ms` }}
                className="animate-seat-enter flex items-center gap-3 rounded-xl border border-white/10 bg-[#06070A] px-3.5 py-2.5"
              >
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#131823] font-mono-stat text-xs font-bold text-[#38BDF8]">
                  {member.seatIndex + 1}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">
                    {member.displayName}
                    {member.participantId === participantId && (
                      <span className="ml-1.5 text-[11px] font-normal text-[#38BDF8]">(you)</span>
                    )}
                  </p>
                  <p className="text-[11px] text-[#64748B]">
                    {member.isHost
                      ? 'Room Host'
                      : member.isLocal
                        ? 'Local pass-and-play seat'
                        : 'Joined with code'}
                  </p>
                </div>
              </li>
            ))}
          </ul>

          {isHost && !isFull && room.status === 'WAITING' && (
            <form onSubmit={handleAddLocalPlayer} className="flex gap-2 border-t border-white/10 pt-3.5">
              <input
                type="text"
                value={localName}
                maxLength={MAX_NAME_LENGTH}
                onChange={(e) => setLocalName(e.target.value)}
                placeholder="Add local seat..."
                aria-label="Add local player name"
                className="min-h-[38px] flex-1 rounded-lg border border-white/12 bg-[#050507] px-3 text-xs text-white placeholder-[#64748B] focus:border-[#38BDF8]"
              />
              <Button type="submit" variant="secondary" size="sm" disabled={isBusy || !localName.trim()}>
                Add
              </Button>
            </form>
          )}
        </section>

        {/* Deck Category */}
        <section className="space-y-4 rounded-2xl border border-white/10 bg-[#0C0D10] p-5 lg:col-span-4">
          <div className="space-y-0.5">
            <h2 className="font-display text-2xl uppercase leading-none text-white">
              Deck <span className="text-[#F59E0B]">Category</span>
            </h2>
            <p className="text-[11px] text-[#64748B]">
              {isHost ? 'Switch deck before dealing.' : 'Chosen by room host.'}
            </p>
          </div>

          <div className="space-y-2">
            {pools.map((pool) => {
              const active = room.poolId === pool.id;
              const tooSmall = room.members.length > pool.maxPlayers;
              return (
                <button
                  key={pool.id}
                  type="button"
                  disabled={!isHost || isBusy || tooSmall}
                  onClick={() => void handlePoolChange(pool.id)}
                  className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                    active
                      ? 'border-[#38BDF8] bg-[#0F1926] text-white'
                      : !isHost || tooSmall
                        ? 'cursor-default border-white/8 bg-[#07080B] text-[#64748B]'
                        : 'cursor-pointer border-white/10 bg-[#07080B] text-[#CBD5E1] hover:border-white/25'
                  }`}
                >
                  <div>
                    <p className="text-xs font-semibold">{pool.label}</p>
                    <p className="text-[11px] text-[#64748B]">
                      {pool.playerCount} stars · {pool.cardsPerPlayer} cards
                    </p>
                  </div>
                  {active && <Check className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </section>

        {/* Live Room Chat with GIFs */}
        <div className="lg:col-span-4">
          <RoomChatPanel
            roomCode={room.code}
            seatToken={seatToken}
            currentParticipantId={participantId}
            currentDisplayName={currentMember?.displayName ?? 'Player'}
            messages={chatMessages}
            onMessageSent={onChatMessage}
          />
        </div>
      </div>

      {error && (
        <ErrorNotice title="Room update failed" message={error.message} errorCode={error.errorCode} />
      )}

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
        <Button variant="ghost" size="md" onClick={onLeaveRoom}>
          Leave Room
        </Button>

        {isHost ? (
          <Button size="lg" disabled={!canStart || isBusy} onClick={() => void handleStart()}>
            {room.members.length < 2
              ? 'Need at least 2 players'
              : `Deal ${room.cardsPerPlayer} Cards & Start`}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        ) : (
          <p className="text-sm font-medium text-[#94A3B8]">
            Waiting for the host to start the match...
          </p>
        )}
      </div>
    </div>
  );
}
