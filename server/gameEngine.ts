import crypto from 'node:crypto';
import type {
  AvailableCategory,
  ComparisonDirectionId,
  FinalResult,
  MatchPhaseId,
  MatchSnapshot,
  MatchStatusId,
  NextActionHintId,
  ParticipantHandView,
  ParticipantStanding,
  PlayerPoolId,
  PlayerRecord,
  RevealedCardResult,
  RoundResult,
  StatCategoryId,
  TurnState,
  WinningCategoryHighlight,
} from './types.ts';
import { getAllPlayers, getPlayersByPool, getPoolInfo, isValidPoolId } from './dataset.ts';

export class GameEngineError extends Error {
  readonly status: number;
  readonly errorCode: string;
  readonly fieldErrors?: Record<string, string>;

  constructor(options: {
    message: string;
    status: number;
    errorCode: string;
    fieldErrors?: Record<string, string>;
  }) {
    super(options.message);
    this.name = 'GameEngineError';
    this.status = options.status;
    this.errorCode = options.errorCode;
    this.fieldErrors = options.fieldErrors;
  }
}

interface CategoryDefinition {
  category: StatCategoryId;
  label: string;
  comparisonDirection: ComparisonDirectionId;
  isDecimal: boolean;
}

const CATEGORY_DEFINITIONS: readonly CategoryDefinition[] = [
  { category: 'RUNS', label: 'Runs', comparisonDirection: 'HIGHER_BETTER', isDecimal: false },
  { category: 'BATTING_AVERAGE', label: 'Batting Average', comparisonDirection: 'HIGHER_BETTER', isDecimal: true },
  { category: 'BATTING_STRIKE_RATE', label: 'Batting Strike Rate', comparisonDirection: 'HIGHER_BETTER', isDecimal: true },
  { category: 'HIGHEST_SCORE', label: 'Highest Score', comparisonDirection: 'HIGHER_BETTER', isDecimal: false },
  { category: 'HUNDREDS', label: 'Hundreds', comparisonDirection: 'HIGHER_BETTER', isDecimal: false },
  { category: 'FIFTIES', label: 'Fifties', comparisonDirection: 'HIGHER_BETTER', isDecimal: false },
  { category: 'FOURS', label: 'Fours', comparisonDirection: 'HIGHER_BETTER', isDecimal: false },
  { category: 'SIXES', label: 'Sixes', comparisonDirection: 'HIGHER_BETTER', isDecimal: false },
  { category: 'WICKETS', label: 'Wickets', comparisonDirection: 'HIGHER_BETTER', isDecimal: false },
  { category: 'BOWLING_AVERAGE', label: 'Bowling Average', comparisonDirection: 'LOWER_BETTER', isDecimal: true },
  { category: 'BOWLING_ECONOMY', label: 'Bowling Economy', comparisonDirection: 'LOWER_BETTER', isDecimal: true },
  { category: 'BOWLING_STRIKE_RATE', label: 'Bowling Strike Rate', comparisonDirection: 'LOWER_BETTER', isDecimal: true },
  { category: 'CATCHES', label: 'Catches', comparisonDirection: 'HIGHER_BETTER', isDecimal: false },
  { category: 'STUMPINGS', label: 'Stumpings', comparisonDirection: 'HIGHER_BETTER', isDecimal: false },
];

const CATEGORY_MAP = new Map<StatCategoryId, CategoryDefinition>(
  CATEGORY_DEFINITIONS.map((def) => [def.category, def]),
);

const MIN_PLAYERS = 2;
const MAX_PLAYERS = 4;
const MAX_NAME_LENGTH = 24;
const CARDS_PER_PLAYER = 10;
const MAX_REGULATION_ROUNDS = 8;
const MAX_SUDDEN_DEATH_ROUNDS = 2;
const MAX_STORED_MATCHES = 500;
const MATCH_TTL_MS = 6 * 60 * 60 * 1000;

interface InternalParticipant {
  participantId: string;
  seatIndex: number;
  displayName: string;
  score: number;
  hand: PlayerRecord[];
  inSuddenDeath: boolean;
  isEliminated: boolean;
}

