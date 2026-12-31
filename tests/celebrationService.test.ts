import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AUDIO_ASSET_PATHS,
  AUDIO_ASSET_VARIANTS,
  CARD_FLIP_AUDIO_PATH,
  CelebrationService,
  type AudioAdapter,
  type AudioHandle,
  type StorageLike,
} from '../src/services/celebrationService.ts';
import { CommentaryPicker } from '../src/services/commentaryLibrary.ts';

class MockAudio implements AudioHandle {
  src: string;
  volume = 1;
  muted = false;
  currentTime = 0;
  playCount = 0;
  pauseCount = 0;
  shouldRejectPlay = false;

  constructor(src: string, shouldRejectPlay = false) {
    this.src = src;
    this.shouldRejectPlay = shouldRejectPlay;
  }

  play(): Promise<void> | void {
    this.playCount += 1;
    if (this.shouldRejectPlay) {
      return Promise.reject(new Error('Autoplay blocked'));
    }
  }

  pause(): void {
    this.pauseCount += 1;
  }
}

class MemoryStorage implements StorageLike {
  private readonly store = new Map<string, string>();
  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
}

function createHarness(options?: { failCreate?: boolean; rejectPlay?: boolean }) {
  const created: MockAudio[] = [];
  const storage = new MemoryStorage();
  const audioAdapter: AudioAdapter = {
    createAudio(src: string): AudioHandle {
      if (options?.failCreate) {
        throw new Error('Asset failed to load');
      }
      const handle = new MockAudio(src, Boolean(options?.rejectPlay));
      created.push(handle);
      return handle;
    },
  };
  const service = new CelebrationService({ audioAdapter, storage });
  return { service, created, storage };
}

test('celebrationService plays local bundled audio for all event types without overlapping', () => {
  const { service, created } = createHarness();

  assert.equal(
    service.trigger({
      eventId: 'evt-point',
      eventType: 'POINT_EARNED',
      winnerDisplayNames: ['Aarav'],
      pointsAwarded: 3,
    }),
    true,
  );
  assert.equal(created.length, 1);
  assert.equal(created[0].src, AUDIO_ASSET_PATHS.POINT_EARNED);
  assert.equal(created[0].src.startsWith('/audio/'), true);
  assert.equal(service.getState().activeCelebration?.showConfetti, false);

  assert.equal(
    service.trigger({
      eventId: 'evt-round',
      eventType: 'ROUND_WIN',
      winnerDisplayNames: ['Aarav'],
      pointsAwarded: 3,
      cardsWon: 2,
    }),
    true,
  );
  assert.equal(created.length, 2);
  assert.equal(created[0].pauseCount, 1, 'Previous sound must pause before next plays');
  assert.equal(created[1].src, AUDIO_ASSET_PATHS.ROUND_WIN);
  assert.equal(service.getState().activeCelebration?.showConfetti, false);

  assert.equal(
    service.trigger({
      eventId: 'evt-tie',
      eventType: 'ROUND_TIE',
      winnerDisplayNames: ['Aarav', 'Maya'],
      pointsAwarded: 1,
    }),
    true,
  );
  assert.equal(created[1].pauseCount, 1);
  assert.equal(created[2].src, AUDIO_ASSET_PATHS.ROUND_TIE);
  assert.equal(service.getState().activeCelebration?.showConfetti, false);

  assert.equal(
    service.trigger({
      eventId: 'evt-sd',
      eventType: 'SUDDEN_DEATH_WIN',
      winnerDisplayNames: ['Maya'],
      pointsAwarded: 0,
    }),
    true,
  );
  assert.equal(created[2].pauseCount, 1);
  assert.equal(created[3].src, AUDIO_ASSET_PATHS.SUDDEN_DEATH_WIN);
  assert.equal(service.getState().activeCelebration?.showConfetti, true, 'Confetti triggers for sudden-death win');

  assert.equal(
    service.trigger({
      eventId: 'evt-match',
      eventType: 'MATCH_WIN',
      winnerDisplayNames: ['Maya'],
      pointsAwarded: 3,
    }),
    true,
  );
  assert.equal(created[3].pauseCount, 1);
  assert.equal(created[4].src, AUDIO_ASSET_PATHS.MATCH_WIN);
  assert.equal(service.getState().activeCelebration?.showConfetti, true, 'Confetti triggers for match win');

  service.dispose();
});

test('celebrationService suppresses sound on zero points and deduplicates repeated eventIds', () => {
  const { service, created } = createHarness();

  // Zero-point personal event must not play audio
  service.trigger({
    eventId: 'evt-zero-1',
    eventType: 'ROUND_WIN',
    winnerDisplayNames: ['Maya'],
    pointsAwarded: 3,
    viewerPointsEarned: 0,
    isTableWideEvent: false,
  });
  assert.equal(created.length, 0);

  // Zero-point POINT_EARNED with zero cards won must not play audio
  service.trigger({
    eventId: 'evt-zero-2',
    eventType: 'POINT_EARNED',
    winnerDisplayNames: ['Aarav'],
    pointsAwarded: 0,
    cardsWon: 0,
    isTableWideEvent: true,
  });
  assert.equal(created.length, 0);

  // Duplicate eventId (e.g. HTTP response + SSE echo) plays exactly once
  const first = service.trigger({
    eventId: 'match-1-r2-ROUND_WIN',
    eventType: 'ROUND_WIN',
    winnerDisplayNames: ['Aarav'],
    pointsAwarded: 3,
    cardsWon: 2,
    isTableWideEvent: true,
  });
  const second = service.trigger({
    eventId: 'match-1-r2-ROUND_WIN',
    eventType: 'ROUND_WIN',
    winnerDisplayNames: ['Aarav'],
    pointsAwarded: 3,
    cardsWon: 2,
    isTableWideEvent: true,
  });
  assert.equal(first, true);
  assert.equal(second, false);
  assert.equal(created.length, 1);

  service.dispose();
});

