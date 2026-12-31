import { SlidersHorizontal, Volume2, VolumeX, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useCelebration } from '../../hooks/useCelebration.ts';

interface CelebrationControlsProps {
  compact?: boolean;
}

export function CelebrationControls({ compact = false }: CelebrationControlsProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const {
    preferences,
    lastAudioError,
    setSoundEnabled,
    setVolume,
    setCommentaryEnabled,
    setReduceMotion,
    previewSound,
  } = useCelebration();

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const volumePercent = Math.round(preferences.volume * 100);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Audio and celebration settings"
        className={`inline-flex items-center gap-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
          compact ? 'min-h-[34px] px-2.5' : 'min-h-[38px] px-3'
        } ${
          open
            ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#7DD3FC]'
            : 'border-white/12 bg-[#0C0D10] text-[#CBD5E1] hover:border-white/30 hover:text-white'
        }`}
      >
        {preferences.soundEnabled && volumePercent > 0 ? (
          <Volume2 className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
        ) : (
          <VolumeX className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
        )}
        <span>{compact ? 'Audio' : 'Sound'}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Celebration and sound controls"
          className="animate-fade-in absolute right-0 top-full z-50 mt-2 w-72 rounded-2xl border border-white/14 bg-[#0C0D10] p-4 shadow-[0_24px_60px_rgba(0,0,0,0.82)]"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
            <p className="font-display flex items-center gap-2 text-xs uppercase tracking-[0.06em] text-white">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
              Audio &amp; Controls
            </p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close celebration controls"
              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#64748B] hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3 space-y-3.5">
            {/* Sound Toggle */}
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#CBD5E1]">Sound effects</span>
              <button
                type="button"
                role="switch"
                aria-checked={preferences.soundEnabled}
                onClick={() => setSoundEnabled(!preferences.soundEnabled)}
                className={`relative h-6 w-11 rounded-full transition-colors cursor-pointer ${
                  preferences.soundEnabled ? 'bg-[#38BDF8]' : 'bg-white/15'
                }`}
              >
                <span
                  className={`block h-4 w-4 rounded-full bg-white transition-transform ${
                    preferences.soundEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Volume Slider */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="ccb-volume" className="font-medium text-[#CBD5E1]">
                  Volume
                </label>
                <span className="font-mono-stat text-[11px] text-[#38BDF8]">
                  {preferences.soundEnabled ? `${volumePercent}%` : 'Muted'}
                </span>
              </div>
              <input
                id="ccb-volume"
                type="range"
                min={0}
                max={100}
                value={volumePercent}
                disabled={!preferences.soundEnabled}
                onChange={(e) => setVolume(Number(e.target.value) / 100)}
                className="h-1.5 w-full accent-[#38BDF8] disabled:opacity-40 cursor-pointer"
              />
            </div>

            {/* Commentary Toggle */}
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#CBD5E1]">Commentary lines</span>
              <button
                type="button"
                role="switch"
                aria-checked={preferences.commentaryEnabled}
                onClick={() => setCommentaryEnabled(!preferences.commentaryEnabled)}
                className={`relative h-6 w-11 rounded-full transition-colors cursor-pointer ${
                  preferences.commentaryEnabled ? 'bg-[#38BDF8]' : 'bg-white/15'
                }`}
              >
                <span
                  className={`block h-4 w-4 rounded-full bg-white transition-transform ${
                    preferences.commentaryEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Reduce Motion Toggle */}
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#CBD5E1]">Reduce motion</span>
              <button
                type="button"
                role="switch"
                aria-checked={preferences.reduceMotion}
                onClick={() => setReduceMotion(!preferences.reduceMotion)}
                className={`relative h-6 w-11 rounded-full transition-colors cursor-pointer ${
                  preferences.reduceMotion ? 'bg-[#38BDF8]' : 'bg-white/15'
                }`}
              >
                <span
                  className={`block h-4 w-4 rounded-full bg-white transition-transform ${
                    preferences.reduceMotion ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Test Varied Audio Buttons */}
            <div className="grid grid-cols-3 gap-1.5 border-t border-white/10 pt-3">
              <button
                type="button"
                disabled={!preferences.soundEnabled}
                onClick={() => previewSound('ROUND_WIN')}
                className="min-h-[34px] rounded-lg border border-white/12 bg-[#050507] text-[11px] font-semibold text-[#CBD5E1] hover:border-[#38BDF8]/60 hover:text-white disabled:opacity-40 cursor-pointer"
              >
                Win
              </button>
              <button
                type="button"
                disabled={!preferences.soundEnabled}
                onClick={() => previewSound('ROUND_TIE')}
                className="min-h-[34px] rounded-lg border border-white/12 bg-[#050507] text-[11px] font-semibold text-[#CBD5E1] hover:border-white/30 hover:text-white disabled:opacity-40 cursor-pointer"
              >
                Tie
              </button>
              <button
                type="button"
                disabled={!preferences.soundEnabled}
                onClick={() => previewSound('MATCH_WIN')}
                className="min-h-[34px] rounded-lg border border-[#F59E0B]/40 bg-[#1B1406] text-[11px] font-semibold text-[#FCD34D] hover:border-[#F59E0B] disabled:opacity-40 cursor-pointer"
              >
                Trophy
              </button>
            </div>

            {lastAudioError && (
              <p className="text-[11px] leading-snug text-[#94A3B8]">
                Audio notice: {lastAudioError}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