interface InternalMatch {
  matchId: string;
  phase: MatchPhaseId;
  status: MatchStatusId;
  poolId: PlayerPoolId;
  poolLabel: string;
  cardsPerPlayer: number;
  regulationRound: number;
  maxRegulationRounds: number;
  suddenDeathRound: number;
  maxSuddenDeathRounds: number;
  currentRoundNumber: number;
  chooserParticipantId: string;
  participants: InternalParticipant[];
  activeParticipantIds: string[];
  lastRoundResult: RoundResult | null;
  roundHistory: RoundResult[];
  finalResult: FinalResult | null;
  createdAt: string;
  updatedAt: string;
  lastTouchedMs: number;
}

/** Cryptographically secure Fisher-Yates shuffle using node:crypto.randomInt. */
export function secureShuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    const temp = copy[i];
    copy[i] = copy[j];
    copy[j] = temp;
  }
  return copy;
}

function getStatValue(player: PlayerRecord, category: StatCategoryId): number | null {
  switch (category) {
    case 'RUNS':
      return player.stats.runs;
    case 'BATTING_AVERAGE':
      return player.stats.battingAverage;
    case 'BATTING_STRIKE_RATE':
      return player.stats.battingStrikeRate;
    case 'HIGHEST_SCORE':
      return player.stats.highestScore;
    case 'HUNDREDS':
      return player.stats.hundreds;
    case 'FIFTIES':
      return player.stats.fifties;
    case 'FOURS':
      return player.stats.fours;
    case 'SIXES':
      return player.stats.sixes;
    case 'WICKETS':
      return player.stats.wickets;
    case 'BOWLING_AVERAGE':
      return player.stats.bowlingAverage;
    case 'BOWLING_ECONOMY':
      return player.stats.bowlingEconomy;
    case 'BOWLING_STRIKE_RATE':
      return player.stats.bowlingStrikeRate;
    case 'CATCHES':
      return player.stats.catches;
    case 'STUMPINGS':
      return player.stats.stumpings;
  }
}

function formatCategoryValue(category: StatCategoryId, value: number, card: PlayerRecord): string {
  if (category === 'HIGHEST_SCORE' && card.stats.highestScoreDisplay) {
    return card.stats.highestScoreDisplay;
  }
  const def = CATEGORY_MAP.get(category);
  if (!def) return String(value);
  return def.isDecimal ? value.toFixed(2) : Math.round(value).toLocaleString('en-US');
}

function sanitizeDisplayName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  // Strip ASCII control characters and collapse whitespace
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim();
  return cleaned;
}

function validateAndCleanNames(rawNames: unknown): string[] {
  if (!Array.isArray(rawNames)) {
    throw new GameEngineError({
      message: 'participantNames must be an array of 2 to 4 player names.',
      status: 400,
      errorCode: 'VALIDATION_ERROR',
      fieldErrors: { participantNames: 'Provide an array of 2 to 4 names.' },
    });
  }

  if (rawNames.length < MIN_PLAYERS || rawNames.length > MAX_PLAYERS) {
    throw new GameEngineError({
      message: `Select between ${MIN_PLAYERS} and ${MAX_PLAYERS} players to start a match.`,
      status: 400,
      errorCode: 'VALIDATION_ERROR',
      fieldErrors: { participantNames: `Count must be between ${MIN_PLAYERS} and ${MAX_PLAYERS}.` },
    });
  }

  const cleaned: string[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < rawNames.length; i += 1) {
    const name = sanitizeDisplayName(rawNames[i]);
    if (!name) {
      throw new GameEngineError({
        message: `Player ${i + 1} name cannot be blank.`,
        status: 400,
        errorCode: 'VALIDATION_ERROR',
        fieldErrors: { participantNames: `Player ${i + 1} name is required.` },
      });
    }
    if (name.length > MAX_NAME_LENGTH) {
      throw new GameEngineError({
        message: `Player names must be ${MAX_NAME_LENGTH} characters or fewer.`,
        status: 400,
        errorCode: 'VALIDATION_ERROR',
        fieldErrors: { participantNames: `'${name}' exceeds ${MAX_NAME_LENGTH} characters.` },
      });
    }
    const normalized = name.toLowerCase();
    if (seen.has(normalized)) {
      throw new GameEngineError({
        message: 'Participant names must be unique.',
        status: 400,
        errorCode: 'VALIDATION_ERROR',
        fieldErrors: { participantNames: `Duplicate name '${name}' is not allowed.` },
      });
    }
    seen.add(normalized);
    cleaned.push(name);
  }

  return cleaned;
}

