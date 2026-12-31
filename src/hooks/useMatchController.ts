import { useCallback, useState } from 'react';
import {
  MatchStatus,
  type FinalResultDto,
  type MatchSnapshotDto,
  type ParticipantHandDto,
  type PlayerPoolId,
  type RoundResultDto,
  type StatCategory,
  type TurnStateDto,
} from '../types/api.ts';
import { ApiClientError, apiClient } from '../services/apiClient.ts';
import { celebrationService } from '../services/celebrationService.ts';

export interface MatchErrorState {
  message: string;
  errorCode?: string;
  fieldErrors?: Record<string, string>;
}

function toMatchError(err: unknown): MatchErrorState {
  if (err instanceof ApiClientError) {
    return {
      message: err.message,
      errorCode: err.errorCode,
      fieldErrors: err.fieldErrors,
    };
  }
  if (err instanceof Error) {
    return { message: err.message, errorCode: 'UNKNOWN_ERROR' };
  }
  return { message: 'An unexpected error occurred.', errorCode: 'UNKNOWN_ERROR' };
}

export function useMatchController() {
  const [match, setMatch] = useState<MatchSnapshotDto | null>(null);
  const [isDealPreview, setIsDealPreview] = useState(false);
  const [inspectedIds, setInspectedIds] = useState<string[]>([]);
  const [activeHand, setActiveHand] = useState<ParticipantHandDto | null>(null);
  const [turn, setTurn] = useState<TurnStateDto | null>(null);
  const [roundResult, setRoundResult] = useState<RoundResultDto | null>(null);
  const [finalResult, setFinalResult] = useState<FinalResultDto | null>(null);
  const [isChooserReady, setIsChooserReady] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<StatCategory | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<MatchErrorState | null>(null);

  const resetMatch = useCallback(() => {
    setMatch(null);
    setIsDealPreview(false);
    setInspectedIds([]);
    setActiveHand(null);
    setTurn(null);
    setRoundResult(null);
    setFinalResult(null);
    setIsChooserReady(false);
    setSelectedCategory(null);
    setIsLoading(false);
    setError(null);
    celebrationService.dismissCelebration();
    celebrationService.stopAudio();
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const startMatch = useCallback(
    async (participantNames: string[], poolId: PlayerPoolId = 'ALL'): Promise<boolean> => {
      setIsLoading(true);
      setError(null);
      setTurn(null);
      setRoundResult(null);
      setFinalResult(null);
      setIsChooserReady(false);
      setSelectedCategory(null);
      setActiveHand(null);
      setInspectedIds([]);

      try {
        const snapshot = await apiClient.createMatch({ participantNames, poolId });
        setMatch(snapshot);
        // Enter offline-style deal inspection so players receive & see their dealt cards first.
        setIsDealPreview(true);
        return true;
      } catch (err) {
        setError(toMatchError(err));
        return false;
      } finally {
        setIsLoading(false);
      }
    },
    [],
  );

  const attachMatch = useCallback((snapshot: MatchSnapshotDto) => {
    setError(null);
    setTurn(null);
    setRoundResult(null);
    setFinalResult(null);
    setIsChooserReady(false);
    setSelectedCategory(null);
    setActiveHand(null);
    setInspectedIds([]);
    setMatch(snapshot);
    setIsDealPreview(snapshot.currentRoundNumber === 1 && snapshot.status === 'AWAITING_CATEGORY');
  }, []);

  const openDealtHand = useCallback(
    async (participantId: string): Promise<void> => {
      if (!match) return;
      setIsLoading(true);
      setError(null);
      try {
        const hand = await apiClient.getDealtHand(match.matchId, participantId);
        setActiveHand(hand);
        setInspectedIds((prev) =>
          prev.includes(participantId) ? prev : [...prev, participantId],
        );
      } catch (err) {
        setError(toMatchError(err));
      } finally {
        setIsLoading(false);
      }
    },
    [match],
  );

  const closeDealtHand = useCallback(() => {
    setActiveHand(null);
  }, []);

  const beginRoundOne = useCallback(() => {
    setActiveHand(null);
    setIsDealPreview(false);
    setSelectedCategory(null);
    if (!match) {
      setIsChooserReady(false);
      return;
    }
    void apiClient
      .getTurn(match.matchId)
      .then((turnData) => {
        setTurn(turnData);
        setIsChooserReady(true);
        celebrationService.playCardFlip();
      })
      .catch(() => {
        setIsChooserReady(false);
      });
  }, [match]);

  const hideChooserTurn = useCallback(() => {
    setIsChooserReady(false);
  }, []);

  const revealChooserTurn = useCallback(async (): Promise<void> => {
    if (!match) return;
    setIsLoading(true);
    setError(null);
    setSelectedCategory(null);

    try {
      const turnData = await apiClient.getTurn(match.matchId);
      setTurn(turnData);
      setIsChooserReady(true);
      celebrationService.playCardFlip();
    } catch (err) {
      setError(toMatchError(err));
    } finally {
      setIsLoading(false);
    }
  }, [match]);

  const submitCategory = useCallback(
    async (categoryOverride?: StatCategory): Promise<void> => {
      const categoryToPlay = categoryOverride ?? selectedCategory;
      if (!match || !categoryToPlay) return;
      setSelectedCategory(categoryToPlay);
      setIsLoading(true);
      setError(null);
      celebrationService.playCardFlip();

      try {
        const result = await apiClient.playRound(match.matchId, categoryToPlay);
        setTurn(null);
        setIsChooserReady(false);
        setSelectedCategory(null);
        setRoundResult(result);
        setMatch((prev) =>
          prev
            ? {
                ...prev,
                status: result.nextStatus,
                standings: result.updatedStandings,
                tiePotCount: result.tiePotAfterRound ?? prev.tiePotCount,
                lastRoundResult: result,
                roundHistory: [...prev.roundHistory, result],
              }
            : prev,
        );
        if (result.celebration) {
          celebrationService.handleServerEvent(result.celebration, {
            isTableWideEvent: true,
          });
        }
      } catch (err) {
        setSelectedCategory(null);
        setError(toMatchError(err));
      } finally {
        setIsLoading(false);
      }
    },
    [match, selectedCategory],
  );

  const continueAfterReveal = useCallback(async (): Promise<'match' | 'result' | null> => {
    if (!match) return null;
    setIsLoading(true);
    setError(null);

    try {
      const nextSnapshot = await apiClient.continueMatch(match.matchId);
      if (nextSnapshot.status !== MatchStatus.COMPLETED) {
        // Cut off previous round audio cleanly so it never bleeds into the next round
        celebrationService.stopAudio();
        celebrationService.dismissCelebration();
      }
      setMatch(nextSnapshot);
      setRoundResult(null);
      setSelectedCategory(null);

      if (nextSnapshot.status === MatchStatus.COMPLETED) {
        setTurn(null);
        setIsChooserReady(false);
        const result = await apiClient.getResult(nextSnapshot.matchId);
        setFinalResult(result);
        return 'result';
      }

      // Immediately load next player's stats into the always-visible bottom dock
      try {
        const nextTurn = await apiClient.getTurn(nextSnapshot.matchId);
        setTurn(nextTurn);
        setIsChooserReady(true);
      } catch {
        setTurn(null);
        setIsChooserReady(false);
      }

      return 'match';
    } catch (err) {
      setError(toMatchError(err));
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [match]);

  return {
    match,
    isDealPreview,
    inspectedIds,
    activeHand,
    turn,
    roundResult,
    finalResult,
    isChooserReady,
    selectedCategory,
    isLoading,
    error,
    setSelectedCategory,
    clearError,
    resetMatch,
    startMatch,
    attachMatch,
    openDealtHand,
    closeDealtHand,
    beginRoundOne,
    hideChooserTurn,
    revealChooserTurn,
    submitCategory,
    continueAfterReveal,
  };
}
