import type { CSSProperties } from 'react';

interface WinnerBurstProps {
  variant?: 'win' | 'tie';
}

const PARTICLES: { x: string; y: string; r: string; color: string; delay: string; shape: string }[] = [
  { x: '-78px', y: '-56px', r: '-45deg', color: '#F59E0B', delay: '0ms', shape: 'h-2 w-2 rounded-full' },
  { x: '-42px', y: '-74px', r: '30deg', color: '#38BDF8', delay: '40ms', shape: 'h-2.5 w-1.5 rounded-sm' },
  { x: '0px', y: '-82px', r: '18deg', color: '#F8FAFC', delay: '20ms', shape: 'h-2 w-2 rounded-full' },
  { x: '44px', y: '-72px', r: '-32deg', color: '#F59E0B', delay: '50ms', shape: 'h-2.5 w-1.5 rounded-sm' },
  { x: '78px', y: '-54px', r: '55deg', color: '#FCD34D', delay: '10ms', shape: 'h-2 w-2 rounded-full' },
  { x: '-88px', y: '-8px', r: '72deg', color: '#7DD3FC', delay: '60ms', shape: 'h-1.5 w-2.5 rounded-sm' },
  { x: '88px', y: '-6px', r: '-68deg', color: '#F8FAFC', delay: '30ms', shape: 'h-1.5 w-2.5 rounded-sm' },
  { x: '-62px', y: '28px', r: '40deg', color: '#38BDF8', delay: '70ms', shape: 'h-2 w-2 rounded-full' },
  { x: '64px', y: '26px', r: '-48deg', color: '#F59E0B', delay: '55ms', shape: 'h-2 w-2 rounded-full' },
  { x: '-22px', y: '-60px', r: '-20deg', color: '#38BDF8', delay: '35ms', shape: 'h-1.5 w-1.5 rounded-full' },
  { x: '26px', y: '-62px', r: '25deg', color: '#FCD34D', delay: '45ms', shape: 'h-1.5 w-1.5 rounded-full' },
  { x: '12px', y: '-90px', r: '-60deg', color: '#FB7185', delay: '65ms', shape: 'h-2 w-1 rounded-sm' },
];

export function WinnerBurst({ variant = 'win' }: WinnerBurstProps) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute left-1/2 top-1/4 z-20 -translate-x-1/2 -translate-y-1/2"
    >
      {PARTICLES.map((p, idx) => {
        const bg = variant === 'tie' ? (idx % 2 === 0 ? '#F59E0B' : '#FCD34D') : p.color;
        const style = {
          '--burst-x': p.x,
          '--burst-y': p.y,
          '--burst-r': p.r,
          backgroundColor: bg,
          animationDelay: `calc(440ms + ${p.delay})`,
        } as CSSProperties;
        return (
          <span
            key={idx}
            style={style}
            className={`animate-burst-particle absolute block ${p.shape}`}
          />
        );
      })}
    </div>
  );
}
