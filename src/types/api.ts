/**
 * Shared REST API DTOs and enums mirroring docs/API_CONTRACT.md.
 */

export enum StatCategory {
  RUNS = 'RUNS',
  BATTING_AVERAGE = 'BATTING_AVERAGE',
  BATTING_STRIKE_RATE = 'BATTING_STRIKE_RATE',
  HIGHEST_SCORE = 'HIGHEST_SCORE',
  HUNDREDS = 'HUNDREDS',
  FIFTIES = 'FIFTIES',
  FOURS = 'FOURS',
  SIXES = 'SIXES',
  WICKETS = 'WICKETS',
  BOWLING_AVERAGE = 'BOWLING_AVERAGE',
  BOWLING_ECONOMY = 'BOWLING_ECONOMY',
  BOWLING_STRIKE_RATE = 'BOWLING_STRIKE_RATE',
  CATCHES = 'CATCHES',
  STUMPINGS = 'STUMPINGS',
}

export enum ComparisonDirection {
  HIGHER_BETTER = 'HIGHER_BETTER',
  LOWER_BETTER = 'LOWER_BETTER',
}

export enum PlayingRole {
  BATTER = 'BATTER',
  BOWLER = 'BOWLER',
  ALL_ROUNDER = 'ALL_ROUNDER',
  WICKETKEEPER_BATTER = 'WICKETKEEPER_BATTER',
}

export enum MatchPhase {
  REGULATION = 'REGULATION',
  SUDDEN_DEATH = 'SUDDEN_DEATH',
  COMPLETED = 'COMPLETED',
}

export enum MatchStatus {
  AWAITING_CATEGORY = 'AWAITING_CATEGORY',
  ROUND_REVEALED = 'ROUND_REVEALED',
  COMPLETED = 'COMPLETED',
}

export enum RoundOutcome {
  UNIQUE_WINNER = 'UNIQUE_WINNER',
  TIE = 'TIE',
}

export type NextActionHint =
  | 'CONTINUE_TO_NEXT_ROUND'
  | 'ENTER_SUDDEN_DEATH'
  | 'CONTINUE_SUDDEN_DEATH'
  | 'VIEW_FINAL_RESULT';

export type PlayerPoolId = 'ALL' | 'ALL_MIX' | 'IPL' | 'WORLD_CUP' | 'INDIA';
export type RoomStatus = 'WAITING' | 'IN_GAME' | 'COMPLETED';

