import {
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Link2,
  Scale,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type {
  MatchMode,
  MatchSnapshotDto,
  PlayerPoolId,
  PlayerPoolInfoDto,
  RoomChatMessageDto,
  RoomSessionDto,
  RoomSnapshotDto,
} from '../types/api.ts';
import { ApiClientError, apiClient } from '../services/apiClient.ts';
import { CelebrationControls } from '../components/celebration/CelebrationControls.tsx';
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
  const [removingId, setRemovingId] = useState<string | null>(null);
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

  const handleSettingsUpdate = async (patch: {
    poolId?: PlayerPoolId;
    gameMode?: MatchMode;
    cardsPerPlayer?: number;
    maxRounds?: number;
    balanceShuffle?: boolean;
  }) => {
    if (!isHost || room.status !== 'WAITING') return;
    setIsBusy(true);
    setError(null);
    try {
      const updated = await apiClient.updateRoomPool(
        room.code,
        seatToken,
        patch.poolId ?? room.poolId,
        undefined,
        {
          gameMode: patch.gameMode ?? room.gameMode,
          cardsPerPlayer: patch.cardsPerPlayer ?? room.cardsPerPlayer,
          maxRounds: patch.maxRounds ?? room.maxRounds,
          balanceShuffle: patch.balanceShuffle ?? room.balanceShuffle,
        },
      );
      onRoomUpdated(updated);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError({ message: err.message, errorCode: err.errorCode });
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleRemovePlayer = async (targetParticipantId: string, displayName: string) => {
    if (!isHost || room.status !== 'WAITING') return;
    setRemovingId(targetParticipantId);
    setError(null);
    setJoinNotice(null);
    try {
      const updated = await apiClient.removeRoomMember(room.code, seatToken, targetParticipantId);
      onRoomUpdated(updated);
      setJoinNotice(`Removed ${displayName} from the room.`);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError({ message: err.message, errorCode: err.errorCode });
      } else {
        setError({ message: 'Could not remove player.' });
      }
    } finally {
      setRemovingId(null);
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
      setJoinNotice(`${cleaned} joined room ${room.code}. Switch seats above to preview their view or chat.`);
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
  const modeSummary =
    room.gameMode === 'LAST_STANDING'
      ? room.maxRounds > 0
        ? `Last Standing (${room.maxRounds}R cap)`
        : 'Last Standing · Until cards end'
      : `Fixed ${room.regulationRounds} Rounds`;

  return (
    <div className="animate-rise-in mx-auto max-w-6xl space-y-6 py-2">
      {/* Minimal Monochrome Lobby Header */}
      <div className="flex flex-col items-center justify-between gap-6 rounded-3xl border border-white/10 bg-[#0d0f12] p-6 shadow-[0_18px_44px_rgba(0,0,0,0.55)] sm:flex-row sm:p-7">
        <div className="space-y-1.5 text-center sm:text-left">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8b929e]">
            Room Lobby · {room.poolLabel}
          </p>
          <h1 className="font-display text-4xl uppercase leading-none text-[#f5f5f7] sm:text-5xl">
            Waiting for <span className="text-[#d4a84f]">Players</span>
          </h1>
          <p className="flex flex-wrap items-center justify-center gap-x-2 text-xs text-[#8b929e] sm:justify-start sm:text-sm">
            <span>{modeSummary}</span>
            <span aria-hidden="true" className="text-white/20">·</span>
            <span className="tabular-nums">{room.cardsPerPlayer} cards each</span>
            <span aria-hidden="true" className="text-white/20">·</span>
            <span>{room.balanceShuffle ? 'Balanced shuffle' : 'Random shuffle'}</span>
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-center gap-2.5">
          <div className="rounded-xl border border-white/20 bg-[#07080a] px-7 py-3">
            <span className="font-mono-stat text-3xl font-bold tracking-[0.26em] text-[#f5f5f7]">
              {room.code}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-medium">
            <button
              type="button"
              onClick={() => void handleCopyCode()}
              className="inline-flex items-center gap-1.5 text-[#94A3B8] transition-colors hover:text-white cursor-pointer"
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
              className="inline-flex items-center gap-1.5 text-[#94A3B8] transition-colors hover:text-white cursor-pointer"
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
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0C0D10] px-4 py-3">
          <p className="flex items-center gap-2 text-xs font-medium text-[#CBD5E1]">
            <Users className="h-4 w-4 shrink-0 text-[#38BDF8]" aria-hidden="true" />
            Switch active seat view
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            {availableSessions.map((s) => {
              const member = room.members.find((m) => m.participantId === s.participantId);
              if (!member) return null;
              const active = s.participantId === participantId;
              return (
                <button
                  key={s.participantId}
                  type="button"
                  onClick={() => onSwitchSession(s.participantId)}
                  aria-pressed={active}
                  className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-white text-[#050507]'
                      : 'border border-white/12 bg-[#050507] text-[#CBD5E1] hover:border-white/35 hover:text-white'
                  }`}
                >
                  {member.displayName}
                  {member.isHost ? ' · Host' : ''}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Quick Join Strip */}
      {!isFull && room.status === 'WAITING' && (
        <section
          aria-label="Invite or add test player"
          className="rounded-2xl border border-white/10 bg-[#0C0D10] p-5"
        >
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="space-y-1">
              <h2 className="font-display text-lg uppercase leading-none text-white">
                Add a Player to Test
              </h2>
              <p className="text-xs leading-relaxed text-[#94A3B8]">
                Open the invite link in another tab with code{' '}
                <span className="font-mono-stat font-semibold text-white">{room.code}</span>{' '}
                or join right here as Player {room.members.length + 1}.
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
                  placeholder="Player name (e.g. Teja)"
                  aria-label="Test player name to join room"
                  className="min-h-[40px] w-48 rounded-lg border border-white/12 bg-[#050507] px-3 text-xs text-white placeholder-[#64748B] focus:border-[#38BDF8]"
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
            <p className="animate-fade-in mt-3 text-xs font-medium text-[#38BDF8]">
              {joinNotice}
            </p>
          )}
        </section>
      )}

      {/* 3-Column Hub */}
      <div className="ccb-reveal grid gap-5 lg:grid-cols-12">
        {/* Players Seated */}
        <section className="space-y-4 rounded-2xl border border-white/10 bg-[#0d0f12] p-5 lg:col-span-4">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-xl uppercase leading-none text-white">
              Players
            </h2>
            <span className="font-mono-stat text-xs text-[#eab308]">
              {room.members.length}/{room.maxPlayers} seated
            </span>
          </div>

          <ul className="divide-y divide-white/[0.08]">
            {room.members.map((member, idx) => {
              const canRemove = isHost && !member.isHost && room.status === 'WAITING';
              return (
                <li
                  key={member.participantId}
                  style={{ animationDelay: `${idx * 50}ms` }}
                  className="animate-seat-enter flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-[#050507] font-mono-stat text-xs font-bold text-white">
                      {member.seatIndex + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">
                        {member.displayName}
                        {member.participantId === participantId && (
                          <span className="ml-1.5 text-xs font-normal text-[#38BDF8]">(you)</span>
                        )}
                      </p>
                      <p className="text-xs text-[#64748B]">
                        {member.isHost
                          ? 'Room host'
                          : member.isLocal
                            ? 'Local seat'
                            : 'Joined by code'}
                      </p>
                    </div>
                  </div>

                  {canRemove && (
                    <button
                      type="button"
                      disabled={removingId === member.participantId}
                      onClick={() => void handleRemovePlayer(member.participantId, member.displayName)}
                      aria-label={`Remove ${member.displayName} from room`}
                      title={`Remove ${member.displayName}`}
                      className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border border-white/12 bg-transparent px-2.5 text-xs font-medium text-[#94A3B8] transition-colors hover:border-[#F43F5E]/60 hover:bg-[#F43F5E]/15 hover:text-[#FDA4AF] disabled:opacity-40 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Remove
                    </button>
                  )}
                </li>
              );
            })}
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

        {/* Rules & Deck */}
        <section className="space-y-4 rounded-2xl border border-[#38bdf8]/14 bg-[#0d1016] p-5 lg:col-span-4">
          <div className="space-y-0.5">
            <h2 className="font-display text-xl uppercase leading-none text-white">
              Rules &amp; Deck
            </h2>
            <p className="text-xs text-[#64748B]">
              {isHost ? 'Adjust before dealing.' : 'Controlled by room host.'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-[#050507] p-1">
            <button
              type="button"
              disabled={!isHost || isBusy}
              onClick={() => void handleSettingsUpdate({ gameMode: 'LAST_STANDING', maxRounds: 0 })}
              className={`min-h-[36px] rounded-lg text-xs font-semibold transition-all ${
                room.gameMode === 'LAST_STANDING'
                  ? 'bg-[#102236] text-[#7DD3FC]'
                  : isHost
                    ? 'text-[#94A3B8] hover:text-white cursor-pointer'
                    : 'text-[#475569] cursor-default'
              }`}
            >
              Last Standing
            </button>
            <button
              type="button"
              disabled={!isHost || isBusy}
              onClick={() => void handleSettingsUpdate({ gameMode: 'FIXED_ROUNDS' })}
              className={`min-h-[36px] rounded-lg text-xs font-semibold transition-all ${
                room.gameMode === 'FIXED_ROUNDS'
                  ? 'bg-[#102236] text-[#7DD3FC]'
                  : isHost
                    ? 'text-[#94A3B8] hover:text-white cursor-pointer'
                    : 'text-[#475569] cursor-default'
              }`}
            >
              Fixed Rounds
            </button>
          </div>

          <button
            type="button"
            disabled={!isHost || isBusy}
            onClick={() => void handleSettingsUpdate({ balanceShuffle: !room.balanceShuffle })}
            className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-all ${
              room.balanceShuffle
                ? 'border-[#38BDF8]/45 bg-[#0D1A2B] text-white'
                : 'border-white/10 bg-[#050507] text-[#94A3B8]'
            } ${isHost ? 'cursor-pointer' : 'cursor-default'}`}
          >
            <span className="flex items-center gap-2 text-xs font-medium">
              <Scale className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
              Balanced card shuffle
            </span>
            <span className={`text-xs font-semibold ${room.balanceShuffle ? 'text-[#38BDF8]' : 'text-[#64748B]'}`}>
              {room.balanceShuffle ? 'On' : 'Off'}
            </span>
          </button>

          <div className="space-y-1.5">
            {pools.map((pool) => {
              const active = room.poolId === pool.id;
              const tooSmall = room.members.length > pool.maxPlayers;
              return (
                <button
                  key={pool.id}
                  type="button"
                  disabled={!isHost || isBusy || tooSmall}
                  onClick={() => void handleSettingsUpdate({ poolId: pool.id })}
                  className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2 text-left transition-all ${
                    active
                      ? 'border-[#38BDF8] bg-[#0D1A2B] text-white'
                      : !isHost || tooSmall
                        ? 'cursor-default border-white/8 bg-[#050507] text-[#475569]'
                        : 'cursor-pointer border-white/10 bg-[#050507] text-[#CBD5E1] hover:border-white/25'
                  }`}
                >
                  <div>
                    <p className="text-xs font-semibold">{pool.label}</p>
                    <p className="font-mono-stat text-[11px] text-[#64748B]">
                      {pool.playerCount} players
                    </p>
                  </div>
                  {active && <Check className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </section>

        {/* Live Room Chat */}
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
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="md" onClick={onLeaveRoom}>
            Leave Room
          </Button>
          <CelebrationControls compact />
        </div>

        {isHost ? (
          <Button
            size="lg"
            disabled={!canStart || isBusy}
            onClick={() => void handleStart()}
          >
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
