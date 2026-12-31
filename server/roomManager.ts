import crypto from 'node:crypto';
import { getPoolInfo, isValidPoolId } from './dataset.ts';
import { GameEngineError, gameEngine } from './gameEngine.ts';
import type {
  CelebrationPayload,
  MatchModeId,
  MatchSnapshot,
  PlayerPoolId,
  RoomChatMessage,
  RoomMember,
  RoomSnapshot,
  RoomStatusId,
} from './types.ts';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 6;
const MAX_STORED_ROOMS = 300;
const ROOM_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_NAME_LENGTH = 24;
const MAX_CHAT_LENGTH = 240;
const MAX_CHAT_HISTORY = 100;
const MAX_GIF_URL_LENGTH = 300;

interface InternalRoomMember extends RoomMember {
  token: string;
}

interface InternalRoom {
  code: string;
  status: RoomStatusId;
  hostParticipantId: string;
  poolId: PlayerPoolId;
  gameMode: MatchModeId;
  maxPlayers: number;
  cardsPerPlayer: number;
  maxRounds: number;
  balanceShuffle: boolean;
  nextSeatCounter: number;
  members: InternalRoomMember[];
  matchId: string | null;
  messages: RoomChatMessage[];
  createdAt: string;
  updatedAt: string;
  lastTouchedMs: number;
}

type RoomListener = (
  event:
    | { type: 'room:updated'; room: RoomSnapshot }
    | { type: 'room:chat'; message: RoomChatMessage }
    | { type: 'room:kicked'; participantId: string; displayName: string }
    | { type: 'room:celebration'; celebration: CelebrationPayload },
) => void;

function cleanText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function validateGifUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.length > MAX_GIF_URL_LENGTH) {
    throw new GameEngineError({
      message: 'GIF URL is too long.',
      status: 400,
      errorCode: 'VALIDATION_ERROR',
    });
  }
  if (/^\/gifs\/[a-z0-9_-]+\.gif$/i.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // Fall through to error
  }
  throw new GameEngineError({
    message: 'Only safe HTTPS GIF links or built-in reactions are allowed.',
    status: 400,
    errorCode: 'VALIDATION_ERROR',
  });
}

function cleanName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim();
}

function normalizeCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH);
}

function generateRoomCode(existing: Map<string, InternalRoom>): string {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    let code = '';
    for (let i = 0; i < CODE_LENGTH; i += 1) {
      code += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
    }
    if (!existing.has(code)) return code;
  }
  throw new GameEngineError({
    message: 'Could not allocate a unique room code. Please try again.',
    status: 500,
    errorCode: 'INTERNAL_ERROR',
  });
}

function generateToken(): string {
  return crypto.randomBytes(18).toString('base64url');
}

function clampCardsPerPlayer(poolId: PlayerPoolId, maxPlayers: number, requested: unknown): number {
  const pool = getPoolInfo(poolId);
  const maxSupported = Math.max(3, Math.floor(pool.playerCount / Math.max(2, maxPlayers)));
  if (typeof requested === 'number' && Number.isFinite(requested)) {
    return Math.min(maxSupported, Math.min(12, Math.max(3, Math.floor(requested))));
  }
  return Math.min(maxSupported, pool.cardsPerPlayer);
}

function parseGameMode(raw: unknown): MatchModeId {
  if (typeof raw === 'string' && raw.trim().toUpperCase() === 'FIXED_ROUNDS') {
    return 'FIXED_ROUNDS';
  }
  return 'LAST_STANDING';
}

function parseMaxRounds(raw: unknown, gameMode: MatchModeId, poolRegulation: number): number {
  if (gameMode === 'FIXED_ROUNDS') {
    return poolRegulation;
  }
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const val = Math.floor(raw);
    if (val <= 0) return 0; // Unlimited until cards run out
    return Math.min(60, Math.max(4, val));
  }
  return 0;
}

