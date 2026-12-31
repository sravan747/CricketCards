import type { CelebrationEventType, CelebrationPayloadDto } from '../types/api.ts';
import { CommentaryPicker, type CommentaryContext } from './commentaryLibrary.ts';

export const AUDIO_ASSET_PATHS: Record<CelebrationEventType, string> = {
  POINT_EARNED: '/audio/point-earned.mp3',
  ROUND_WIN: '/audio/round-win.mp3',
  SUDDEN_DEATH_WIN: '/audio/sudden-death-win.mp3',
  MATCH_WIN: '/audio/match-win.mp3',
  ROUND_TIE: '/audio/round-tie.mp3',
};

export const AUDIO_ASSET_VARIANTS: Record<CelebrationEventType, readonly string[]> = {
  POINT_EARNED: ['/audio/point-earned.mp3', '/audio/point-earned-2.mp3'],
  ROUND_WIN: [
    '/audio/round-win.mp3',
    '/audio/round-win-2.mp3',
    '/audio/round-win-4.mp3',
    '/audio/round-win-3.mp3',
  ],
  SUDDEN_DEATH_WIN: ['/audio/sudden-death-win.mp3'],
  MATCH_WIN: ['/audio/match-win.mp3'],
  ROUND_TIE: ['/audio/round-tie.mp3'],
};

export const CARD_FLIP_AUDIO_PATH = '/audio/card-flip.mp3';

const PREFS_STORAGE_KEY = 'ccb:celebration-prefs:v1';

export interface CelebrationPreferences {
  soundEnabled: boolean;
  volume: number; // 0..1
  commentaryEnabled: boolean;
  reduceMotion: boolean;
}

export interface ActiveCelebration {
  eventId: string;
  eventType: CelebrationEventType;
  headline: string;
  detail: string;
  winnerDisplayNames: string[];
  pointsAwarded: number;
  cardsWon: number;
  showConfetti: boolean;
  isMajorWin: boolean;
  triggeredAt: number;
}

export interface TriggerCelebrationInput {
  eventId: string;
  eventType: CelebrationEventType;
  winnerDisplayNames?: string[];
  pointsAwarded?: number;
  cardsWon?: number;
  categoryLabel?: string;
  bestValueDisplay?: string;
  /** Whether the local viewer earned points (used to suppress sound when points === 0 for personal point events). */
  viewerPointsEarned?: number;
  /** If true, always plays regardless of viewerPointsEarned (e.g. shared room/pass-and-play table). */
  isTableWideEvent?: boolean;
  /** Allow explicitly re-testing the same sound from controls. */
  force?: boolean;
}

export interface AudioHandle {
  play(): Promise<void> | void;
  pause(): void;
  currentTime: number;
  volume: number;
  muted: boolean;
  src: string;
}

export interface AudioAdapter {
  createAudio(src: string): AudioHandle;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function createBrowserAudioAdapter(): AudioAdapter {
  return {
    createAudio(src: string): AudioHandle {
      const audio = new Audio(src);
      audio.preload = 'auto';
      return audio;
    },
  };
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Storage restricted
  }
  return null;
}

function detectOsReduceMotion(): boolean {
  try {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
  } catch {
    // ignore
  }
  return false;
}

function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 0.7;
  return Math.min(1, Math.max(0, value));
}

export interface CelebrationState {
  preferences: CelebrationPreferences;
  activeCelebration: ActiveCelebration | null;
  audioUnlocked: boolean;
  lastAudioError: string | null;
  lastPlayedEventId: string | null;
  lastPlayedEventType: CelebrationEventType | null;
}

type StateListener = (state: CelebrationState) => void;

export class CelebrationService {
  private readonly audioAdapter: AudioAdapter;
  private readonly storage: StorageLike | null;
  private readonly commentaryPicker: CommentaryPicker;
  private readonly listeners = new Set<StateListener>();
  private readonly processedEventIds = new Set<string>();
  private readonly maxProcessedIds = 120;
  private readonly lastVariantIndex = new Map<CelebrationEventType, number>();
  private readonly preloadedAudio = new Map<string, AudioHandle>();

  private currentAudio: AudioHandle | null = null;
  private dismissTimer: ReturnType<typeof setTimeout> | null = null;
  private state: CelebrationState;

