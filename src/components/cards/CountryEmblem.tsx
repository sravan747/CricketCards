interface CountryEmblemProps {
  countryCode: string;
  country: string;
}

export function CountryEmblem({ countryCode, country }: CountryEmblemProps) {
  return (
    <span
      title={country}
      className="inline-flex h-7 items-center justify-center rounded-md border border-[#F59E0B]/35 bg-[#050507] px-2 font-mono-stat text-xs font-bold tracking-wider text-[#FCD34D]"
    >
      {countryCode}
    </span>
  );
}