function toRoomSnapshot(room: InternalRoom): RoomSnapshot {
  const pool = getPoolInfo(room.poolId);
  const regulationRounds =
    room.gameMode === 'LAST_STANDING' ? room.maxRounds : pool.regulationRounds;
  return {
    code: room.code,
    status: room.status,
    hostParticipantId: room.hostParticipantId,
    poolId: room.poolId,
    poolLabel: pool.label,
    gameMode: room.gameMode,
    maxPlayers: room.maxPlayers,
    cardsPerPlayer: room.cardsPerPlayer,
    regulationRounds,
    suddenDeathRounds: pool.suddenDeathRounds,
    maxRounds: room.maxRounds,
    balanceShuffle: room.balanceShuffle,
    members: room.members.map(({ token: _omit, ...member }) => ({ ...member })),
    matchId: room.matchId,
    createdAt: room.createdAt,
    updatedAt: room.updatedAt,
  };
}

export class RoomManager {
  private readonly rooms = new Map<string, InternalRoom>();
  private readonly listeners = new Map<string, Set<RoomListener>>();

  private pruneExpired(): void {
    const now = Date.now();
    for (const [code, room] of this.rooms.entries()) {
      if (now - room.lastTouchedMs > ROOM_TTL_MS) {
        this.rooms.delete(code);
        this.listeners.delete(code);
      }
    }
    if (this.rooms.size >= MAX_STORED_ROOMS) {
      const oldest = Array.from(this.rooms.values()).sort(
        (a, b) => a.lastTouchedMs - b.lastTouchedMs,
      );
      const count = Math.max(1, this.rooms.size - MAX_STORED_ROOMS + 1);
      for (let i = 0; i < count; i += 1) {
        this.rooms.delete(oldest[i].code);
        this.listeners.delete(oldest[i].code);
      }
    }
  }

  private requireRoom(rawCode: unknown): InternalRoom {
    const code = normalizeCode(rawCode);
    if (code.length !== CODE_LENGTH) {
      throw new GameEngineError({
        message: 'Enter a valid 6-character room code.',
        status: 400,
        errorCode: 'VALIDATION_ERROR',
      });
    }
    const room = this.rooms.get(code);
    if (!room) {
      throw new GameEngineError({
        message: `Room '${code}' was not found or has expired.`,
        status: 404,
        errorCode: 'NOT_FOUND',
      });
    }
    room.lastTouchedMs = Date.now();
    return room;
  }

  private requireHost(room: InternalRoom, rawToken: unknown): InternalRoomMember {
    const token = typeof rawToken === 'string' ? rawToken.trim() : '';
    const host = room.members.find((m) => m.participantId === room.hostParticipantId);
    if (!host || !token || host.token !== token) {
      throw new GameEngineError({
        message: 'Only the room host can perform this action.',
        status: 403,
        errorCode: 'FORBIDDEN',
      });
    }
    return host;
  }

  private emit(room: InternalRoom): void {
    const subs = this.listeners.get(room.code);
    if (!subs || subs.size === 0) return;
    const payload = { type: 'room:updated' as const, room: toRoomSnapshot(room) };
    for (const listener of subs) {
      try {
        listener(payload);
      } catch {
        // Ignore dropped listener errors
      }
    }
  }

  private emitChat(room: InternalRoom, message: RoomChatMessage): void {
    const subs = this.listeners.get(room.code);
    if (!subs || subs.size === 0) return;
    const payload = { type: 'room:chat' as const, message };
    for (const listener of subs) {
      try {
        listener(payload);
      } catch {
        // Ignore dropped listener errors
      }
    }
  }

  private emitKicked(room: InternalRoom, participantId: string, displayName: string): void {
    const subs = this.listeners.get(room.code);
    if (!subs || subs.size === 0) return;
    const payload = { type: 'room:kicked' as const, participantId, displayName };
    for (const listener of subs) {
      try {
        listener(payload);
      } catch {
        // Ignore dropped listener errors
      }
    }
  }