  constructor(options?: {
    audioAdapter?: AudioAdapter;
    storage?: StorageLike | null;
    commentaryPicker?: CommentaryPicker;
  }) {
    this.audioAdapter = options?.audioAdapter ?? createBrowserAudioAdapter();
    this.storage = options?.storage === undefined ? getDefaultStorage() : options.storage;
    this.commentaryPicker = options?.commentaryPicker ?? new CommentaryPicker();

    this.state = {
      preferences: this.loadPreferences(),
      activeCelebration: null,
      audioUnlocked: false,
      lastAudioError: null,
      lastPlayedEventId: null,
      lastPlayedEventType: null,
    };
  }

  private loadPreferences(): CelebrationPreferences {
    const defaults: CelebrationPreferences = {
      soundEnabled: true,
      volume: 0.72,
      commentaryEnabled: true,
      reduceMotion: detectOsReduceMotion(),
    };
    if (!this.storage) return defaults;

    try {
      const raw = this.storage.getItem(PREFS_STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw) as Partial<CelebrationPreferences>;
      return {
        soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : defaults.soundEnabled,
        volume: typeof parsed.volume === 'number' ? clampVolume(parsed.volume) : defaults.volume,
        commentaryEnabled:
          typeof parsed.commentaryEnabled === 'boolean'
            ? parsed.commentaryEnabled
            : defaults.commentaryEnabled,
        reduceMotion:
          typeof parsed.reduceMotion === 'boolean' ? parsed.reduceMotion : defaults.reduceMotion,
      };
    } catch {
      return defaults;
    }
  }

