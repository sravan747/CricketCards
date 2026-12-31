export function TrophyVisual({ isJoint = false }: { isJoint?: boolean }) {
  return (
    <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
      <div
        aria-hidden="true"
        className="animate-trophy-halo absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(245,158,11,0.34)_0%,transparent_70%)]"
      />
      <div className="animate-trophy-pop relative flex h-24 w-24 items-center justify-center rounded-2xl border border-[#F59E0B]/55 bg-[#120E05] shadow-[0_16px_40px_rgba(0,0,0,0.75)]">
        <svg
          viewBox="0 0 64 64"
          className="h-14 w-14"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M18 14H10C10 24 14 29 20 30"
            stroke="#FCD34D"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M46 14H54C54 24 50 29 44 30"
            stroke="#FCD34D"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M18 10H46V24C46 31.732 39.732 38 32 38C24.268 38 18 31.732 18 24V10Z"
            fill="#F8FAFC"
            fillOpacity="0.96"
            stroke="#F59E0B"
            strokeWidth="2.2"
          />
          <circle cx="32" cy="23" r="5" fill="#1C1404" stroke="#F59E0B" strokeWidth="1.5" />
          <path d="M29.2 20.2L34.8 25.8" stroke="#FCD34D" strokeWidth="1.3" strokeLinecap="round" />
          <path d="M32 38V47" stroke="#F8FAFC" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M22 49H42" stroke="#F59E0B" strokeWidth="3.5" strokeLinecap="round" />
          <rect x="17" y="51" width="30" height="5" rx="2.5" fill="#F8FAFC" />
          {isJoint && (
            <circle cx="32" cy="10" r="2.2" fill="#38BDF8" />
          )}
        </svg>
      </div>
    </div>
  );
}