  emitCelebration(matchId: string, celebration: CelebrationPayload): void {
    for (const room of this.rooms.values()) {
      if (room.matchId === matchId) {
        const subs = this.listeners.get(room.code);
        if (subs && subs.size > 0) {
          const payload = { type: 'room:celebration' as const, celebration };
          for (const listener of subs) {
            try {
              listener(payload);
            } catch {
              // Ignore dropped listener errors
            }
          }
        }
        break;
      }
    }
  }

  subscribe(rawCode: string, listener: RoomListener): () => void {
    const room = this.requireRoom(rawCode);
    let subs = this.listeners.get(room.code);
    if (!subs) {
      subs = new Set();
      this.listeners.set(room.code, subs);
    }
    subs.add(listener);
    return () => {
      subs?.delete(listener);
      if (subs && subs.size === 0) {
        this.listeners.delete(room.code);
      }
    };
  }

  createRoom(input: {
    hostName: unknown;
    poolId?: unknown;
    maxPlayers?: unknown;
    gameMode?: unknown;
    cardsPerPlayer?: unknown;
    maxRounds?: unknown;
    balanceShuffle?: unknown;
  }): { room: RoomSnapshot; participantId: string; seatToken: string } {
    const name = cleanName(input.hostName);
    if (!name) {
      throw new GameEngineError({
        message: 'Enter your display name to create a room.',
        status: 400,
        errorCode: 'VALIDATION_ERROR',
      });
    }
    if (name.length > MAX_NAME_LENGTH) {
      throw new GameEngineError({
        message: `Display names must be ${MAX_NAME_LENGTH} characters or fewer.`,
        status: 400,
        errorCode: 'VALIDATION_ERROR',
      });
    }

    const rawPool = typeof input.poolId === 'string' ? input.poolId.trim().toUpperCase() : 'ALL';
    const poolId: PlayerPoolId = isValidPoolId(rawPool) ? rawPool : 'ALL';
    const poolInfo = getPoolInfo(poolId);

    const parsedMax =
      typeof input.maxPlayers === 'number' && Number.isFinite(input.maxPlayers)
        ? Math.floor(input.maxPlayers)
        : poolInfo.maxPlayers;
    const maxPlayers = Math.min(poolInfo.maxPlayers, Math.max(2, parsedMax));
    const gameMode = parseGameMode(input.gameMode);
    const cardsPerPlayer = clampCardsPerPlayer(poolId, maxPlayers, input.cardsPerPlayer);
    const maxRounds = parseMaxRounds(input.maxRounds, gameMode, poolInfo.regulationRounds);
    const balanceShuffle = typeof input.balanceShuffle === 'boolean' ? input.balanceShuffle : true;

    this.pruneExpired();

    const code = generateRoomCode(this.rooms);
    const now = new Date().toISOString();
    const hostToken = generateToken();
    const host: InternalRoomMember = {
      participantId: 'p-1',
      seatIndex: 0,
      displayName: name,
      isHost: true,
      isLocal: false,
      joinedAt: now,
      token: hostToken,
    };

    const room: InternalRoom = {
      code,
      status: 'WAITING',
      hostParticipantId: host.participantId,
      poolId,
      gameMode,
      maxPlayers,
      cardsPerPlayer,
      maxRounds,
      balanceShuffle,
      nextSeatCounter: 2,
      members: [host],
      matchId: null,
      messages: [],
      createdAt: now,
      updatedAt: now,
      lastTouchedMs: Date.now(),
    };

    this.rooms.set(code, room);
    return {
      room: toRoomSnapshot(room),
      participantId: host.participantId,
      seatToken: hostToken,
    };
  }

  getRoom(rawCode: string): RoomSnapshot {
    return toRoomSnapshot(this.requireRoom(rawCode));
  }