function toStandings(match: InternalMatch): ParticipantStanding[] {
  return match.participants.map((p) => ({
    participantId: p.participantId,
    seatIndex: p.seatIndex,
    displayName: p.displayName,
    score: p.score,
    remainingCards: p.hand.length,
    inSuddenDeath: p.inSuddenDeath,
    isEliminated: p.isEliminated,
  }));
}

function toSnapshot(match: InternalMatch): MatchSnapshot {
  const chooser = match.participants.find((p) => p.participantId === match.chooserParticipantId);
  if (!chooser) {
    throw new Error('Match chooser integrity error.');
  }

  return {
    matchId: match.matchId,
    phase: match.phase,
    status: match.status,
    poolId: match.poolId,
    poolLabel: match.poolLabel,
    cardsPerPlayer: match.cardsPerPlayer,
    regulationRound: match.regulationRound,
    maxRegulationRounds: match.maxRegulationRounds,
    suddenDeathRound: match.suddenDeathRound,
    maxSuddenDeathRounds: match.maxSuddenDeathRounds,
    currentRoundNumber: match.currentRoundNumber,
    chooserParticipantId: chooser.participantId,
    chooserDisplayName: chooser.displayName,
    standings: toStandings(match),
    activeParticipantIds: [...match.activeParticipantIds],
    lastRoundResult: match.lastRoundResult,
    roundHistory: [...match.roundHistory],
    createdAt: match.createdAt,
    updatedAt: match.updatedAt,
  };
}

function getNextClockwiseParticipantId(
  match: InternalMatch,
  currentId: string,
  eligibleIds: string[],
): string {
  const ordered = match.participants
    .filter((p) => eligibleIds.includes(p.participantId))
    .map((p) => p.participantId);
  const idx = ordered.indexOf(currentId);
  if (idx === -1) return ordered[0];
  return ordered[(idx + 1) % ordered.length];
}

function buildFinalResult(
  match: InternalMatch,
  winnerIds: string[],
  isJointChampions: boolean,
  decidedInSuddenDeath: boolean,
): FinalResult {
  const completedAt = new Date().toISOString();
  const winners = match.participants
    .filter((p) => winnerIds.includes(p.participantId))
    .map((p) => {
      let roundWins = 0;
      let roundTies = 0;
      for (const r of match.roundHistory) {
        if (r.winnerParticipantIds.includes(p.participantId)) {
          if (r.outcome === 'UNIQUE_WINNER') {
            roundWins += 1;
          } else {
            roundTies += 1;
          }
        }
      }
      return {
        participantId: p.participantId,
        displayName: p.displayName,
        finalScore: p.score,
        roundWins,
        roundTies,
      };
    });

  const winningCategories: WinningCategoryHighlight[] = match.roundHistory.map((r) => ({
    roundNumber: r.roundNumber,
    phase: r.phase,
    category: r.selectedCategory,
    categoryLabel: r.categoryLabel,
    winnerDisplayNames: r.revealedCards.filter((c) => c.isBestValue).map((c) => c.displayName),
    bestValueDisplay: r.bestValueDisplay,
  }));

  const finalStandings = toStandings(match).sort((a, b) => {
    const aWin = winnerIds.includes(a.participantId) ? 1 : 0;
    const bWin = winnerIds.includes(b.participantId) ? 1 : 0;
    if (aWin !== bWin) return bWin - aWin;
    if (a.score !== b.score) return b.score - a.score;
    return a.seatIndex - b.seatIndex;
  });

  return {
    matchId: match.matchId,
    isJointChampions,
    decidedInSuddenDeath,
    totalRegulationRoundsPlayed: match.roundHistory.filter((r) => r.phase === 'REGULATION').length,
    totalSuddenDeathRoundsPlayed: match.roundHistory.filter((r) => r.phase === 'SUDDEN_DEATH').length,
    winnerParticipantIds: winnerIds,
    winners,
    finalStandings,
    winningCategories,
    roundHistory: [...match.roundHistory],
    completedAt,
  };
}

export class CricketMatchEngine {
  private readonly matches = new Map<string, InternalMatch>();
  private readonly playerPoolProvider: () => readonly PlayerRecord[];

  constructor(playerPoolProvider: () => readonly PlayerRecord[] = getAllPlayers) {
    this.playerPoolProvider = playerPoolProvider;
  }

