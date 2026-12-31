import { useCallback, useEffect, useState } from 'react';
import type { CelebrationEventType, CelebrationPayloadDto } from '../types/api.ts';
import {
  celebrationService,
  type CelebrationState,
} from '../services/celebrationService.ts';

export function useCelebration() {
  const [state, setState] = useState<CelebrationState>(() => celebrationService.getState());

  useEffect(() => {
    const unsubscribe = celebrationService.subscribe(setState);
    return unsubscribe;
  }, []);

  // Unlock browser audio cleanly on first direct user interaction
  useEffect(() => {
    if (state.audioUnlocked) return;
    const handleGesture = () => {
      celebrationService.unlockAudio();
    };
    window.addEventListener('pointerdown', handleGesture, { once: true, passive: true });
    window.addEventListener('keydown', handleGesture, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleGesture);
      window.removeEventListener('keydown', handleGesture);
    };
  }, [state.audioUnlocked]);

  // Apply reduce-motion toggle class to <html>
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('ccb-reduce-motion', state.preferences.reduceMotion);
  }, [state.preferences.reduceMotion]);

  const handleServerEvent = useCallback(
    (
      payload: CelebrationPayloadDto,
      options?: { viewerParticipantId?: string | null; isTableWideEvent?: boolean },
    ) => celebrationService.handleServerEvent(payload, options),
    [],
  );

  const dismiss = useCallback(() => celebrationService.dismissCelebration(), []);
  const setSoundEnabled = useCallback((v: boolean) => celebrationService.setSoundEnabled(v), []);
  const setVolume = useCallback((v: number) => celebrationService.setVolume(v), []);
  const setCommentaryEnabled = useCallback(
    (v: boolean) => celebrationService.setCommentaryEnabled(v),
    [],
  );
  const setReduceMotion = useCallback((v: boolean) => celebrationService.setReduceMotion(v), []);
  const previewSound = useCallback(
    (eventType?: CelebrationEventType) => celebrationService.previewSound(eventType),
    [],
  );
  const stopAudio = useCallback(() => celebrationService.stopAudio(), []);

  return {
    ...state,
    handleServerEvent,
    dismiss,
    setSoundEnabled,
    setVolume,
    setCommentaryEnabled,
    setReduceMotion,
    previewSound,
    stopAudio,
  };
}
