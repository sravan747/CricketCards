export type StatCategoryId =
  | 'RUNS'
  | 'BATTING_AVERAGE'
  | 'BATTING_STRIKE_RATE'
  | 'HIGHEST_SCORE'
  | 'HUNDREDS'
  | 'FIFTIES'
  | 'FOURS'
  | 'SIXES'
  | 'WICKETS'
  | 'BOWLING_AVERAGE'
  | 'BOWLING_ECONOMY'
  | 'BOWLING_STRIKE_RATE'
  | 'CATCHES'
  | 'STUMPINGS';

export type ComparisonDirectionId = 'HIGHER_BETTER' | 'LOWER_BETTER';
export type PlayingRoleId = 'BATTER' | 'BOWLER' | 'ALL_ROUNDER' | 'WICKETKEEPER_BATTER';
export type MatchPhaseId = 'REGULATION' | 'SUDDEN_DEATH' | 'COMPLETED';
export type MatchStatusId = 'AWAITING_CATEGORY' | 'ROUND_REVEALED' | 'COMPLETED';
export type RoundOutcomeId = 'UNIQUE_WINNER' | 'TIE';
export type NextActionHintId =
  | 'CONTINUE_TO_NEXT_ROUND'
  | 'ENTER_SUDDEN_DEATH'
  | 'CONTINUE_SUDDEN_DEATH'
  | 'VIEW_FINAL_RESULT';

export type PlayerPoolId = 'ALL' | 'ALL_MIX' | 'IPL' | 'WORLD_CUP' | 'INDIA';
export type RoomStatusId = 'WAITING' | 'IN_GAME' | 'COMPLETED';

export interface PlayerPoolInfo {
  id: PlayerPoolId;
  label: string;
  shortLabel: string;
  description: string;
  playerCount: number;
  maxPlayers: number;
  cardsPerPlayer: number;
  regulationRounds: number;
  suddenDeathRounds: number;
}

export interface RoomMember {
  participantId: string;
  seatIndex: number;
  displayName: string;
  isHost: boolean;
  isLocal: boolean;
  joinedAt: string;
}