  private pruneExpiredMatches(): void {
    const now = Date.now();
    for (const [id, match] of this.matches.entries()) {
      if (now - match.lastTouchedMs > MATCH_TTL_MS) {
        this.matches.delete(id);
      }
    }
    if (this.matches.size >= MAX_STORED_MATCHES) {
      const oldest = Array.from(this.matches.values()).sort(
        (a, b) => a.lastTouchedMs - b.lastTouchedMs,
      );
      const removeCount = Math.max(1, this.matches.size - MAX_STORED_MATCHES + 1);
      for (let i = 0; i < removeCount; i += 1) {
        this.matches.delete(oldest[i].matchId);
      }
    }
  }

  private requireMatch(matchId: string): InternalMatch {
    if (typeof matchId !== 'string' || matchId.length === 0 || matchId.length > 100) {
      throw new GameEngineError({
        message: 'Invalid match identifier.',
        status: 400,
        errorCode: 'VALIDATION_ERROR',
      });
    }
    const match = this.matches.get(matchId);
    if (!match) {
      throw new GameEngineError({
        message: 'Match not found. Start a new match to continue playing.',
        status: 404,
        errorCode: 'NOT_FOUND',
      });
    }
    match.lastTouchedMs = Date.now();
    return match;
  }

  createMatch(
    rawParticipantNames: unknown,
    options?: { poolId?: unknown },
  ): MatchSnapshot {
    const cleanedNames = validateAndCleanNames(rawParticipantNames);
    const requestedPool =
      typeof options?.poolId === 'string' ? options.poolId.trim().toUpperCase() : 'ALL';
    const poolId: PlayerPoolId = isValidPoolId(requestedPool) ? requestedPool : 'ALL';
    const poolInfo = getPoolInfo(poolId);

    const hasCustomProvider = this.playerPoolProvider !== getAllPlayers;
    const pool = hasCustomProvider ? this.playerPoolProvider() : getPlayersByPool(poolId);

    const cardsPerPlayer = hasCustomProvider ? CARDS_PER_PLAYER : poolInfo.cardsPerPlayer;
    const maxRegulationRounds = hasCustomProvider
      ? MAX_REGULATION_ROUNDS
      : poolInfo.regulationRounds;
    const maxSuddenDeathRounds = hasCustomProvider
      ? MAX_SUDDEN_DEATH_ROUNDS
      : poolInfo.suddenDeathRounds;

    if (!hasCustomProvider && cleanedNames.length > poolInfo.maxPlayers) {
      throw new GameEngineError({
        message: `${poolInfo.label} supports up to ${poolInfo.maxPlayers} players with unique cards.`,
        status: 400,
        errorCode: 'VALIDATION_ERROR',
        fieldErrors: {
          participantNames: `Select up to ${poolInfo.maxPlayers} players for ${poolInfo.label}.`,
        },
      });
    }

    const requiredCards = cleanedNames.length * cardsPerPlayer;
    if (pool.length < requiredCards) {
      throw new GameEngineError({
        message: `Insufficient unique players in ${poolInfo.label} to deal this match.`,
        status: 400,
        errorCode: 'VALIDATION_ERROR',
      });
    }

    this.pruneExpiredMatches();

    const deck = secureShuffle(pool);
    const participants: InternalParticipant[] = cleanedNames.map((displayName, index) => ({
      participantId: `p-${index + 1}`,
      seatIndex: index,
      displayName,
      score: 0,
      hand: deck.slice(index * cardsPerPlayer, (index + 1) * cardsPerPlayer),
      inSuddenDeath: false,
      isEliminated: false,
    }));

    const initialChooserIndex = crypto.randomInt(0, participants.length);
    const initialChooser = participants[initialChooserIndex];
    const now = new Date().toISOString();
    const matchId = crypto.randomUUID();

    const match: InternalMatch = {
      matchId,
      phase: 'REGULATION',
      status: 'AWAITING_CATEGORY',
      poolId,
      poolLabel: poolInfo.label,
      cardsPerPlayer,
      regulationRound: 1,
      maxRegulationRounds,
      suddenDeathRound: 0,
      maxSuddenDeathRounds,
      currentRoundNumber: 1,
      chooserParticipantId: initialChooser.participantId,
      participants,
      activeParticipantIds: participants.map((p) => p.participantId),
      lastRoundResult: null,
      roundHistory: [],
      finalResult: null,
      createdAt: now,
      updatedAt: now,
      lastTouchedMs: Date.now(),
    };

    this.matches.set(matchId, match);
    return toSnapshot(match);
  }

