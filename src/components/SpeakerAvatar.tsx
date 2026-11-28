import { useEffect, useState } from 'preact/hooks';
import type { FactionId, Speaker } from '../types/story';

interface SpeakerAvatarProps {
  speaker?: Speaker | null;
  fallbackName?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES: Record<NonNullable<SpeakerAvatarProps['size']>, string> = {
  xs: 'h-6 w-6 text-[9px]',
  sm: 'h-9 w-9 text-[11px]',
  md: 'h-12 w-12 text-xs',
  lg: 'h-16 w-16 text-base',
};

const ICON_SIZES: Record<NonNullable<SpeakerAvatarProps['size']>, string> = {
  xs: 'h-3 w-3',
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-7 w-7',
};

export const FACTION_LABELS: Record<FactionId, string> = {
  foundation: 'St. Pavlov Foundation',
  manus: 'Manus Vindictae',
  apeiron: 'School of Apeiron',
  zeno: 'Zeno Military',
  civilian: 'Arcanist / Wanderer',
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

function inferFaction(speaker: Speaker | null | undefined, name: string): FactionId {
  if (speaker?.faction) return speaker.faction;
  const hay = `${speaker?.id || ''} ${name}`.toLowerCase();
  if (/manus|arcana|forget me not/.test(hay)) return 'manus';
  if (/apeiron|\b(37|6|210|sophia)\b/.test(hay)) return 'apeiron';
  if (/zeno|soldier|corporal|cavalry|marshal|garrison/.test(hay)) return 'zeno';
  if (/foundation|pavlov|investigator|committee|laplace|vertin|sonetto|matilda|lilya|madam z/.test(hay)) {
    return 'foundation';
  }
  return 'civilian';
}

function FactionVectorCrest({ faction, className }: { faction: FactionId; className: string }) {
  switch (faction) {
    case 'foundation':
      // St. Pavlov Foundation: Archival Key & Shield
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class={className} aria-hidden="true">
          <path d="M12 2.5 19 5.5v5.5c0 4.5-2.9 8.6-7 10.5-4.1-1.9-7-6-7-10.5V5.5L12 2.5Z" />
          <circle cx="12" cy="9" r="2.2" />
          <path d="M12 11.2v6.3m0-2h2.2" stroke-linecap="round" />
        </svg>
      );
    case 'manus':
      // Manus Vindictae: Mask & Vengeance Hand Motif
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class={className} aria-hidden="true">
          <path d="M12 3 19 10l-7 11L5 10 12 3Z" stroke-linejoin="round" />
          <path d="M9 10.5c1 .8 2 .8 3 0s2-.8 3 0" stroke-linecap="round" />
          <path d="M12 13v4" stroke-linecap="round" />
        </svg>
      );
    case 'apeiron':
      // School of Apeiron: Sacred Triangle & Infinity Geometry
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class={className} aria-hidden="true">
          <path d="M12 3.5 20.5 18.5h-17L12 3.5Z" stroke-linejoin="round" />
          <circle cx="12" cy="13.5" r="2.6" />
        </svg>
      );
    case 'zeno':
      // Zeno Military Academy: Sword & Chevron Insignia
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class={className} aria-hidden="true">
          <path d="M12 3v15m-3.5-3.5h7M6 7l6-4 6 4" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M10 20.5h4" stroke-linecap="round" />
        </svg>
      );
    default:
      // Timekeeper Vintage Suitcase Crest
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class={className} aria-hidden="true">
          <rect x="4" y="7" width="16" height="12.5" rx="2.5" />
          <path d="M9 7V5.2A1.7 1.7 0 0 1 10.7 3.5h2.6A1.7 1.7 0 0 1 15 5.2V7" />
          <path d="M4 12h16M10 12v2m4-2v2" stroke-linecap="round" />
        </svg>
      );
  }
}

export function SpeakerAvatar({ speaker, fallbackName, size = 'sm' }: SpeakerAvatarProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [speaker?.portraitUrl]);

  const name = speaker?.name || fallbackName || '?';
  const color = speaker?.color || '#d4a853';
  const faction = inferFaction(speaker, name);
  const sizeClass = SIZE_CLASSES[size];
  const iconClass = ICON_SIZES[size];

  if (speaker?.portraitUrl && !imgError) {
    return (
      <span
        class={`${sizeClass} brass-frame relative inline-flex shrink-0 overflow-hidden rounded-full bg-[#191715] shadow-md ring-1 ring-[var(--border-brass)]`}
      >
        <img
          src={speaker.portraitUrl}
          alt={name}
          loading="lazy"
          decoding="async"
          onError={() => setImgError(true)}
          class="h-full w-full object-cover"
        />
      </span>
    );
  }

  return (
    <span
      title={FACTION_LABELS[faction]}
      aria-hidden="true"
      class={`${sizeClass} relative inline-flex shrink-0 items-center justify-center rounded-full shadow-sm select-none ring-1`}
      style={{
        backgroundColor: `${color}22`,
        color,
        borderColor: `${color}66`,
        boxShadow: `0 2px 8px ${color}24`,
      }}
    >
      <FactionVectorCrest faction={faction} className={iconClass} />
      {size !== 'xs' && (
        <span class="font-mono-meta absolute -right-0.5 -bottom-0.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-1 text-[8px] font-bold leading-tight text-[var(--text-primary)]">
          {getInitials(name)}
        </span>
      )}
    </span>
  );
}