  updateRoomPool(
    rawCode: string,
    hostToken: unknown,
    rawPoolId: unknown,
    rawMaxPlayers?: unknown,
    extras?: {
      gameMode?: unknown;
      cardsPerPlayer?: unknown;
      maxRounds?: unknown;
      balanceShuffle?: unknown;
    },
  ): RoomSnapshot {
    const room = this.requireRoom(rawCode);
    this.requireHost(room, hostToken);

    if (room.status !== 'WAITING') {
      throw new GameEngineError({
        message: 'Cannot change room settings after the match has started.',
        status: 409,
        errorCode: 'INVALID_STATE',
      });
    }

    const poolParam =
      typeof rawPoolId === 'string' && rawPoolId.trim()
        ? rawPoolId.trim().toUpperCase()
        : room.poolId;
    if (!isValidPoolId(poolParam)) {
      throw new GameEngineError({
        message: 'Select a valid player pool category.',
        status: 400,
        errorCode: 'VALIDATION_ERROR',
      });
    }

    const poolInfo = getPoolInfo(poolParam);
    const requestedMax =
      typeof rawMaxPlayers === 'number' && Number.isFinite(rawMaxPlayers)
        ? Math.floor(rawMaxPlayers)
        : Math.min(room.maxPlayers, poolInfo.maxPlayers);
    const nextMax = Math.min(poolInfo.maxPlayers, Math.max(2, requestedMax));

    if (room.members.length > nextMax) {
      throw new GameEngineError({
        message: `${poolInfo.label} supports up to ${poolInfo.maxPlayers} players. Currently ${room.members.length} players have joined.`,
        status: 409,
        errorCode: 'INVALID_STATE',
      });
    }

    const nextMode =
      extras?.gameMode !== undefined ? parseGameMode(extras.gameMode) : room.gameMode;
    const nextCards =
      extras?.cardsPerPlayer !== undefined
        ? clampCardsPerPlayer(poolParam, nextMax, extras.cardsPerPlayer)
        : clampCardsPerPlayer(poolParam, nextMax, room.cardsPerPlayer);
    const nextMaxRounds =
      extras?.maxRounds !== undefined
        ? parseMaxRounds(extras.maxRounds, nextMode, poolInfo.regulationRounds)
        : parseMaxRounds(room.maxRounds, nextMode, poolInfo.regulationRounds);
    const nextBalance =
      typeof extras?.balanceShuffle === 'boolean' ? extras.balanceShuffle : room.balanceShuffle;

    room.poolId = poolParam;
    room.maxPlayers = nextMax;
    room.gameMode = nextMode;
    room.cardsPerPlayer = nextCards;
    room.maxRounds = nextMaxRounds;
    room.balanceShuffle = nextBalance;
    room.updatedAt = new Date().toISOString();
    this.emit(room);
    return toRoomSnapshot(room);
  }

  joinRoom(
    rawCode: string,
    rawDisplayName: unknown,
  ): { room: RoomSnapshot; participantId: string; seatToken: string } {
    const room = this.requireRoom(rawCode);
    if (room.status !== 'WAITING') {
      throw new GameEngineError({
        message: 'This room has already started playing.',
        status: 409,
        errorCode: 'INVALID_STATE',
      });
    }
    if (room.members.length >= room.maxPlayers) {
      throw new GameEngineError({
        message: `This room is full (${room.maxPlayers}/${room.maxPlayers} players).`,
        status: 409,
        errorCode: 'INVALID_STATE',
      });
    }

    const name = cleanName(rawDisplayName);
    if (!name) {
      throw new GameEngineError({
        message: 'Enter your display name to join.',
        status: 400,
        errorCode: 'VALIDATION_ERROR',
      });
    }
    if (name.length > MAX_NAME_LENGTH) {
      throw new GameEngineError({
        message: `Display names must be ${MAX_NAME_LENGTH} characters or fewer.`,
        status: 400,
        errorCode: 'VALIDATION_ERROR',
      });
    }

    const duplicate = room.members.some(
      (m) => m.displayName.toLowerCase() === name.toLowerCase(),
    );
    if (duplicate) {
      throw new GameEngineError({
        message: `Someone named '${name}' is already in this room. Pick another name.`,
        status: 409,
        errorCode: 'VALIDATION_ERROR',
      });
    }

    const seatIndex = room.members.length;
    const participantId = `p-${room.nextSeatCounter}`;
    room.nextSeatCounter += 1;
    const token = generateToken();
    const now = new Date().toISOString();

    room.members.push({
      participantId,
      seatIndex,
      displayName: name,
      isHost: false,
      isLocal: false,
      joinedAt: now,
      token,
    });
    room.updatedAt = now;
    this.emit(room);

    return {
      room: toRoomSnapshot(room),
      participantId,
      seatToken: token,
    };
  }