  getMatch(matchId: string): MatchSnapshot {
    return toSnapshot(this.requireMatch(matchId));
  }

  /**
   * Returns a single participant's dealt 10-card hand strictly before Round 1 begins,
   * matching how players pick up and inspect their dealt pile in offline play before
   * placing it face-down to play Round 1 with their top card.
   */
  getDealtHand(matchId: string, participantId: string): ParticipantHandView {
    const match = this.requireMatch(matchId);
    if (
      match.phase !== 'REGULATION' ||
      match.currentRoundNumber !== 1 ||
      match.status !== 'AWAITING_CATEGORY'
    ) {
      throw new GameEngineError({
        message: 'Dealt hands can only be inspected before Round 1 begins.',
        status: 409,
        errorCode: 'INVALID_STATE',
      });
    }

    const participant = match.participants.find((p) => p.participantId === participantId);
    if (!participant) {
      throw new GameEngineError({
        message: 'Participant not found in this match.',
        status: 404,
        errorCode: 'NOT_FOUND',
      });
    }

    return {
      matchId: match.matchId,
      participantId: participant.participantId,
      displayName: participant.displayName,
      totalCards: participant.hand.length,
      cards: [...participant.hand],
    };
  }

  getTurn(matchId: string): TurnState {
    const match = this.requireMatch(matchId);
    if (match.status !== 'AWAITING_CATEGORY') {
      throw new GameEngineError({
        message: 'Cannot fetch active turn when the match is not awaiting a category choice.',
        status: 409,
        errorCode: 'INVALID_STATE',
      });
    }

    const activeParticipants = match.participants.filter((p) =>
      match.activeParticipantIds.includes(p.participantId),
    );
    const chooser = activeParticipants.find((p) => p.participantId === match.chooserParticipantId);
    if (!chooser || !chooser.hand[0]) {
      throw new GameEngineError({
        message: 'No card available for the current chooser.',
        status: 409,
        errorCode: 'INVALID_STATE',
      });
    }

    const availableCategories: AvailableCategory[] = CATEGORY_DEFINITIONS.map((def) => {
      const allHaveValue = activeParticipants.every(
        (p) => p.hand[0] && getStatValue(p.hand[0], def.category) !== null,
      );
      return {
        category: def.category,
        label: def.label,
        comparisonDirection: def.comparisonDirection,
        enabled: allHaveValue,
        disabledReason: allHaveValue
          ? null
          : 'Not all active cards have a recorded value for this category.',
      };
    });

    // Strict privacy: never expose opponent card identities or statistics before reveal.
    const opponents = activeParticipants
      .filter((p) => p.participantId !== chooser.participantId)
      .map((p) => ({
        participantId: p.participantId,
        displayName: p.displayName,
        remainingCards: p.hand.length,
        inSuddenDeath: p.inSuddenDeath,
      }));

    return {
      matchId: match.matchId,
      phase: match.phase,
      regulationRound: match.regulationRound,
      maxRegulationRounds: match.maxRegulationRounds,
      suddenDeathRound: match.suddenDeathRound,
      maxSuddenDeathRounds: match.maxSuddenDeathRounds,
      currentRoundNumber: match.currentRoundNumber,
      chooserParticipantId: chooser.participantId,
      chooserDisplayName: chooser.displayName,
      chooserPrivateCard: chooser.hand[0],
      opponents,
      availableCategories,
      standings: toStandings(match),
    };
  }

