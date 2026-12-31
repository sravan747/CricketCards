import { useEffect, useState } from 'react';
import type { PlayerImageMetadataDto } from '../../types/api.ts';

interface PlayerAvatarProps {
  name: string;
  image?: PlayerImageMetadataDto | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', { box: string; text: string }> = {
  sm: { box: 'h-9 w-9 rounded-lg', text: 'text-xs' },
  md: { box: 'h-12 w-12 rounded-xl', text: 'text-base' },
  lg: { box: 'h-14 w-14 rounded-xl', text: 'text-lg' },
};

export function getPlayerInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 0);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function PlayerAvatar({
  name,
  image,
  size = 'lg',
  className = '',
}: PlayerAvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const safeUrl =
    image?.verified &&
    typeof image.imageUrl === 'string' &&
    image.imageUrl.startsWith('https://upload.wikimedia.org/')
      ? image.imageUrl
      : null;

  useEffect(() => {
    setFailedUrl(null);
  }, [safeUrl]);

  const showImage = Boolean(safeUrl && failedUrl !== safeUrl);
  const { box, text } = SIZE_CLASSES[size];
  const initials = getPlayerInitials(name);

  if (showImage && safeUrl) {
    return (
      <div
        className={`relative shrink-0 overflow-hidden border border-[#F8FAFC]/20 bg-[#111318] ${box} ${className}`}
      >
        <img
          src={safeUrl}
          alt={name}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(safeUrl)}
          className="h-full w-full object-cover object-top contrast-[1.06] saturate-[1.02] transition-transform duration-300"
        />
      </div>
    );
  }

  return (
    <div
      role="img"
      aria-label={`${name} initials`}
      className={`inline-flex shrink-0 items-center justify-center border border-[#F59E0B]/40 bg-[#13151B] font-display tracking-wide text-[#FCD34D] ${box} ${text} ${className}`}
    >
      {initials}
    </div>
  );
}