  addLocalSeat(rawCode: string, hostToken: unknown, rawDisplayName: unknown): RoomSnapshot {
    const room = this.requireRoom(rawCode);
    this.requireHost(room, hostToken);

    if (room.status !== 'WAITING') {
      throw new GameEngineError({
        message: 'Cannot add players after the match has started.',
        status: 409,
        errorCode: 'INVALID_STATE',
      });
    }
    if (room.members.length >= room.maxPlayers) {
      throw new GameEngineError({
        message: `Room is full (${room.maxPlayers}/${room.maxPlayers} players).`,
        status: 409,
        errorCode: 'INVALID_STATE',
      });
    }

    const name = cleanName(rawDisplayName);
    if (!name) {
      throw new GameEngineError({
        message: 'Enter a name for the local player.',
        status: 400,
        errorCode: 'VALIDATION_ERROR',
      });
    }
    if (name.length > MAX_NAME_LENGTH) {
      throw new GameEngineError({
        message: `Display names must be ${MAX_NAME_LENGTH} characters or fewer.`,
        status: 400,
        errorCode: 'VALIDATION_ERROR',
      });
    }
    if (room.members.some((m) => m.displayName.toLowerCase() === name.toLowerCase())) {
      throw new GameEngineError({
        message: `'${name}' is already in the room.`,
        status: 409,
        errorCode: 'VALIDATION_ERROR',
      });
    }

    const seatIndex = room.members.length;
    const participantId = `p-${room.nextSeatCounter}`;
    room.nextSeatCounter += 1;
    const now = new Date().toISOString();
    room.members.push({
      participantId,
      seatIndex,
      displayName: name,
      isHost: false,
      isLocal: true,
      joinedAt: now,
      token: generateToken(),
    });
    room.updatedAt = now;
    this.emit(room);
    return toRoomSnapshot(room);
  }

  removeMember(rawCode: string, hostToken: unknown, targetParticipantId: unknown): RoomSnapshot {
    const room = this.requireRoom(rawCode);
    this.requireHost(room, hostToken);

    if (room.status !== 'WAITING') {
      throw new GameEngineError({
        message: 'Players can only be removed before the match starts.',
        status: 409,
        errorCode: 'INVALID_STATE',
      });
    }

    const targetId = typeof targetParticipantId === 'string' ? targetParticipantId.trim() : '';
    if (!targetId) {
      throw new GameEngineError({
        message: 'Specify the player to remove.',
        status: 400,
        errorCode: 'VALIDATION_ERROR',
      });
    }

    if (targetId === room.hostParticipantId) {
      throw new GameEngineError({
        message: 'The room host cannot remove themselves.',
        status: 400,
        errorCode: 'VALIDATION_ERROR',
      });
    }

    const idx = room.members.findIndex((m) => m.participantId === targetId);
    if (idx === -1) {
      throw new GameEngineError({
        message: 'Player not found in this room.',
        status: 404,
        errorCode: 'NOT_FOUND',
      });
    }

    const [removed] = room.members.splice(idx, 1);
    room.members.forEach((member, i) => {
      member.seatIndex = i;
    });
    room.updatedAt = new Date().toISOString();

    this.emitKicked(room, removed.participantId, removed.displayName);
    this.emit(room);
    return toRoomSnapshot(room);
  }

