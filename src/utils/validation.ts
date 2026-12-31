import type { SetupValidationResult } from '../types/game.ts';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;
export const MAX_NAME_LENGTH = 24;

export function validateParticipantNames(rawNames: string[]): SetupValidationResult {
  const fieldErrors: Record<number, string> = {};
  const cleanedNames = rawNames.map((name) => name.trim());

  if (rawNames.length < MIN_PLAYERS || rawNames.length > MAX_PLAYERS) {
    return {
      isValid: false,
      formError: `Select between ${MIN_PLAYERS} and ${MAX_PLAYERS} players to start a match.`,
      fieldErrors,
      cleanedNames,
    };
  }

  const seen = new Map<string, number>();

  cleanedNames.forEach((name, index) => {
    if (!name) {
      fieldErrors[index] = 'Enter a display name.';
      return;
    }

    if (name.length > MAX_NAME_LENGTH) {
      fieldErrors[index] = `Keep names within ${MAX_NAME_LENGTH} characters.`;
      return;
    }

    const normalized = name.toLowerCase();
    if (seen.has(normalized)) {
      fieldErrors[index] = 'Display names must be unique.';
      const firstIndex = seen.get(normalized)!;
      if (!fieldErrors[firstIndex]) {
        fieldErrors[firstIndex] = 'Display names must be unique.';
      }
      return;
    }

    seen.set(normalized, index);
  });

  const hasFieldErrors = Object.keys(fieldErrors).length > 0;
  return {
    isValid: !hasFieldErrors,
    formError: hasFieldErrors ? 'Fix the highlighted player names before starting.' : null,
    fieldErrors,
    cleanedNames,
  };
}