export interface PlayerPoolInfoDto {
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

export interface RoomMemberDto {
  participantId: string;
  seatIndex: number;
  displayName: string;
  isHost: boolean;
  isLocal: boolean;
  joinedAt: string;
}

export interface RoomSnapshotDto {
  code: string;
  status: RoomStatus;
  hostParticipantId: string;
  poolId: PlayerPoolId;
  poolLabel: string;
  maxPlayers: number;
  cardsPerPlayer: number;
  regulationRounds: number;
  suddenDeathRounds: number;
  members: RoomMemberDto[];
  matchId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RoomSessionDto {
  room: RoomSnapshotDto;
  participantId: string;
  seatToken: string;
}

export interface RoomChatMessageDto {
  id: string;
  roomCode: string;
  participantId: string;
  displayName: string;
  text: string | null;
  gifUrl: string | null;
  gifTitle: string | null;
  timestamp: string;
}

export interface ApiErrorResponse {
  error: string;
  message: string;
  status: number;
  timestamp: string;
  path: string;
  fieldErrors?: Record<string, string>;
}

export interface HealthResponseDto {
  status: 'UP' | 'DOWN';
  service: string;
  datasetLoaded: boolean;
  playerCount: number;
  latestMatchDate: string;
  timestamp: string;
}

export interface DatasetInfoDto {
  datasetName: string;
  source: string;
  sourceUrl: string;
  repositoryUrl: string;
  upstreamLicense: string;
  latestMatchDate: string;
  playerCount: number;
}

export interface PlayerDataMetadataDto {
  source: string;
  sourceUrl: string;
  lastUpdated: string;
  cricsheetMatches?: number;
  careerMatchesNote?: string | null;
}

export interface PlayerStatsDto {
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

export interface PlayerImageMetadataDto {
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

export interface PlayerImageCreditDto extends PlayerImageMetadataDto {
  playerName: string;
  country: string;
}

export interface PlayerImagesResponseDto {
  source: string;
  generatedAt: string;
  totalPlayers: number;
  verifiedImagesCount: number;
  credits: PlayerImageCreditDto[];
}

export interface PlayerSummaryDto {
  id: string;
  name: string;
  country: string;
  countryCode: string;
  role: PlayingRole;
  matches: number | null;
  runs: number | null;
  wickets: number | null;
  battingAverage: number | null;
  bowlingEconomy: number | null;
  metadata: PlayerDataMetadataDto;
  image?: PlayerImageMetadataDto | null;
}

export interface PlayerDto {
  id: string;
  name: string;
  country: string;
  countryCode: string;
  role: PlayingRole;
  stats: PlayerStatsDto;
  metadata: PlayerDataMetadataDto;
  image?: PlayerImageMetadataDto | null;
}

export interface PlayersListResponseDto {
  players: PlayerSummaryDto[];
  countries: string[];
  pools?: PlayerPoolInfoDto[];
  total: number;
  dataset?: DatasetInfoDto;
}

export interface CreateMatchRequestDto {
  participantNames: string[];
  poolId?: PlayerPoolId;
}

export interface PlayRoundRequestDto {
  category: StatCategory;
}

export interface ParticipantStandingDto {
  participantId: string;
  seatIndex: number;
  displayName: string;
  score: number;
  remainingCards: number;
  inSuddenDeath: boolean;
  isEliminated: boolean;
}

export interface HiddenOpponentDto {
  participantId: string;
  displayName: string;
  remainingCards: number;
  inSuddenDeath: boolean;
}

export interface AvailableCategoryDto {
  category: StatCategory;
  label: string;
  comparisonDirection: ComparisonDirection;
  enabled: boolean;
  disabledReason: string | null;
}

export interface RevealedCardResultDto {
  participantId: string;
  displayName: string;
  card: PlayerDto;
  categoryValue: number;
  categoryValueDisplay: string;
  isBestValue: boolean;
  pointsAwarded: number;
}

export interface RoundResultDto {
  matchId: string;
  roundNumber: number;
  phase: MatchPhase;
  regulationRound: number;
  suddenDeathRound: number;
  chooserParticipantId: string;
  chooserDisplayName: string;
  selectedCategory: StatCategory;
  categoryLabel: string;
  comparisonDirection: ComparisonDirection;
  outcome: RoundOutcome;
  winnerParticipantIds: string[];
  bestValue: number;
  bestValueDisplay: string;
  revealedCards: RevealedCardResultDto[];
  updatedStandings: ParticipantStandingDto[];
  nextStatus: MatchStatus;
  nextActionHint: NextActionHint;
  summaryText: string;
}

export interface MatchSnapshotDto {
  matchId: string;
  phase: MatchPhase;
  status: MatchStatus;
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
  standings: ParticipantStandingDto[];
  activeParticipantIds: string[];
  lastRoundResult: RoundResultDto | null;
  roundHistory: RoundResultDto[];
  createdAt: string;
  updatedAt: string;
}

export interface TurnStateDto {
  matchId: string;
  phase: MatchPhase;
  regulationRound: number;
  maxRegulationRounds: number;
  suddenDeathRound: number;
  maxSuddenDeathRounds: number;
  currentRoundNumber: number;
  chooserParticipantId: string;
  chooserDisplayName: string;
  chooserPrivateCard: PlayerDto;
  opponents: HiddenOpponentDto[];
  availableCategories: AvailableCategoryDto[];
  standings: ParticipantStandingDto[];
}

export interface ParticipantHandDto {
  matchId: string;
  participantId: string;
  displayName: string;
  totalCards: number;
  cards: PlayerDto[];
}

export interface FinalWinnerDto {
  participantId: string;
  displayName: string;
  finalScore: number;
  roundWins: number;
  roundTies: number;
}

export interface WinningCategoryHighlightDto {
  roundNumber: number;
  phase: MatchPhase;
  category: StatCategory;
  categoryLabel: string;
  winnerDisplayNames: string[];
  bestValueDisplay: string;
}

export interface FinalResultDto {
  matchId: string;
  isJointChampions: boolean;
  decidedInSuddenDeath: boolean;
  totalRegulationRoundsPlayed: number;
  totalSuddenDeathRoundsPlayed: number;
  winnerParticipantIds: string[];
  winners: FinalWinnerDto[];
  finalStandings: ParticipantStandingDto[];
  winningCategories: WinningCategoryHighlightDto[];
  roundHistory: RoundResultDto[];
  completedAt: string;
}
