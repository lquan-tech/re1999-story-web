import { useStore } from '@nanostores/preact';
import { getLocalizedSpeakerName } from '../lib/dataClient';
import {
  $settings,
  transformSpeakerDisplay,
  transformStoryText,
} from '../stores/appStore';
import type { NameVariants, Speaker, StoryLine } from '../types/story';
import { SpeakerAvatar } from './SpeakerAvatar';

interface DialogueLineProps {
  line: StoryLine;
  subText?: string | null;
  speakers: Record<string, Speaker> | null;
  variants: NameVariants | null;
  onSelectImage?: (cgId: string, url: string, caption: string) => void;
  onNavigate?: (path: string) => void;
}

const FONT_SCALE = {
  compact: 'text-sm leading-relaxed',
  comfortable: 'text-[15.5px] leading-7',
  large: 'text-[17.5px] leading-8',
};

export function DialogueLine({
  line,
  subText,
  speakers,
  variants,
  onSelectImage,
  onNavigate,
}: DialogueLineProps) {
  const settings = useStore($settings);
  const textSizeClass = FONT_SCALE[settings.fontSize];

  const speaker = line.speakerId ? speakers?.[line.speakerId] : undefined;
  const isNarrationLine = line.type === 'narration' || line.type === 'quote' || !line.speakerId;
  const rawSpeakerName =
    line.speakerName || (line.speakerId ? getLocalizedSpeakerName(speaker, settings.lang) : '');
  const displaySpeaker = rawSpeakerName
    ? transformSpeakerDisplay(rawSpeakerName, line.speakerId, settings, variants)
    : '';
  const displayText = transformStoryText(line.text, settings, variants, { isNarration: isNarrationLine });
  const rawSub = subText && !(line.fallbackLang && subText === line.text) ? subText : null;
  const displaySubText = rawSub
    ? transformStoryText(rawSub, settings, variants, { isNarration: isNarrationLine })
    : null;
  const fallbackBadge = line.fallbackLang ? (
    <span
      title={`Dòng này chưa có bản dịch tiếng Việt — đang hiển thị bản ${line.fallbackLang}`}
      class="font-mono-meta inline-block rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1 py-0.2 text-[10px] font-medium text-[var(--text-muted)]"
    >
      [{line.fallbackLang}]
    </span>
  ) : null;

  const handleSpeakerNav = (e: Event) => {
    if (onNavigate && line.speakerId) {
      e.preventDefault();
      onNavigate(`/speaker/${encodeURIComponent(line.speakerId)}`);
    }
  };

  if (line.type === 'title_card') {
    return (
      <div class="my-5 flex items-center justify-center">
        <div class="brass-frame rounded-lg bg-[var(--accent-brass-soft)] px-5 py-2 text-center">
          <span class="font-display text-lg font-semibold tracking-wider text-[var(--accent-brass)]">
            {displayText}
          </span>
        </div>
      </div>
    );
  }

  if (line.type === 'section') {
    return (
      <div class="my-4 flex items-center gap-3 text-[var(--text-muted)]">
        <div class="h-px flex-1 bg-[var(--border-hairline)]" />
        <span class="font-mono-meta text-[11px] font-medium tracking-widest uppercase">
          {displayText}
        </span>
        <div class="h-px flex-1 bg-[var(--border-hairline)]" />
      </div>
    );
  }

  if (line.type === 'quote') {
    return (
      <blockquote class={`my-2.5 border-l-2 border-[var(--accent-brass)]/60 bg-[var(--bg-surface)]/70 py-2 pr-3 pl-4 italic text-[var(--text-secondary)] ${textSizeClass}`}>
        <span class="whitespace-pre-line">{displayText}</span>
        {fallbackBadge && <span class="ml-2 not-italic">{fallbackBadge}</span>}
        {displaySubText && (
          <div class="mt-1 whitespace-pre-line text-xs not-italic text-[var(--text-muted)]">
            {displaySubText}
          </div>
        )}
      </blockquote>
    );
  }

  if (line.type === 'image' && line.imageUrl) {
    return (
      <figure class="my-4 overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2">
        <button
          type="button"
          onClick={() => onSelectImage?.(line.cgId || line.lineId, line.imageUrl!, displayText)}
          class="group block w-full overflow-hidden rounded-lg text-left"
        >
          <div class="rounded-lg bg-[#f3eee4] p-2">
            <img
              src={line.imageUrl}
              alt={displayText || 'Story illustration'}
              loading="lazy"
              class="max-h-80 w-full rounded-lg object-contain transition duration-200 group-hover:scale-[1.01]"
            />
          </div>
          <figcaption class="mt-2 flex items-center justify-between px-1 text-xs text-[var(--text-muted)]">
            <span>{displayText || line.cgId}</span>
            <span class="text-[var(--accent-brass)]">Open in CG Gallery ↗</span>
          </figcaption>
        </button>
      </figure>
    );
  }

  if (line.type === 'narration' || !line.speakerId) {
    return (
      <div class="my-2.5">
        <p class={`whitespace-pre-line text-[var(--text-secondary)] ${textSizeClass}`}>
          {fallbackBadge && <span class="mr-1.5 align-middle">{fallbackBadge}</span>}
          {displayText}
        </p>
        {displaySubText && (
          <p class="mt-1 whitespace-pre-line text-xs leading-relaxed text-[var(--text-muted)]">
            {displaySubText}
          </p>
        )}
      </div>
    );
  }

  // Dialogue line
  const accentColor = speaker?.color || '#d4a853';
  return (
    <div class="group my-2.5 flex items-start gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-dialogue)] px-3.5 py-3 transition hover:border-[var(--border-brass)]">
      {line.speakerId ? (
        <a
          href={`/speaker/${encodeURIComponent(line.speakerId)}`}
          onClick={handleSpeakerNav}
          title={`View speaker profile: ${displaySpeaker}`}
          class="mt-0.5 shrink-0"
        >
          <SpeakerAvatar speaker={speaker} fallbackName={displaySpeaker} size="sm" />
        </a>
      ) : (
        <div class="mt-0.5 shrink-0">
          <SpeakerAvatar speaker={speaker} fallbackName={displaySpeaker} size="sm" />
        </div>
      )}

      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-baseline gap-2">
          {line.speakerId ? (
            <a
              href={`/speaker/${encodeURIComponent(line.speakerId)}`}
              onClick={handleSpeakerNav}
              class="text-sm font-bold tracking-wide hover:underline"
              style={{ color: accentColor }}
            >
              {displaySpeaker}
            </a>
          ) : (
            <span class="text-sm font-bold" style={{ color: accentColor }}>
              {displaySpeaker}
            </span>
          )}
          {fallbackBadge}
          <span class="font-mono-meta text-[10px] text-[var(--text-muted)] opacity-0 transition group-hover:opacity-100">
            {line.lineId}
          </span>
        </div>

        <p class={`mt-0.5 whitespace-pre-line text-[var(--text-primary)] ${textSizeClass}`}>
          {displayText}
        </p>
        {displaySubText && (
          <p class="mt-1 whitespace-pre-line text-xs leading-relaxed text-[var(--text-muted)]">
            {displaySubText}
          </p>
        )}
      </div>
    </div>
  );
}