  private persistPreferences(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(PREFS_STORAGE_KEY, JSON.stringify(this.state.preferences));
    } catch {
      // Storage quota or privacy mode
    }
  }

  private notify(): void {
    const snapshot = this.getState();
    for (const listener of this.listeners) {
      try {
        listener(snapshot);
      } catch {
        // Ignore listener errors
      }
    }
  }

  getState(): CelebrationState {
    return {
      ...this.state,
      preferences: { ...this.state.preferences },
      activeCelebration: this.state.activeCelebration
        ? { ...this.state.activeCelebration }
        : null,
    };
  }

  subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Marks browser audio as unlocked and preloads bundled clips for zero-latency playback. */
  unlockAudio(): void {
    if (this.state.audioUnlocked) return;
    this.state.audioUnlocked = true;
    try {
      const allPaths = new Set<string>([CARD_FLIP_AUDIO_PATH]);
      for (const variants of Object.values(AUDIO_ASSET_VARIANTS)) {
        for (const p of variants) allPaths.add(p);
      }
      for (const src of allPaths) {
        if (!this.preloadedAudio.has(src)) {
          this.preloadedAudio.set(src, this.audioAdapter.createAudio(src));
        }
      }
    } catch {
      // Preload is best-effort; gameplay continues cleanly if audio cannot initialize
    }
    this.notify();
  }

  updatePreferences(patch: Partial<CelebrationPreferences>): void {
    const next: CelebrationPreferences = {
      ...this.state.preferences,
      ...patch,
      volume:
        patch.volume !== undefined ? clampVolume(patch.volume) : this.state.preferences.volume,
    };
    this.state.preferences = next;

    if (this.currentAudio) {
      this.currentAudio.volume = next.soundEnabled ? next.volume : 0;
      this.currentAudio.muted = !next.soundEnabled;
      if (!next.soundEnabled) {
        this.stopAudio();
      }
    }

    this.persistPreferences();
    this.notify();
  }

  setSoundEnabled(enabled: boolean): void {
    this.updatePreferences({ soundEnabled: enabled });
  }

  setVolume(volume: number): void {
    this.updatePreferences({ volume });
  }

  setCommentaryEnabled(enabled: boolean): void {
    this.updatePreferences({ commentaryEnabled: enabled });
  }

  setReduceMotion(enabled: boolean): void {
    this.updatePreferences({ reduceMotion: enabled });
  }

  stopAudio(): void {
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
      } catch {
        // Ignore cleanup errors
      }
      this.currentAudio = null;
    }
  }

  dismissCelebration(): void {
    if (this.dismissTimer) {
      clearTimeout(this.dismissTimer);
      this.dismissTimer = null;
    }
    if (this.state.activeCelebration !== null) {
      this.state.activeCelebration = null;
      this.notify();
    }
  }

  private rememberEventId(eventId: string): void {
    this.processedEventIds.add(eventId);
    if (this.processedEventIds.size > this.maxProcessedIds) {
      const first = this.processedEventIds.values().next().value;
      if (first) this.processedEventIds.delete(first);
    }
  }

  private pickAudioSrc(eventType: CelebrationEventType): string | null {
    const variants = AUDIO_ASSET_VARIANTS[eventType];
    if (!variants || variants.length === 0) {
      return AUDIO_ASSET_PATHS[eventType] ?? null;
    }
    if (variants.length === 1) return variants[0];
    const prevIdx = this.lastVariantIndex.get(eventType) ?? -1;
    const nextIdx = (prevIdx + 1) % variants.length;
    this.lastVariantIndex.set(eventType, nextIdx);
    return variants[nextIdx];
  }

  private getOrCreateAudio(src: string): AudioHandle {
    const cached = this.preloadedAudio.get(src);
    if (cached) {
      try {
        cached.currentTime = 0;
      } catch {
        // ignore seek errors
      }
      return cached;
    }
    return this.audioAdapter.createAudio(src);
  }

  /** Plays a short, crisp tabletop card slide/flip cue without replacing active fanfare rules. */
  playCardFlip(): boolean {
    if (!this.state.preferences.soundEnabled || this.state.preferences.volume <= 0) {
      return false;
    }
    try {
      const audio = this.getOrCreateAudio(CARD_FLIP_AUDIO_PATH);
      audio.volume = Math.min(1, this.state.preferences.volume * 0.55);
      audio.muted = false;
      const maybePromise = audio.play();
      if (maybePromise && typeof (maybePromise as Promise<void>).catch === 'function') {
        void (maybePromise as Promise<void>).catch(() => {});
      }
      return true;
    } catch {
      return false;
    }
  }

  private playSoundForEvent(eventType: CelebrationEventType, eventId: string): boolean {
    if (!this.state.preferences.soundEnabled || this.state.preferences.volume <= 0) {
      return false;
    }

    const src = this.pickAudioSrc(eventType);
    if (!src) return false;

    // Never play multiple celebration sounds simultaneously
    this.stopAudio();

    try {
      const audio = this.getOrCreateAudio(src);
      audio.volume = this.state.preferences.volume;
      audio.muted = false;
      this.currentAudio = audio;
      this.state.lastPlayedEventId = eventId;
      this.state.lastPlayedEventType = eventType;
      this.state.lastAudioError = null;

      const maybePromise = audio.play();
      if (maybePromise && typeof (maybePromise as Promise<void>).catch === 'function') {
        void (maybePromise as Promise<void>).catch((err: unknown) => {
          this.state.lastAudioError =
            err instanceof Error ? err.message : 'Audio playback was blocked or failed.';
          this.currentAudio = null;
          this.notify();
        });
      }
      return true;
    } catch (err) {
      this.state.lastAudioError =
        err instanceof Error ? err.message : 'Unable to load audio asset.';
      this.currentAudio = null;
      return false;
    }
  }

  /**
   * Triggers a server-confirmed celebration event (audio + commentary + visual banner).
   * Returns true if the event was processed, false if deduplicated.
   */
  trigger(input: TriggerCelebrationInput): boolean {
    if (!input.force && this.processedEventIds.has(input.eventId)) {
      return false;
    }
    this.rememberEventId(input.eventId);

    const pointsAwarded = input.pointsAwarded ?? 0;
    const cardsWon = input.cardsWon ?? 0;
    const winnerNames = input.winnerDisplayNames ?? [];

    // Do NOT play celebratory audio when a participant explicitly received zero points
    // on a point-earned/round-win event (ties still play suspense effect).
    const isVictoryAudio =
      input.eventType === 'POINT_EARNED' || input.eventType === 'ROUND_WIN';
    const receivedZeroPoints =
      !input.isTableWideEvent &&
      input.viewerPointsEarned !== undefined &&
      input.viewerPointsEarned <= 0 &&
      isVictoryAudio;

    const noPointsOnPointEvent =
      input.eventType === 'POINT_EARNED' &&
      pointsAwarded <= 0 &&
      cardsWon <= 0;

    if (!receivedZeroPoints && !noPointsOnPointEvent) {
      this.playSoundForEvent(input.eventType, input.eventId);
    }

    const isMajorWin =
      input.eventType === 'SUDDEN_DEATH_WIN' || input.eventType === 'MATCH_WIN';
    const showConfetti = isMajorWin && !this.state.preferences.reduceMotion;

    const ctx: CommentaryContext = {
      winnerName: winnerNames.join(' & '),
      categoryLabel: input.categoryLabel,
      bestValueDisplay: input.bestValueDisplay,
      cardsWon,
      pointsAwarded,
    };

    const headline = this.state.preferences.commentaryEnabled
      ? this.commentaryPicker.pickLine(input.eventType)
      : input.eventType === 'ROUND_TIE'
        ? 'Round tied'
        : input.eventType === 'MATCH_WIN'
          ? 'Match champion'
          : input.eventType === 'SUDDEN_DEATH_WIN'
            ? 'Sudden death winner'
            : `${winnerNames[0] ?? 'Player'} won the round`;

    const detail = this.commentaryPicker.buildDetail(input.eventType, ctx);

    this.state.activeCelebration = {
      eventId: input.eventId,
      eventType: input.eventType,
      headline,
      detail,
      winnerDisplayNames: winnerNames,
      pointsAwarded,
      cardsWon,
      showConfetti,
      isMajorWin,
      triggeredAt: Date.now(),
    };

    if (this.dismissTimer) {
      clearTimeout(this.dismissTimer);
    }
    const displayDurationMs = isMajorWin ? 5500 : 3800;
    this.dismissTimer = setTimeout(() => {
      this.dismissCelebration();
    }, displayDurationMs);

    this.notify();
    return true;
  }

  /** Convenience handler for server-emitted CelebrationPayloadDto objects. */
  handleServerEvent(
    payload: CelebrationPayloadDto,
    options?: { viewerParticipantId?: string | null; isTableWideEvent?: boolean },
  ): boolean {
    let viewerPointsEarned: number | undefined;
    if (options?.viewerParticipantId && !options.isTableWideEvent) {
      const viewerWon = payload.winnerParticipantIds.includes(options.viewerParticipantId);
      viewerPointsEarned = viewerWon ? Math.max(payload.pointsAwarded, 1) : 0;
    }

    return this.trigger({
      eventId: payload.eventId,
      eventType: payload.eventType,
      winnerDisplayNames: payload.winnerDisplayNames,
      pointsAwarded: payload.pointsAwarded,
      cardsWon: payload.cardsWon,
      categoryLabel: payload.categoryLabel,
      bestValueDisplay: payload.bestValueDisplay,
      viewerPointsEarned,
      isTableWideEvent: options?.isTableWideEvent ?? true,
    });
  }

  /** Preview audio safely when the user clicks "Test sound" in controls. */
  previewSound(eventType: CelebrationEventType = 'ROUND_WIN'): void {
    this.unlockAudio();
    this.trigger({
      eventId: `preview-${Date.now()}`,
      eventType,
      winnerDisplayNames: ['Preview'],
      pointsAwarded: eventType === 'ROUND_TIE' ? 0 : 3,
      cardsWon: eventType === 'ROUND_WIN' ? 2 : 0,
      categoryLabel: 'Runs',
      bestValueDisplay: '4,188',
      isTableWideEvent: true,
      force: true,
    });
  }

  dispose(): void {
    this.stopAudio();
    this.preloadedAudio.clear();
    if (this.dismissTimer) {
      clearTimeout(this.dismissTimer);
      this.dismissTimer = null;
    }
    this.listeners.clear();
  }

  /** Clears deduplication memory between unrelated test cases. */
  resetHistory(): void {
    this.processedEventIds.clear();
    this.lastVariantIndex.clear();
    this.preloadedAudio.clear();
    this.commentaryPicker.reset();
    this.state.lastPlayedEventId = null;
    this.state.lastPlayedEventType = null;
    this.state.lastAudioError = null;
    this.stopAudio();
    this.dismissCelebration();
  }
}

export const celebrationService = new CelebrationService();
