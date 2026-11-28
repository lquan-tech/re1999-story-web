import { useMemo, useState } from 'preact/hooks';
import { useStore } from '@nanostores/preact';
import { flattenChapters, getLocalizedSpeakerName } from '../lib/dataClient';
import { $settings } from '../stores/appStore';
import type { Speaker, StoryIndex, ViStatusData } from '../types/story';
import { ChapterCard } from './ChapterCard';
import { FACTION_LABELS, SpeakerAvatar } from './SpeakerAvatar';

interface SpeakerViewProps {
  speakerId?: string;
  index: StoryIndex | null;
  speakers: Record<string, Speaker> | null;
  viStatus?: ViStatusData | null;
  onNavigate?: (path: string) => void;
}

export function SpeakerView({ speakerId, index, speakers, viStatus, onNavigate }: SpeakerViewProps) {
  const settings = useStore($settings);
  const [query, setQuery] = useState('');
  const [importantOnly, setImportantOnly] = useState(true);

  const allSpeakers = useMemo(() => {
    if (!speakers) return [];
    return Object.values(speakers).sort((a, b) => b.lineCount - a.lineCount);
  }, [speakers]);

  const filteredSpeakers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allSpeakers
      .filter((s) => (importantOnly && !q ? s.isImportant : true))
      .filter((s) => {
        if (!q) return true;
        return [s.id, s.name, s.nameEn, s.nameJa, s.nameKo, s.nameCn, s.nameTw]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .slice(0, 180);
  }, [allSpeakers, query, importantOnly]);

  const activeSpeaker = speakerId && speakers ? speakers[speakerId] : undefined;

  const speakerChapters = useMemo(() => {
    if (!index || !speakerId) return [];
    return flattenChapters(index).filter((ch) => ch.speakers.includes(speakerId));
  }, [index, speakerId]);

  const handleNav = (e: Event, path: string) => {
    if (onNavigate) {
      e.preventDefault();
      onNavigate(path);
    }
  };

  if (!speakers) {
    return (
      <div class="mx-auto max-w-4xl space-y-4 py-6">
        <div class="h-32 animate-pulse rounded-2xl bg-[var(--bg-elevated)]" />
        <div class="grid gap-3 sm:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} class="h-24 animate-pulse rounded-xl bg-[var(--bg-elevated)]" />
          ))}
        </div>
      </div>
    );
  }

  // Individual speaker profile (/speaker/:id)
  if (speakerId) {
    if (!activeSpeaker) {
      return (
        <div class="mx-auto max-w-xl py-12 text-center">
          <div class="surface-card rounded-2xl p-8">
            <h1 class="font-display text-2xl font-bold text-[var(--accent-crimson)]">
              Speaker not found
            </h1>
            <p class="mt-2 text-sm text-[var(--text-muted)]">
              No speaker with ID &ldquo;{speakerId}&rdquo; exists in speakers.json.
            </p>
            <a
              href="/speaker/"
              onClick={(e) => handleNav(e, '/speaker/')}
              class="mt-5 inline-flex rounded-lg bg-[var(--accent-brass)] px-4 py-2 text-xs font-semibold text-[#121110]"
            >
              ← Browse all speakers
            </a>
          </div>
        </div>
      );
    }

    const displayName = getLocalizedSpeakerName(activeSpeaker, settings.lang);

    return (
      <div class="mx-auto max-w-4xl space-y-6 pb-16">
        <div class="text-xs text-[var(--text-muted)]">
          <a href="/speaker/" onClick={(e) => handleNav(e, '/speaker/')} class="hover:text-[var(--accent-brass)]">
            ← All Speakers
          </a>
        </div>

        <header class="surface-card brass-frame flex flex-col gap-5 rounded-2xl p-6 sm:flex-row sm:items-center">
          <SpeakerAvatar speaker={activeSpeaker} size="lg" />
          <div class="flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <span class="font-mono-meta rounded border border-[var(--border-brass)] bg-[var(--accent-brass-soft)] px-2 py-0.5 text-[11px] text-[var(--accent-brass)]">
                @{activeSpeaker.id}
              </span>
              {activeSpeaker.faction && (
                <span class="font-mono-meta rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] text-[var(--text-secondary)]">
                  {FACTION_LABELS[activeSpeaker.faction] || activeSpeaker.faction}
                </span>
              )}
              {activeSpeaker.isImportant && (
                <span class="font-mono-meta rounded bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] text-[var(--text-muted)]">
                  Major Speaker
                </span>
              )}
            </div>
            <h1 class="font-display mt-2 text-3xl font-bold text-[var(--text-primary)] sm:text-4xl">
              {displayName}
            </h1>

            <div class="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--text-secondary)]">
              {activeSpeaker.nameEn && <span>EN: <strong>{activeSpeaker.nameEn}</strong></span>}
              {activeSpeaker.nameJa && <span>JA: <strong>{activeSpeaker.nameJa}</strong></span>}
              {activeSpeaker.nameKo && <span>KO: <strong>{activeSpeaker.nameKo}</strong></span>}
              {activeSpeaker.nameCn && <span>简中: <strong>{activeSpeaker.nameCn}</strong></span>}
              {activeSpeaker.nameTw && <span>繁中: <strong>{activeSpeaker.nameTw}</strong></span>}
            </div>

            <div class="font-mono-meta mt-4 flex gap-4 text-xs text-[var(--text-muted)]">
              <span>{activeSpeaker.lineCount.toLocaleString()} dialogue lines</span>
              <span>· {speakerChapters.length} chapters</span>
            </div>
          </div>
        </header>

        <section class="space-y-4">
          <h2 class="font-display text-2xl font-bold text-[var(--text-primary)]">
            Appearances ({speakerChapters.length})
          </h2>
          {speakerChapters.length === 0 ? (
            <p class="text-sm text-[var(--text-muted)]">No indexed chapters found for this speaker.</p>
          ) : (
            <div class="grid gap-4 sm:grid-cols-2">
              {speakerChapters.map((ch) => (
                <ChapterCard
                  key={ch.id}
                  chapter={ch}
                  categoryLabel={ch.categoryLabel}
                  speakersMap={speakers}
                  viStatus={viStatus}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  // Speaker directory (/speaker/)
  return (
    <div class="mx-auto max-w-5xl space-y-6 pb-16">
      <div class="surface-card brass-frame rounded-2xl p-6">
        <h1 class="font-display text-3xl font-bold text-[var(--text-primary)]">
          Character & Speaker Index
        </h1>
        <p class="mt-1 text-sm text-[var(--text-secondary)]">
          {allSpeakers.length.toLocaleString()} speakers extracted across all 5 languages. Click any speaker to see multilingual aliases and chapter appearances.
        </p>

        <div class="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div class="relative flex-1">
            <label htmlFor="speaker-search" class="sr-only">
              Search speakers by English, Japanese, Korean, or Chinese name
            </label>
            <input
              id="speaker-search"
              type="search"
              value={query}
              onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
              placeholder="Search Vertin, 维尔汀, ヴェルティ, 버틴..."
              class="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-2 pr-3 pl-9 text-xs text-[var(--text-primary)]"
            />
            <svg
              class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--text-muted)]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" stroke-linecap="round" />
            </svg>
          </div>

          <button
            type="button"
            onClick={() => setImportantOnly(!importantOnly)}
            class={`rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
              importantOnly
                ? 'border-[var(--accent-brass)] bg-[var(--accent-brass-soft)] text-[var(--accent-brass)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
            }`}
          >
            {importantOnly ? 'Showing Major Speakers' : 'Showing All Speakers'}
          </button>
        </div>
      </div>

      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {filteredSpeakers.map((spk) => {
          const locName = getLocalizedSpeakerName(spk, settings.lang);
          return (
            <a
              key={spk.id}
              href={`/speaker/${encodeURIComponent(spk.id)}`}
              onClick={(e) => handleNav(e, `/speaker/${encodeURIComponent(spk.id)}`)}
              class="surface-card flex items-center gap-3 rounded-xl p-3.5 transition hover:border-[var(--accent-brass)]"
            >
              <SpeakerAvatar speaker={spk} size="md" />
              <div class="min-w-0 flex-1">
                <div class="truncate text-sm font-bold text-[var(--text-primary)]">{locName}</div>
                <div class="truncate text-[11px] text-[var(--text-muted)]">
                  {[spk.nameEn, spk.nameCn, spk.nameJa].filter(Boolean).slice(0, 2).join(' · ')}
                </div>
                <div class="font-mono-meta mt-1 text-[10px] text-[var(--accent-brass)]">
                  {spk.lineCount.toLocaleString()} lines · {spk.chapterCount} ch
                </div>
              </div>
            </a>
          );
        })}
      </div>
    </div>
  );
}
