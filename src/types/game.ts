import { PlayingRole, StatCategory } from './api.ts';

export type AppPage =
  | 'home'
  | 'create-room'
  | 'join-room'
  | 'room-lobby'
  | 'setup'
  | 'match'
  | 'result'
  | 'players'
  | 'how-to-play';

export type StatGroup = 'BATTING' | 'BOWLING' | 'FIELDING';

export interface CategoryMeta {
  category: StatCategory;
  label: string;
  shortLabel: string;
  group: StatGroup;
  isDecimal: boolean;
}

export const CATEGORY_LIST: CategoryMeta[] = [
  { category: StatCategory.RUNS, label: 'Runs', shortLabel: 'Runs', group: 'BATTING', isDecimal: false },
  { category: StatCategory.BATTING_AVERAGE, label: 'Batting Average', shortLabel: 'Bat Avg', group: 'BATTING', isDecimal: true },
  { category: StatCategory.BATTING_STRIKE_RATE, label: 'Batting Strike Rate', shortLabel: 'Bat SR', group: 'BATTING', isDecimal: true },
  { category: StatCategory.HIGHEST_SCORE, label: 'Highest Score', shortLabel: 'High Score', group: 'BATTING', isDecimal: false },
  { category: StatCategory.HUNDREDS, label: 'Hundreds', shortLabel: '100s', group: 'BATTING', isDecimal: false },
  { category: StatCategory.FIFTIES, label: 'Fifties', shortLabel: '50s', group: 'BATTING', isDecimal: false },
  { category: StatCategory.FOURS, label: 'Fours', shortLabel: '4s', group: 'BATTING', isDecimal: false },
  { category: StatCategory.SIXES, label: 'Sixes', shortLabel: '6s', group: 'BATTING', isDecimal: false },
  { category: StatCategory.WICKETS, label: 'Wickets', shortLabel: 'Wickets', group: 'BOWLING', isDecimal: false },
  { category: StatCategory.BOWLING_AVERAGE, label: 'Bowling Average', shortLabel: 'Bowl Avg', group: 'BOWLING', isDecimal: true },
  { category: StatCategory.BOWLING_ECONOMY, label: 'Bowling Economy', shortLabel: 'Economy', group: 'BOWLING', isDecimal: true },
  { category: StatCategory.BOWLING_STRIKE_RATE, label: 'Bowling Strike Rate', shortLabel: 'Bowl SR', group: 'BOWLING', isDecimal: true },
  { category: StatCategory.CATCHES, label: 'Catches', shortLabel: 'Catches', group: 'FIELDING', isDecimal: false },
  { category: StatCategory.STUMPINGS, label: 'Stumpings', shortLabel: 'Stumpings', group: 'FIELDING', isDecimal: false },
];

export const CATEGORY_META_MAP: Record<StatCategory, CategoryMeta> = CATEGORY_LIST.reduce(
  (acc, item) => {
    acc[item.category] = item;
    return acc;
  },
  {} as Record<StatCategory, CategoryMeta>,
);

export const ROLE_LABELS: Record<PlayingRole, string> = {
  [PlayingRole.BATTER]: 'Batter',
  [PlayingRole.BOWLER]: 'Bowler',
  [PlayingRole.ALL_ROUNDER]: 'All-Rounder',
  [PlayingRole.WICKETKEEPER_BATTER]: 'Wicketkeeper',
};

export interface SetupValidationResult {
  isValid: boolean;
  formError: string | null;
  fieldErrors: Record<number, string>;
  cleanedNames: string[];
}
