interface SuddenDeathBannerProps {
  suddenDeathRound: number;
  maxSuddenDeathRounds: number;
  contenderNames: string[];
}

export function SuddenDeathBanner({
  suddenDeathRound,
  maxSuddenDeathRounds,
  contenderNames,
}: SuddenDeathBannerProps) {
  return (
    <div
      role="status"
      className="animate-fade-in rounded-2xl border border-[#E11D48]/50 bg-[#32101B] px-5 py-4 shadow-[0_0_24px_rgba(225,29,72,0.18)]"
    >
      <p className="text-xs font-bold tracking-wide text-[#FDA4AF]">
        Sudden Death · Round {suddenDeathRound} of {maxSuddenDeathRounds}
      </p>
      <p className="mt-1 text-sm text-[#FFE4E6]">
        Tied leaders ({contenderNames.join(', ')}) compete with reserved cards. A unique best statistic wins the match immediately; two tied rounds crown joint champions.
      </p>
    </div>
  );
}
