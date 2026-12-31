import { ArrowRight } from 'lucide-react';
import type { AppPage } from '../types/game.ts';
import { Button } from '../components/common/Button.tsx';

interface HowToPlayPageProps {
  onNavigate: (page: AppPage) => void;
}

const HIGHER_CATEGORIES = [
  'Runs',
  'Batting Average',
  'Batting Strike Rate',
  'Highest Score',
  'Hundreds',
  'Fifties',
  'Fours',
  'Sixes',
  'Wickets',
  'Catches',
  'Stumpings',
];

const LOWER_CATEGORIES = [
  'Bowling Average',
  'Bowling Economy',
  'Bowling Strike Rate',
];

export function HowToPlayPage({ onNavigate }: HowToPlayPageProps) {
  return (
    <div className="animate-rise-in mx-auto max-w-3xl space-y-10">
      <div className="space-y-2">
        <p className="text-xs font-semibold tracking-[0.1em] text-[#38BDF8]">Rules Guide</p>
        <h1 className="font-display text-5xl uppercase leading-none text-[#F8FAFC] sm:text-6xl">
          How to <span className="text-[#F59E0B]">Play</span>
        </h1>
        <p className="text-base leading-relaxed text-[#94A3B8]">
          Cricket Card Battle is a T20I statistics card game for two to four players using real international career records.
        </p>
      </div>

      <div className="divide-y divide-[#F8FAFC]/10 border-y border-[#F8FAFC]/10">
        <section className="ccb-reveal space-y-2 py-7">
          <h2 className="font-display text-3xl uppercase text-[#F8FAFC]">
            1. Card Distribution
          </h2>
          <p className="text-sm leading-relaxed text-[#CBD5E1]">
            At the start of a match, the selected deck pool is shuffled and every participant receives unique player cards (10 cards for All Players, All Mix, IPL Stars, and World Cup Legends; 5 cards for the 2-player Indian Stars deck). No card appears twice in the same match.
          </p>
        </section>

        <section className="ccb-reveal space-y-2 py-7">
          <h2 className="font-display text-3xl uppercase text-[#F8FAFC]">
            2. Category Selection &amp; Card Privacy
          </h2>
          <p className="text-sm leading-relaxed text-[#CBD5E1]">
            Round 1 begins with a randomly chosen category chooser. A pass-the-device screen hides the card until the chooser confirms they are ready. Opponents&apos; card values stay hidden until a category is submitted. A category is enabled only when every active participant has a valid recorded statistic for that round.
          </p>
        </section>

        <section className="ccb-reveal space-y-4 py-7">
          <h2 className="font-display text-3xl uppercase text-[#F8FAFC]">
            3. Higher vs. Lower Comparisons
          </h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2 rounded-2xl border border-[#38BDF8]/30 bg-[#0C0D10] p-5">
              <h3 className="text-sm font-bold text-[#38BDF8]">Higher is better</h3>
              <p className="text-sm leading-relaxed text-[#E2E8F0]">
                {HIGHER_CATEGORIES.join(' · ')}
              </p>
            </div>
            <div className="space-y-2 rounded-2xl border border-[#E11D48]/35 bg-[#2A1019] p-5">
              <h3 className="text-sm font-bold text-[#FDA4AF]">Lower is better</h3>
              <p className="text-sm leading-relaxed text-[#FFE4E6]">
                {LOWER_CATEGORIES.join(' · ')}
              </p>
            </div>
          </div>
        </section>

        <section className="ccb-reveal space-y-2 py-7">
          <h2 className="font-display text-3xl uppercase text-[#F8FAFC]">
            4. Scoring &amp; Turn Rotation
          </h2>
          <ul className="space-y-2 text-sm leading-relaxed text-[#CBD5E1]">
            <li>
              <strong className="text-[#FCD34D]">Unique best statistic:</strong> earns 3 points and chooses the category in the next round.
            </li>
            <li>
              <strong className="text-[#FCD34D]">Tie for best statistic:</strong> each tied player earns 1 point, and the category chooser rotates clockwise to the next active player.
            </li>
            <li>
              <strong className="text-[#F8FAFC]">Other players:</strong> earn 0 points for the round.
            </li>
          </ul>
        </section>

        <section className="ccb-reveal space-y-2 py-7">
          <h2 className="font-display text-3xl uppercase text-[#F8FAFC]">
            5. Sudden Death &amp; Joint Champions
          </h2>
          <p className="text-sm leading-relaxed text-[#CBD5E1]">
            After regulation rounds, the highest score wins. If two or more players are tied for first place, only those tied leaders enter sudden death using reserved cards. A unique best statistic in sudden death wins the entire match immediately. If both sudden-death rounds tie, the remaining tied leaders are crowned joint champions.
          </p>
        </section>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button size="lg" onClick={() => onNavigate('create-room')}>
          Create Room
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
        <Button variant="secondary" size="lg" onClick={() => onNavigate('players')}>
          Browse Player Statistics
        </Button>
      </div>
    </div>
  );
}
