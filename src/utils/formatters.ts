import { ComparisonDirection, PlayerStatsDto, StatCategory } from '../types/api.ts';

export function formatStatValue(
  category: StatCategory,
  stats: PlayerStatsDto,
): string {
  switch (category) {
    case StatCategory.RUNS:
      return formatInteger(stats.runs);
    case StatCategory.BATTING_AVERAGE:
      return formatDecimal(stats.battingAverage);
    case StatCategory.BATTING_STRIKE_RATE:
      return formatDecimal(stats.battingStrikeRate);
    case StatCategory.HIGHEST_SCORE:
      if (stats.highestScore === null) return '—';
      return stats.highestScoreDisplay ?? formatInteger(stats.highestScore);
    case StatCategory.HUNDREDS:
      return formatInteger(stats.hundreds);
    case StatCategory.FIFTIES:
      return formatInteger(stats.fifties);
    case StatCategory.FOURS:
      return formatInteger(stats.fours);
    case StatCategory.SIXES:
      return formatInteger(stats.sixes);
    case StatCategory.WICKETS:
      return formatInteger(stats.wickets);
    case StatCategory.BOWLING_AVERAGE:
      return formatDecimal(stats.bowlingAverage);
    case StatCategory.BOWLING_ECONOMY:
      return formatDecimal(stats.bowlingEconomy);
    case StatCategory.BOWLING_STRIKE_RATE:
      return formatDecimal(stats.bowlingStrikeRate);
    case StatCategory.CATCHES:
      return formatInteger(stats.catches);
    case StatCategory.STUMPINGS:
      return formatInteger(stats.stumpings);
  }
}

export function formatInteger(value: number | null): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—';
  }
  return Math.round(value).toLocaleString('en-US');
}

export function formatDecimal(value: number | null, digits = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—';
  }
  return value.toFixed(digits);
}

export function formatComparisonDirection(direction: ComparisonDirection): string {
  return direction === ComparisonDirection.LOWER_BETTER
    ? 'Lower is better'
    : 'Higher is better';
}

export function formatRoundLabel(
  phase: string,
  regulationRound: number,
  maxRegulationRounds: number,
  suddenDeathRound: number,
  maxSuddenDeathRounds: number,
  gameMode?: string,
): string {
  if (phase === 'SUDDEN_DEATH') {
    return `Sudden Death ${suddenDeathRound} of ${maxSuddenDeathRounds}`;
  }
  if (phase === 'COMPLETED') {
    return 'Match Complete';
  }
  if (gameMode === 'LAST_STANDING' && maxRegulationRounds <= 0) {
    return `Round ${regulationRound} · Last Standing`;
  }
  return `Round ${regulationRound} of ${maxRegulationRounds}`;
}