export interface RoomSnapshot {
  code: string;
  status: RoomStatusId;
  hostParticipantId: string;
  poolId: PlayerPoolId;
  poolLabel: string;
  maxPlayers: number;
  cardsPerPlayer: number;
  regulationRounds: number;
  suddenDeathRounds: number;
  members: RoomMember[];
  matchId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RoomChatMessage {
  id: string;
  roomCode: string;
  participantId: string;
  displayName: string;
  text: string | null;
  gifUrl: string | null;
  gifTitle: string | null;
  timestamp: string;
}

export interface PlayerDataMetadata {
  source: string;
  sourceUrl: string;
  lastUpdated: string;
  cricsheetMatches?: number;
  careerMatchesNote?: string | null;
}

export interface PlayerStats {
  matches: number | null;
  innings: number | null;
  notOuts: number | null;
  runs: number | null;
  highestScore: number | null;
  highestScoreDisplay: string | null;
  battingAverage: number | null;
  battingStrikeRate: number | null;
  hundreds: number | null;
  fifties: number | null;
  fours: number | null;
  sixes: number | null;
  wickets: number | null;
  bowlingAverage: number | null;
  bowlingEconomy: number | null;
  bowlingStrikeRate: number | null;
  catches: number | null;
  stumpings: number | null;
}

export interface PlayerImageMetadata {
  playerId: string;
  imageUrl: string;
  sourcePageUrl: string;
  photographer: string;
  license: string;
  licenseUrl: string | null;
  attributionText: string;
  verified: boolean;
  wikidataId: string;
  espncricinfoId: string;
}

export interface PlayerImageDatasetFile {
  source: string;
  generatedAt: string;
  totalPlayers: number;
  verifiedImagesCount: number;
  espncricinfoMatchedCount: number;
  images: PlayerImageMetadata[];
}

export interface PlayerRecord {
  id: string;
  name: string;
  country: string;
  countryCode: string;
  role: PlayingRoleId;
  stats: PlayerStats;
  metadata: PlayerDataMetadata;
  image?: PlayerImageMetadata | null;
}

export interface PlayerDatasetFile {
  datasetName: string;
  source: string;
  sourceUrl: string;
  repositoryUrl: string;
  upstreamLicense: string;
  upstreamUpdatedAt: string;
  latestMatchDate: string;
  playerCount: number;
  players: PlayerRecord[];
}

export interface PlayerSummary {
  id: string;
  name: string;
  country: string;
  countryCode: string;
  role: PlayingRoleId;
  matches: number | null;
  runs: number | null;
  wickets: number | null;
  battingAverage: number | null;
  bowlingEconomy: number | null;
  metadata: PlayerDataMetadata;
  image: PlayerImageMetadata | null;
}

export interface ParticipantStanding {
  participantId: string;
  seatIndex: number;
  displayName: string;
  score: number;
  remainingCards: number;
  inSuddenDeath: boolean;
  isEliminated: boolean;
}

export interface HiddenOpponent {
  participantId: string;
  displayName: string;
  remainingCards: number;
  inSuddenDeath: boolean;
}

export interface AvailableCategory {
  category: StatCategoryId;
  label: string;
  comparisonDirection: ComparisonDirectionId;
  enabled: boolean;
  disabledReason: string | null;
}

export interface RevealedCardResult {
  participantId: string;
  displayName: string;
  card: PlayerRecord;
  categoryValue: number;
  categoryValueDisplay: string;
  isBestValue: boolean;
  pointsAwarded: number;
}

export interface RoundResult {
  matchId: string;
  roundNumber: number;
  phase: MatchPhaseId;
  regulationRound: number;
  suddenDeathRound: number;
  chooserParticipantId: string;
  chooserDisplayName: string;
  selectedCategory: StatCategoryId;
  categoryLabel: string;
  comparisonDirection: ComparisonDirectionId;
  outcome: RoundOutcomeId;
  winnerParticipantIds: string[];
  bestValue: number;
  bestValueDisplay: string;
  revealedCards: RevealedCardResult[];
  updatedStandings: ParticipantStanding[];
  nextStatus: MatchStatusId;
  nextActionHint: NextActionHintId;
  summaryText: string;
}

export interface MatchSnapshot {
  matchId: string;
  phase: MatchPhaseId;
  status: MatchStatusId;
  poolId?: PlayerPoolId;
  poolLabel?: string;
  cardsPerPlayer?: number;
  regulationRound: number;
  maxRegulationRounds: number;
  suddenDeathRound: number;
  maxSuddenDeathRounds: number;
  currentRoundNumber: number;
  chooserParticipantId: string;
  chooserDisplayName: string;
  standings: ParticipantStanding[];
  activeParticipantIds: string[];
  lastRoundResult: RoundResult | null;
  roundHistory: RoundResult[];
  createdAt: string;
  updatedAt: string;
}

export interface TurnState {
  matchId: string;
  phase: MatchPhaseId;
  regulationRound: number;
  maxRegulationRounds: number;
  suddenDeathRound: number;
  maxSuddenDeathRounds: number;
  currentRoundNumber: number;
  chooserParticipantId: string;
  chooserDisplayName: string;
  chooserPrivateCard: PlayerRecord;
  opponents: HiddenOpponent[];
  availableCategories: AvailableCategory[];
  standings: ParticipantStanding[];
}

export interface ParticipantHandView {
  matchId: string;
  participantId: string;
  displayName: string;
  totalCards: number;
  cards: PlayerRecord[];
}

export interface FinalWinner {
  participantId: string;
  displayName: string;
  finalScore: number;
  roundWins: number;
  roundTies: number;
}

export interface WinningCategoryHighlight {
  roundNumber: number;
  phase: MatchPhaseId;
  category: StatCategoryId;
  categoryLabel: string;
  winnerDisplayNames: string[];
  bestValueDisplay: string;
}

export interface FinalResult {
  matchId: string;
  isJointChampions: boolean;
  decidedInSuddenDeath: boolean;
  totalRegulationRoundsPlayed: number;
  totalSuddenDeathRoundsPlayed: number;
  winnerParticipantIds: string[];
  winners: FinalWinner[];
  finalStandings: ParticipantStanding[];
  winningCategories: WinningCategoryHighlight[];
  roundHistory: RoundResult[];
  completedAt: string;
}

export interface DatasetInfo {
  datasetName: string;
  source: string;
  sourceUrl: string;
  repositoryUrl: string;
  upstreamLicense: string;
  latestMatchDate: string;
  playerCount: number;
}