  startMatch(
    rawCode: string,
    hostToken: unknown,
  ): { room: RoomSnapshot; match: MatchSnapshot } {
    const room = this.requireRoom(rawCode);
    this.requireHost(room, hostToken);

    if (room.status !== 'WAITING') {
      throw new GameEngineError({
        message: 'Match has already started for this room.',
        status: 409,
        errorCode: 'INVALID_STATE',
      });
    }
    if (room.members.length < 2) {
      throw new GameEngineError({
        message: 'At least 2 players must join before starting the match.',
        status: 409,
        errorCode: 'VALIDATION_ERROR',
      });
    }

    const orderedNames = [...room.members]
      .sort((a, b) => a.seatIndex - b.seatIndex)
      .map((m) => m.displayName);

    const match = gameEngine.createMatch(orderedNames, {
      poolId: room.poolId,
      gameMode: room.gameMode,
      cardsPerPlayer: room.cardsPerPlayer,
      maxRounds: room.maxRounds,
      balanceShuffle: room.balanceShuffle,
    });
    room.matchId = match.matchId;
    room.status = 'IN_GAME';
    room.updatedAt = new Date().toISOString();
    this.emit(room);

    return {
      room: toRoomSnapshot(room),
      match,
    };
  }

  getChatMessages(rawCode: string): RoomChatMessage[] {
    const room = this.requireRoom(rawCode);
    return room.messages.map((m) => ({ ...m }));
  }

  postChatMessage(
    rawCode: string,
    rawToken: unknown,
    input: { text?: unknown; gifUrl?: unknown; gifTitle?: unknown },
  ): RoomChatMessage {
    const room = this.requireRoom(rawCode);
    const token = typeof rawToken === 'string' ? rawToken.trim() : '';
    const sender = room.members.find((m) => m.token === token);
    if (!sender) {
      throw new GameEngineError({
        message: 'Join this room to send chat messages.',
        status: 403,
        errorCode: 'FORBIDDEN',
      });
    }

    const text = cleanText(input.text, MAX_CHAT_LENGTH);
    const gifUrl = validateGifUrl(input.gifUrl);
    const gifTitle = gifUrl ? cleanText(input.gifTitle, 40) || 'GIF' : null;

    if (!text && !gifUrl) {
      throw new GameEngineError({
        message: 'Type a message or pick a GIF before sending.',
        status: 400,
        errorCode: 'VALIDATION_ERROR',
      });
    }

    const message: RoomChatMessage = {
      id: `msg-${crypto.randomBytes(6).toString('hex')}`,
      roomCode: room.code,
      participantId: sender.participantId,
      displayName: sender.displayName,
      text: text || null,
      gifUrl,
      gifTitle,
      timestamp: new Date().toISOString(),
    };

    room.messages.push(message);
    if (room.messages.length > MAX_CHAT_HISTORY) {
      room.messages.splice(0, room.messages.length - MAX_CHAT_HISTORY);
    }
    room.updatedAt = message.timestamp;
    this.emitChat(room, message);
    return { ...message };
  }

  notifyMatchUpdated(matchId: string): void {
    for (const room of this.rooms.values()) {
      if (room.matchId === matchId) {
        try {
          const snap = gameEngine.getMatch(matchId);
          room.status = snap.status === 'COMPLETED' ? 'COMPLETED' : 'IN_GAME';
        } catch {
          // ignore
        }
        room.updatedAt = new Date().toISOString();
        this.emit(room);
        break;
      }
    }
  }
}

export const roomManager = new RoomManager();
