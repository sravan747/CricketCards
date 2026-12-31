import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import type { AppPage } from '../../types/game.ts';
import { Button } from '../common/Button.tsx';

interface TopBarProps {
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
  hasActiveMatch: boolean;
}

const NAV_ITEMS: Array<{ page: AppPage; label: string }> = [
  { page: 'home', label: 'Home' },
  { page: 'join-room', label: 'Join Room' },
  { page: 'players', label: 'Players' },
  { page: 'how-to-play', label: 'Rules' },
];

export function TopBar({ currentPage, onNavigate, hasActiveMatch }: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const handleSelect = (page: AppPage) => {
    setMenuOpen(false);
    onNavigate(page);
  };

  return (
    <header
      className={`sticky top-0 z-40 border-b border-white/10 ${
        currentPage === 'match' ? 'bg-[#0e0e10]' : 'bg-[#050507]'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-6 lg:px-8">
        {/* Left: Brand Wordmark with red cricket seam icon */}
        <button
          type="button"
          onClick={() => handleSelect('home')}
          className="group flex items-center gap-2.5 whitespace-nowrap cursor-pointer focus-visible:outline-none"
        >
          <span
            aria-hidden="true"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#F43F5E] to-[#9F1239] shadow-[0_0_16px_rgba(244,63,94,0.35)]"
          >
            <span className="h-4 w-0.5 rotate-45 rounded-full bg-white/80" />
          </span>
          <span className="font-display text-lg uppercase tracking-[0.06em] text-white sm:text-xl">
            Cricket <span className="text-[#38BDF8]">Card Battle</span>
          </span>
        </button>

        {/* Center: Primary navigation */}
        <nav aria-label="Primary" className="hidden items-center gap-7 md:flex">
          {NAV_ITEMS.map((item) => {
            const active =
              currentPage === item.page ||
              (item.page === 'home' && currentPage === 'result');
            return (
              <button
                key={item.page}
                type="button"
                onClick={() => handleSelect(item.page)}
                className={`relative whitespace-nowrap py-1 text-sm font-medium transition-colors cursor-pointer ${
                  active ? 'text-white' : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[21px] h-[2px] rounded-full bg-[#38BDF8]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Single crisp action */}
        <div className="flex items-center gap-3">
          <Button
            size="sm"
            variant="primary"
            onClick={() => handleSelect(hasActiveMatch ? 'match' : 'create-room')}
            className="hidden sm:inline-flex"
          >
            {hasActiveMatch ? 'Resume Match' : 'Create Room'}
          </Button>

          <button
            type="button"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/12 bg-[#0C0D10] text-white hover:border-white/30 md:hidden cursor-pointer"
          >
            {menuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {menuOpen && (
        <div className="animate-fade-in border-t border-white/10 bg-[#050507] px-5 py-4 md:hidden">
          <nav aria-label="Mobile" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active = currentPage === item.page;
              return (
                <button
                  key={item.page}
                  type="button"
                  onClick={() => handleSelect(item.page)}
                  className={`flex min-h-[44px] items-center rounded-lg px-3 text-left text-sm font-medium ${
                    active ? 'bg-[#13151B] text-[#38BDF8]' : 'text-[#CBD5E1] hover:bg-white/6 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => handleSelect('setup')}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-left text-sm font-medium text-[#94A3B8] hover:bg-white/6 hover:text-white"
            >
              Quick Pass &amp; Play
            </button>
            <div className="pt-2">
              <Button
                fullWidth
                onClick={() => handleSelect(hasActiveMatch ? 'match' : 'create-room')}
              >
                {hasActiveMatch ? 'Resume Match' : 'Create Room'}
              </Button>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