  playRound(matchId: string, rawCategory: unknown): RoundResult {
    const match = this.requireMatch(matchId);
    if (match.status !== 'AWAITING_CATEGORY') {
      throw new GameEngineError({
        message: 'Match is not waiting for a category selection.',
        status: 409,
        errorCode: 'INVALID_STATE',
      });
    }

    if (typeof rawCategory !== 'string' || !CATEGORY_MAP.has(rawCategory as StatCategoryId)) {
      throw new GameEngineError({
        message: 'Invalid statistic category selected.',
        status: 400,
        errorCode: 'VALIDATION_ERROR',
        fieldErrors: { category: 'Select a valid statistic category.' },
      });
    }

    const category = rawCategory as StatCategoryId;
    const def = CATEGORY_MAP.get(category)!;

    const activeParticipants = match.participants.filter((p) =>
      match.activeParticipantIds.includes(p.participantId),
    );
    const chooser = activeParticipants.find((p) => p.participantId === match.chooserParticipantId)!;

    const entries = activeParticipants.map((participant) => ({
      participant,
      card: participant.hand[0],
      value: participant.hand[0] ? getStatValue(participant.hand[0], category) : null,
    }));

    if (entries.some((entry) => entry.value === null || !entry.card)) {
      throw new GameEngineError({
        message: 'Selected category is unavailable because one or more active cards lack this statistic.',
        status: 409,
        errorCode: 'CATEGORY_UNAVAILABLE',
      });
    }

    const numericValues = entries.map((entry) => entry.value as number);
    const bestValue =
      def.comparisonDirection === 'LOWER_BETTER'
        ? Math.min(...numericValues)
        : Math.max(...numericValues);

    const winnerIds = entries
      .filter((entry) => entry.value === bestValue)
      .map((entry) => entry.participant.participantId);

    const isUniqueWinner = winnerIds.length === 1;
    const isRegulation = match.phase === 'REGULATION';

    const revealedCards: RevealedCardResult[] = entries.map((entry) => {
      const isBest = winnerIds.includes(entry.participant.participantId);
      const points = isRegulation
        ? isBest
          ? isUniqueWinner
            ? 3
            : 1
          : 0
        : 0;

      entry.participant.score += points;
      entry.participant.hand.shift();

      return {
        participantId: entry.participant.participantId,
        displayName: entry.participant.displayName,
        card: entry.card,
        categoryValue: entry.value as number,
        categoryValueDisplay: formatCategoryValue(category, entry.value as number, entry.card),
        isBestValue: isBest,
        pointsAwarded: points,
      };
    });

    const bestEntry = revealedCards.find((c) => c.isBestValue)!;
    const winnerNames = revealedCards.filter((c) => c.isBestValue).map((c) => c.displayName);

    let nextActionHint: NextActionHintId = 'CONTINUE_TO_NEXT_ROUND';
    let summaryText = '';

    if (isRegulation) {
      if (isUniqueWinner) {
        summaryText = `${winnerNames[0]} wins Round ${match.regulationRound} on ${def.label} (${bestEntry.categoryValueDisplay}) and earns 3 points.`;
      } else {
        summaryText = `Tie in Round ${match.regulationRound} on ${def.label} (${bestEntry.categoryValueDisplay}): ${winnerNames.join(' & ')} earn 1 point each.`;
      }

      if (match.regulationRound >= match.maxRegulationRounds) {
        const topScore = Math.max(...match.participants.map((p) => p.score));
        const tiedLeaders = match.participants.filter((p) => p.score === topScore);
        nextActionHint = tiedLeaders.length > 1 ? 'ENTER_SUDDEN_DEATH' : 'VIEW_FINAL_RESULT';
      } else {
        nextActionHint = 'CONTINUE_TO_NEXT_ROUND';
      }
    } else {
      if (isUniqueWinner) {
        summaryText = `${winnerNames[0]} wins Sudden Death ${match.suddenDeathRound} on ${def.label} (${bestEntry.categoryValueDisplay}) and claims the match.`;
        nextActionHint = 'VIEW_FINAL_RESULT';
      } else if (match.suddenDeathRound < match.maxSuddenDeathRounds) {
        summaryText = `Sudden Death ${match.suddenDeathRound} ends in a tie on ${def.label} (${bestEntry.categoryValueDisplay}). ${winnerNames.join(' & ')} advance to the final sudden-death round.`;
        nextActionHint = 'CONTINUE_SUDDEN_DEATH';
      } else {
        summaryText = `Sudden Death ${match.suddenDeathRound} ends in a tie on ${def.label} (${bestEntry.categoryValueDisplay}). ${winnerNames.join(' & ')} are declared Joint Champions.`;
        nextActionHint = 'VIEW_FINAL_RESULT';
      }
    }

    const roundResult: RoundResult = {
      matchId: match.matchId,
      roundNumber: match.currentRoundNumber,
      phase: match.phase,
      regulationRound: match.regulationRound,
      suddenDeathRound: match.suddenDeathRound,
      chooserParticipantId: chooser.participantId,
      chooserDisplayName: chooser.displayName,
      selectedCategory: category,
      categoryLabel: def.label,
      comparisonDirection: def.comparisonDirection,
      outcome: isUniqueWinner ? 'UNIQUE_WINNER' : 'TIE',
      winnerParticipantIds: winnerIds,
      bestValue,
      bestValueDisplay: bestEntry.categoryValueDisplay,
      revealedCards,
      updatedStandings: toStandings(match),
      nextStatus: 'ROUND_REVEALED',
      nextActionHint,
      summaryText,
    };

    match.status = 'ROUND_REVEALED';
    match.lastRoundResult = roundResult;
    match.roundHistory.push(roundResult);
    match.updatedAt = new Date().toISOString();

    return roundResult;
  }

