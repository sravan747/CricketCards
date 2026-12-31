import type { AppPage } from '../../types/game.ts';

interface FooterProps {
  onNavigate: (page: AppPage) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="relative z-10 mt-16 border-t border-white/10 bg-[#050507]/90">
      <div className="mx-auto flex max-w-6xl flex-col gap-5 px-5 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="space-y-1">
          <p className="font-display text-base uppercase tracking-[0.06em] text-white">
            Cricket <span className="text-[#38BDF8]">Card Battle</span>
          </p>
          <p className="text-xs text-[#64748B]">
            Stats via{' '}
            <a
              href="https://github.com/patilamay/cricstats"
              target="_blank"
              rel="noreferrer"
              className="text-[#94A3B8] underline decoration-white/20 underline-offset-2 hover:text-white"
            >
              CricStats
            </a>{' '}
            (ODC Attribution License) · Photos via{' '}
            <a
              href="https://commons.wikimedia.org"
              target="_blank"
              rel="noreferrer"
              className="text-[#94A3B8] underline decoration-white/20 underline-offset-2 hover:text-white"
            >
              Wikimedia Commons
            </a>{' '}
            &amp;{' '}
            <a
              href="https://www.wikidata.org"
              target="_blank"
              rel="noreferrer"
              className="text-[#94A3B8] underline decoration-white/20 underline-offset-2 hover:text-white"
            >
              Wikidata
            </a>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-[#94A3B8]">
          <button
            type="button"
            onClick={() => onNavigate('create-room')}
            className="hover:text-white transition-colors cursor-pointer"
          >
            Create Room
          </button>
          <button
            type="button"
            onClick={() => onNavigate('join-room')}
            className="hover:text-white transition-colors cursor-pointer"
          >
            Join Room
          </button>
          <button
            type="button"
            onClick={() => onNavigate('players')}
            className="hover:text-white transition-colors cursor-pointer"
          >
            Players
          </button>
          <button
            type="button"
            onClick={() => onNavigate('how-to-play')}
            className="hover:text-white transition-colors cursor-pointer"
          >
            Rules
          </button>
        </div>
      </div>
    </footer>
  );
}
