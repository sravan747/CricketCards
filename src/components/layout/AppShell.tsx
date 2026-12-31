import type { ReactNode } from 'react';
import type { AppPage } from '../../types/game.ts';
import { Footer } from './Footer.tsx';
import { TopBar } from './TopBar.tsx';

interface AppShellProps {
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
  hasActiveMatch: boolean;
  children: ReactNode;
}

const AMBIENT_PARTICLES = [
  { left: '8%', top: '65%', size: 2.5, x: '24px', dur: '11s', delay: '0s', color: 'rgba(56,189,248,0.45)' },
  { left: '22%', top: '82%', size: 2, x: '-16px', dur: '13s', delay: '2s', color: 'rgba(255,255,255,0.35)' },
  { left: '41%', top: '76%', size: 3, x: '18px', dur: '10s', delay: '1.2s', color: 'rgba(245,158,11,0.38)' },
  { left: '64%', top: '86%', size: 2, x: '-22px', dur: '12s', delay: '3.4s', color: 'rgba(56,189,248,0.4)' },
  { left: '81%', top: '72%', size: 2.5, x: '14px', dur: '9.5s', delay: '0.6s', color: 'rgba(255,255,255,0.3)' },
  { left: '92%', top: '64%', size: 2, x: '-26px', dur: '14s', delay: '2.8s', color: 'rgba(245,158,11,0.34)' },
];

export function AppShell({ currentPage, onNavigate, hasActiveMatch, children }: AppShellProps) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip bg-[#050507]">
      {/* Subtle sweeping broadcast arena beams */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div
          className="animate-beam-left absolute -top-32 -left-24 h-[520px] w-[320px] origin-top"
          style={{
            background:
              'linear-gradient(180deg, rgba(56,189,248,0.14) 0%, rgba(255,255,255,0.03) 50%, transparent 100%)',
            filter: 'blur(26px)',
          }}
        />
        <div
          className="animate-beam-right absolute -top-28 -right-24 h-[500px] w-[300px] origin-top"
          style={{
            background:
              'linear-gradient(180deg, rgba(245,158,11,0.1) 0%, rgba(56,189,248,0.04) 55%, transparent 100%)',
            filter: 'blur(26px)',
          }}
        />
        {AMBIENT_PARTICLES.map((p, idx) => (
          <span
            key={idx}
            className="animate-particle-drift absolute rounded-full"
            style={{
              left: p.left,
              top: p.top,
              width: `${p.size}px`,
              height: `${p.size}px`,
              backgroundColor: p.color,
              boxShadow: `0 0 8px ${p.color}`,
              ['--drift-x' as string]: p.x,
              ['--drift-dur' as string]: p.dur,
              ['--drift-delay' as string]: p.delay,
            }}
          />
        ))}
      </div>

      <TopBar
        currentPage={currentPage}
        onNavigate={onNavigate}
        hasActiveMatch={hasActiveMatch}
      />
      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-5 py-8 sm:px-6 sm:py-10 lg:px-8">
        {children}
      </main>
      <Footer onNavigate={onNavigate} />
    </div>
  );
}