test('celebrationService respects sound disabled, volume changes, persistence, and reduceMotion', () => {
  const { service, created, storage } = createHarness();

  service.setVolume(0.35);
  service.trigger({
    eventId: 'evt-vol',
    eventType: 'ROUND_WIN',
    winnerDisplayNames: ['Aarav'],
    pointsAwarded: 3,
    isTableWideEvent: true,
  });
  assert.equal(created.length, 1);
  assert.equal(created[0].volume, 0.35);

  service.setSoundEnabled(false);
  assert.equal(created[0].pauseCount, 1, 'Disabling sound stops active playback');

  service.trigger({
    eventId: 'evt-muted',
    eventType: 'MATCH_WIN',
    winnerDisplayNames: ['Aarav'],
    pointsAwarded: 3,
    isTableWideEvent: true,
  });
  assert.equal(created.length, 1, 'No audio created when sound is disabled');

  service.setReduceMotion(true);
  service.trigger({
    eventId: 'evt-rm',
    eventType: 'MATCH_WIN',
    winnerDisplayNames: ['Aarav'],
    pointsAwarded: 3,
    isTableWideEvent: true,
  });
  assert.equal(service.getState().activeCelebration?.showConfetti, false);

  // Verify persistence in a fresh service instance
  const restored = new CelebrationService({ storage });
  assert.equal(restored.getState().preferences.soundEnabled, false);
  assert.equal(restored.getState().preferences.volume, 0.35);
  assert.equal(restored.getState().preferences.reduceMotion, true);

  service.dispose();
  restored.dispose();
});

test('celebrationService gracefully handles audio load and play failures', async () => {
  const failedCreate = createHarness({ failCreate: true });
  const ok1 = failedCreate.service.trigger({
    eventId: 'evt-fail-create',
    eventType: 'ROUND_WIN',
    winnerDisplayNames: ['Aarav'],
    pointsAwarded: 3,
    isTableWideEvent: true,
  });
  assert.equal(ok1, true);
  assert.ok(failedCreate.service.getState().lastAudioError);
  assert.ok(failedCreate.service.getState().activeCelebration);
  failedCreate.service.dispose();

  const failedPlay = createHarness({ rejectPlay: true });
  const ok2 = failedPlay.service.trigger({
    eventId: 'evt-fail-play',
    eventType: 'MATCH_WIN',
    winnerDisplayNames: ['Maya'],
    pointsAwarded: 3,
    isTableWideEvent: true,
  });
  assert.equal(ok2, true);
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.match(failedPlay.service.getState().lastAudioError ?? '', /Autoplay blocked/);
  assert.ok(failedPlay.service.getState().activeCelebration);
  failedPlay.service.dispose();
});

test('commentaryPicker avoids repeating the same line consecutively', () => {
  const picker = new CommentaryPicker();
  let previous = '';
  for (let i = 0; i < 20; i += 1) {
    const line = picker.pickLine('ROUND_WIN');
    assert.ok(line.length > 0);
    if (previous) {
      assert.notEqual(line, previous, 'Must not repeat the same commentary line back-to-back');
    }
    previous = line;
  }
});

test('celebrationService rotates ROUND_WIN audio variants without repeating back-to-back and plays card flip', () => {
  const { service, created } = createHarness();

  const seen: string[] = [];
  for (let i = 0; i < AUDIO_ASSET_VARIANTS.ROUND_WIN.length + 1; i += 1) {
    service.trigger({
      eventId: `evt-rot-${i}`,
      eventType: 'ROUND_WIN',
      winnerDisplayNames: ['Aarav'],
      pointsAwarded: 3,
      cardsWon: 2,
      isTableWideEvent: true,
    });
    const last = created[created.length - 1];
    seen.push(last.src);
    if (i > 0) {
      assert.notEqual(seen[i], seen[i - 1], 'Consecutive ROUND_WIN sounds must differ');
    }
  }
  assert.equal(new Set(seen).size, AUDIO_ASSET_VARIANTS.ROUND_WIN.length);

  // Stop audio explicitly (as continueAfterReveal does)
  const activeBeforeStop = created[created.length - 1];
  service.stopAudio();
  assert.equal(activeBeforeStop.pauseCount, 1);

  // Card flip cue plays local bundled MP3
  assert.equal(service.playCardFlip(), true);
  assert.equal(created[created.length - 1].src, CARD_FLIP_AUDIO_PATH);

  // Disabled sound suppresses card flip
  service.setSoundEnabled(false);
  assert.equal(service.playCardFlip(), false);

  service.dispose();
});

