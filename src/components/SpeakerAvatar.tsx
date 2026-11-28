import type { Speaker } from '../types/story';

interface SpeakerAvatarProps {
  speaker?: Speaker | null;
  fallbackName?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES: Record<NonNullable<SpeakerAvatarProps['size']>, string> = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-9 w-9 text-xs',
  md: 'h-12 w-12 text-sm',
  lg: 'h-16 w-16 text-lg',
};

function getInitials(name: string): string {
  const clean = name.replace(/["'“”「」『』]/g, '').trim();
  if (!clean || clean === '???' || clean === '？？？') return '?';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export function SpeakerAvatar({ speaker, fallbackName, size = 'sm' }: SpeakerAvatarProps) {
  const name = speaker?.name || fallbackName || '?';
  const color = speaker?.color || '#9b8d7a';
  const sizeClass = SIZE_CLASSES[size];

  if (speaker?.portraitUrl) {
    return (
      <img
        src={speaker.portraitUrl}
        alt={name}
        loading="lazy"
        class={`${sizeClass} shrink-0 rounded-full object-cover ring-1 ring-[var(--border-brass)]`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      class={`${sizeClass} font-display inline-flex shrink-0 items-center justify-center rounded-full font-semibold tracking-wider select-none ring-1`}
      style={{
        backgroundColor: `${color}22`,
        color,
        borderColor: `${color}55`,
      }}
    >
      {getInitials(name)}
    </span>
  );
}
