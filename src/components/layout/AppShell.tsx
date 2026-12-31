import type { ReactNode } from 'react';
import type { AppPage } from '../../types/game.ts';
import { useScrollProgressBar, useScrollReveal } from '../../hooks/useScrollReveal.ts';
import { Footer } from './Footer.tsx';
import { TopBar } from './TopBar.tsx';

interface AppShellProps {
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
  hasActiveMatch: boolean;
  children: ReactNode;
}

export function AppShell({ currentPage, onNavigate, hasActiveMatch, children }: AppShellProps) {
  const isHome = currentPage === 'home';
  const isMatch = currentPage === 'match';
  const progressBarRef = useScrollProgressBar();
  useScrollReveal(currentPage);

  return (
    <div
      className={`relative flex min-h-screen flex-col overflow-x-clip ${
        isHome ? 'bg-[#050507]' : 'bg-[#0b0c0f]'
      }`}
    >
      {/* Ultra-slim GPU-composited scroll progress indicator (zero lag) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] bg-transparent"
      >
        <div
          ref={progressBarRef}
          style={{ transform: 'scaleX(0)', transformOrigin: 'left center' }}
          className="h-full w-full bg-gradient-to-r from-white/40 via-[#d4a84f] to-white/75"
        />
      </div>

      {/* Subtle static lighting on Home only; zero blurred infinite animations during gameplay */}
      {isHome && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
          <div
            className="absolute inset-x-0 top-0 h-[420px]"
            style={{
              background:
                'radial-gradient(ellipse 65% 70% at 50% 0%, rgba(56,189,248,0.11) 0%, transparent 70%)',
            }}
          />
        </div>
      )}

      <TopBar
        currentPage={currentPage}
        onNavigate={onNavigate}
        hasActiveMatch={hasActiveMatch}
      />
      <main
        className={`relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 lg:px-8 ${
          isMatch ? 'py-3 sm:py-4' : 'py-8 sm:py-10'
        }`}
      >
        {children}
      </main>
      {!isMatch && <Footer onNavigate={onNavigate} />}
    </div>
  );
}
