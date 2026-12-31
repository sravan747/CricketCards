import type { CelebrationEventType } from '../types/api.ts';

export interface CommentaryContext {
  winnerName?: string;
  categoryLabel?: string;
  bestValueDisplay?: string;
  cardsWon?: number;
  pointsAwarded?: number;
}

const COMMENTARY_LINES: Record<CelebrationEventType, readonly string[]> = {
  POINT_EARNED: [
    "THAT'S A BRILLIANT PICK!",
    'SMART CALL AT THE RIGHT TIME!',
    'WHAT A PERFORMANCE!',
    'CLEANLY TAKEN — POINTS ON THE BOARD!',
    'CLINICAL SELECTION FROM THE CREASE!',
    'STEADY NERVES, SOLID RETURN!',
  ],
  ROUND_WIN: [
    'THE CROWD IS ON ITS FEET!',
    'WHAT A MOMENT!',
    'THAT STAT CLEARED THE BOUNDARY!',
    'WHAT A PERFORMANCE!',
    'STRAIGHT DOWN THE GROUND FOR THE WIN!',
    'POWER PLAY PAID OFF BIG TIME!',
    'UNSTOPPABLE CALL — CARDS CAPTURED!',
    'THAT SWINGS THE MOMENTUM!',
    "THEY'VE STOLEN THE TURN!",
    'PURE CLASS UNDER PRESSURE!',
  ],
  ROUND_TIE: [
    'THE GAME IS NOT OVER YET!',
    'DEADLOCKED AT THE CREASE!',
    'HOLD YOUR BREATH — NECK AND NECK!',
    'TOO CLOSE TO CALL!',
    'STALEMATE! THE POT GROWS LARGER!',
    'BOTH PLAYERS MATCH STRIDE FOR STRIDE!',
    'TENSION BUILDS — EVERYTHING TO PLAY FOR!',
  ],
  SUDDEN_DEATH_WIN: [
    "THAT'S A MASSIVE WIN!",
    'ICE IN THE VEINS — SUDDEN DEATH SEALED!',
    'UNBELIEVABLE FINISH UNDER THE LIGHTS!',
    'NERVERACKING, BREATHTAKING, DECISIVE!',
    'THE DECIDER GOES TO THE CHAMPION!',
    'WHAT A THRILLER OF A FINISH!',
  ],
  MATCH_WIN: [
    'CHAMPIONS!',
    "THAT'S A MASSIVE WIN!",
    'THE STADIUM ERUPTS — TROPHY CLAIMED!',
    'A DOMINANT PERFORMANCE FROM FIRST BALL TO LAST!',
    'HISTORY MADE — CROWNED CHAMPION!',
    'LIFT THE TROPHY — WHAT A CAMPAIGN!',
  ],
};

export class CommentaryPicker {
  private readonly lastIndices = new Map<CelebrationEventType, number>();
  private readonly rng: () => number;

  constructor(rng: () => number = Math.random) {
    this.rng = rng;
  }

  pickLine(eventType: CelebrationEventType): string {
    const pool = COMMENTARY_LINES[eventType];
    if (!pool || pool.length === 0) return 'WHAT A MOMENT!';
    if (pool.length === 1) return pool[0];

    const lastIdx = this.lastIndices.get(eventType);
    let nextIdx = Math.floor(this.rng() * pool.length);
    if (nextIdx === lastIdx) {
      nextIdx = (nextIdx + 1) % pool.length;
    }
    this.lastIndices.set(eventType, nextIdx);
    return pool[nextIdx];
  }

  buildDetail(eventType: CelebrationEventType, ctx: CommentaryContext = {}): string {
    const parts: string[] = [];
    if (eventType === 'ROUND_TIE') {
      if (ctx.categoryLabel) parts.push(`Matched on ${ctx.categoryLabel}`);
      if (ctx.bestValueDisplay) parts.push(ctx.bestValueDisplay);
      return parts.join(' · ') || 'Cards roll into the next battle';
    }

    if (ctx.winnerName) {
      parts.push(ctx.winnerName);
    }
    if (ctx.categoryLabel && ctx.bestValueDisplay) {
      parts.push(`${ctx.categoryLabel} (${ctx.bestValueDisplay})`);
    } else if (ctx.categoryLabel) {
      parts.push(ctx.categoryLabel);
    }

    if (ctx.cardsWon && ctx.cardsWon > 0) {
      parts.push(`+${ctx.cardsWon} cards to deck bottom`);
    } else if (ctx.pointsAwarded && ctx.pointsAwarded > 0) {
      parts.push(`+${ctx.pointsAwarded} ${ctx.pointsAwarded === 1 ? 'pt' : 'pts'}`);
    }

    return parts.join(' · ');
  }

  reset(): void {
    this.lastIndices.clear();
  }
}

export function getAllCommentaryLines(eventType: CelebrationEventType): readonly string[] {
  return COMMENTARY_LINES[eventType];
}