  continueMatch(matchId: string): MatchSnapshot {
    const match = this.requireMatch(matchId);
    if (match.status !== 'ROUND_REVEALED' || !match.lastRoundResult) {
      throw new GameEngineError({
        message: 'Cannot continue until the current round has been revealed.',
        status: 409,
        errorCode: 'INVALID_STATE',
      });
    }

    const last = match.lastRoundResult;

    if (match.phase === 'REGULATION') {
      if (match.regulationRound < match.maxRegulationRounds) {
        match.regulationRound += 1;
        match.currentRoundNumber += 1;
        match.chooserParticipantId =
          last.outcome === 'UNIQUE_WINNER'
            ? last.winnerParticipantIds[0]
            : getNextClockwiseParticipantId(
                match,
                last.chooserParticipantId,
                match.activeParticipantIds,
              );
        match.status = 'AWAITING_CATEGORY';
      } else {
        const topScore = Math.max(...match.participants.map((p) => p.score));
        const tiedLeaders = match.participants.filter((p) => p.score === topScore);
        if (tiedLeaders.length === 1) {
          match.phase = 'COMPLETED';
          match.status = 'COMPLETED';
          match.finalResult = buildFinalResult(match, [tiedLeaders[0].participantId], false, false);
        } else {
          const tiedIds = tiedLeaders.map((p) => p.participantId);
          match.phase = 'SUDDEN_DEATH';
          match.suddenDeathRound = 1;
          match.currentRoundNumber += 1;
          match.activeParticipantIds = tiedIds;
          match.participants.forEach((p) => {
            p.inSuddenDeath = tiedIds.includes(p.participantId);
            p.isEliminated = !tiedIds.includes(p.participantId);
          });
          match.chooserParticipantId =
            last.outcome === 'UNIQUE_WINNER' && tiedIds.includes(last.winnerParticipantIds[0])
              ? last.winnerParticipantIds[0]
              : getNextClockwiseParticipantId(match, last.chooserParticipantId, tiedIds);
          match.status = 'AWAITING_CATEGORY';
        }
      }
    } else if (match.phase === 'SUDDEN_DEATH') {
      if (last.outcome === 'UNIQUE_WINNER') {
        match.phase = 'COMPLETED';
        match.status = 'COMPLETED';
        match.finalResult = buildFinalResult(match, last.winnerParticipantIds, false, true);
      } else if (match.suddenDeathRound < match.maxSuddenDeathRounds) {
        const tiedIds = last.winnerParticipantIds;
        match.suddenDeathRound += 1;
        match.currentRoundNumber += 1;
        match.activeParticipantIds = tiedIds;
        match.participants.forEach((p) => {
          p.inSuddenDeath = tiedIds.includes(p.participantId);
          if (!tiedIds.includes(p.participantId)) {
            p.isEliminated = true;
          }
        });
        match.chooserParticipantId = getNextClockwiseParticipantId(
          match,
          last.chooserParticipantId,
          tiedIds,
        );
        match.status = 'AWAITING_CATEGORY';
      } else {
        match.phase = 'COMPLETED';
        match.status = 'COMPLETED';
        match.finalResult = buildFinalResult(match, last.winnerParticipantIds, true, true);
      }
    }

    match.updatedAt = new Date().toISOString();
    return toSnapshot(match);
  }

  getResult(matchId: string): FinalResult {
    const match = this.requireMatch(matchId);
    if (match.status !== 'COMPLETED' || !match.finalResult) {
      throw new GameEngineError({
        message: 'Match result is not available until the match is completed.',
        status: 409,
        errorCode: 'INVALID_STATE',
      });
    }
    return match.finalResult;
  }
}

export const gameEngine = new CricketMatchEngine();
