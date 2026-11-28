import { useMemo, useState } from 'preact/hooks';
import { useStore } from '@nanostores/preact';
import {
  chapterMatchesQuery,
  flattenChapters,
  getLocalizedCategoryLabel,
  getLocalizedChapterSummary,
  getLocalizedGroupTitle,
} from '../lib/dataClient';
import { $progress, $settings } from '../stores/appStore';
import type { Speaker, StoryIndex, ViStatusData } from '../types/story';
import { ChapterCard } from './ChapterCard';

interface HomeViewProps {
  index: StoryIndex | null;
  speakers: Record<string, Speaker> | null;
  viStatus?: ViStatusData | null;
  onNavigate?: (path: string) => void;
}

export function HomeView({ index, speakers, viStatus, onNavigate }: HomeViewProps) {
  const settings = useStore($settings);
  const progress = useStore($progress);
  const [selectedCat, setSelectedCat] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const allChapters = useMemo(() => (index ? flattenChapters(index) : []), [index]);

  const latestProgress = useMemo(() => {
    const entries = Object.entries(progress);
    if (entries.length === 0) return null;
    entries.sort((a, b) => b[1].updatedAt - a[1].updatedAt);
    const [cid, info] = entries[0];
    const ch = allChapters.find((c) => c.id === cid);
    return ch ? { chapter: ch, sceneId: info.sceneId } : null;
  }, [progress, allChapters]);

  const filteredCategories = useMemo(() => {
    if (!index) return [];
    const q = searchQuery.trim().toLowerCase();
    return index.categories
      .filter((c) => selectedCat === 'all' || c.id === selectedCat)
      .map((cat) => {
        if (!q) return cat;
        const groups = cat.groups
          .map((grp) => {
            const chapters = grp.chapters.filter((ch) => chapterMatchesQuery(ch, q, speakers));
            return { ...grp, chapters };
          })
          .filter((g) => g.chapters.length > 0);
        return { ...cat, groups };
      })
      .filter((c) => c.groups.length > 0);
  }, [index, selectedCat, searchQuery, speakers]);

  const handleLink = (e: Event, path: string) => {
    if (onNavigate) {
      e.preventDefault();
      onNavigate(path);
    }
  };

  if (!index) {
    return (
      <div class="space-y-6 py-4">
        <div class="h-44 animate-pulse rounded-2xl bg-[var(--bg-elevated)]" />
        <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} class="h-44 animate-pulse rounded-xl bg-[var(--bg-elevated)]" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div class="space-y-8 pb-16">
      {/* Hero Dossier Banner */}
      <section class="surface-card brass-frame relative overflow-hidden rounded-2xl p-4 sm:p-8">
        <div class="relative z-10 max-w-3xl">
          <div class="font-mono-meta inline-flex flex-wrap items-center gap-1.5 rounded-full border border-[var(--border-brass)] bg-[var(--accent-brass-soft)] px-3 py-1 text-[10px] font-medium text-[var(--accent-brass)] sm:gap-2 sm:text-[11px]">
            <span>COMPENDIUM {index.version}</span>
            <span>·</span>
            <span>GLOBAL {index.baselines.global} / CN {index.baselines.cn}</span>
          </div>

          <h1 class="font-display mt-3 text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-5xl">
            Reverse: 1999 Story Archive
          </h1>

          <p class="mt-3 text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
            Read Main Story, Event Stories, Character Stories, Anecdotes, and Trails across{' '}
            <strong class="text-[var(--text-primary)]">EN / JA / KO / ZH-CN / ZH-TW</strong> with interactive choice branching, speaker dossiers, and Vietnamese community translation slot.
          </p>

          <div class="mt-5 flex flex-wrap items-center gap-3">
            <a
              href="/chapter/301"
              onClick={(e) => handleLink(e, '/chapter/301')}
              class="rounded-xl bg-[var(--accent-brass)] px-4 py-2.5 text-xs font-semibold text-[#121110] shadow-sm transition hover:opacity-90"
            >
              Start from Prologue (301) →
            </a>
            <a
              href="/chapter/101"
              onClick={(e) => handleLink(e, '/chapter/101')}
              class="rounded-xl border border-[var(--border-brass)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent-brass)]"
            >
              Chapter 1: In Our Time
            </a>
            <a
              href="/translation/"
              onClick={(e) => handleLink(e, '/translation/')}
              class="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-500 transition hover:bg-emerald-500/20"
            >
              Tiến Độ Dịch VI ({viStatus?.overallPercent ?? 0}%) →
            </a>
            {latestProgress && (
              <a
                href={`/chapter/${latestProgress.chapter.id}`}
                onClick={(e) => handleLink(e, `/chapter/${latestProgress.chapter.id}`)}
                class="rounded-xl border border-[var(--accent-crimson)]/40 bg-[var(--accent-crimson)]/10 px-4 py-2.5 text-xs font-semibold text-[var(--accent-crimson)] transition hover:bg-[var(--accent-crimson)]/20"
              >
                Resume #{latestProgress.chapter.id} ·{' '}
                {getLocalizedChapterSummary(latestProgress.chapter, settings.lang).title}
              </a>
            )}
          </div>
        </div>

        {/* Stats Strip */}
        <dl class="mt-7 grid grid-cols-2 gap-3 border-t border-[var(--border-hairline)] pt-5 sm:grid-cols-5">
          <div>
            <dt class="font-mono-meta text-[10px] tracking-wider text-[var(--text-muted)] uppercase">Chapters</dt>
            <dd class="font-display mt-0.5 text-2xl font-bold text-[var(--text-primary)]">
              {index.stats.chapters}
            </dd>
          </div>
          <div>
            <dt class="font-mono-meta text-[10px] tracking-wider text-[var(--text-muted)] uppercase">5-Lang Files</dt>
            <dd class="font-display mt-0.5 text-2xl font-bold text-[var(--text-primary)]">
              {index.stats.chapterFiles}
            </dd>
          </div>
          <div>
            <dt class="font-mono-meta text-[10px] tracking-wider text-[var(--text-muted)] uppercase">Story Units</dt>
            <dd class="font-display mt-0.5 text-2xl font-bold text-[var(--text-primary)]">
              {index.stats.totalStoryUnitsAcrossLangs.toLocaleString()}
            </dd>
          </div>
          <div>
            <dt class="font-mono-meta text-[10px] tracking-wider text-[var(--text-muted)] uppercase">Trails</dt>
            <dd class="font-display mt-0.5 text-2xl font-bold text-[var(--text-primary)]">
              {index.stats.totalTrailsAcrossLangs.toLocaleString()}
            </dd>
          </div>
          <div>
            <dt class="font-mono-meta text-[10px] tracking-wider text-[var(--text-muted)] uppercase">Speakers</dt>
            <dd class="font-display mt-0.5 text-2xl font-bold text-[var(--accent-brass)]">
              {index.stats.speakers.toLocaleString()}
            </dd>
          </div>
        </dl>
      </section>

      {/* Search & Category Filter Bar */}
      <section aria-label="Search and filter chapters" class="space-y-3">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div class="flex flex-wrap gap-1.5" role="tablist" aria-label="Story categories">
            <button
              type="button"
              role="tab"
              aria-selected={selectedCat === 'all'}
              onClick={() => setSelectedCat('all')}
              class={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                selectedCat === 'all'
                  ? 'bg-[var(--accent-brass)] text-[#121110]'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-brass)]'
              }`}
            >
              All ({index.stats.chapters})
            </button>
            {index.categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={selectedCat === cat.id}
                onClick={() => setSelectedCat(cat.id)}
                class={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  selectedCat === cat.id
                    ? 'bg-[var(--accent-brass)] text-[#121110]'
                    : 'border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-brass)]'
                }`}
              >
                {getLocalizedCategoryLabel(cat, settings.lang)} ({cat.chapterCount})
              </button>
            ))}
          </div>

          <div class="relative w-full sm:w-72">
            <label htmlFor="home-chapter-search" class="sr-only">
              Search chapters by title, ID, or synopsis
            </label>
            <input
              id="home-chapter-search"
              type="search"
              value={searchQuery}
              onInput={(e) => setSearchQuery((e.target as HTMLInputElement).value)}
              placeholder="Search title, synopsis, ID..."
              class="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] py-2 pr-3 pl-9 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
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
        </div>
      </section>

      {/* Categories -> Groups -> Chapters Grid */}
      {filteredCategories.length === 0 ? (
        <div class="surface-card rounded-2xl p-10 text-center">
          <p class="font-display text-xl font-semibold text-[var(--text-primary)]">
            No chapters match &ldquo;{searchQuery}&rdquo;
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCat('all');
            }}
            class="mt-3 text-xs font-medium text-[var(--accent-brass)] hover:underline"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div class="space-y-10">
          {filteredCategories.map((cat) => (
            <section key={cat.id} aria-labelledby={`cat-${cat.id}`} class="space-y-5">
              <div class="flex items-baseline justify-between border-b border-[var(--border-hairline)] pb-2">
                <div>
                  <h2 id={`cat-${cat.id}`} class="font-display text-2xl font-bold text-[var(--text-primary)]">
                    {getLocalizedCategoryLabel(cat, settings.lang)}
                  </h2>
                  <p class="text-xs text-[var(--text-muted)]">
                    {cat.labelVi} · {cat.labelJp} · {cat.labelCn}
                  </p>
                </div>
                <span class="font-mono-meta text-xs text-[var(--text-muted)]">
                  {cat.groups.reduce((acc, g) => acc + g.chapters.length, 0)} chapters
                </span>
              </div>

              <div class="space-y-6">
                {cat.groups.map((grp) => (
                  <div key={grp.id} class="space-y-3">
                    <h3 class="font-mono-meta text-xs font-semibold tracking-wider text-[var(--accent-brass)] uppercase">
                      {getLocalizedGroupTitle(grp, settings.lang)}
                    </h3>
                    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                      {grp.chapters.map((ch) => (
                        <ChapterCard
                          key={ch.id}
                          chapter={ch}
                          categoryLabel={getLocalizedCategoryLabel(cat, settings.lang)}
                          speakersMap={speakers}
                          viStatus={viStatus}
                          onNavigate={onNavigate}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
