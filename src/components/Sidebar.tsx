import { useEffect, useMemo, useState } from 'preact/hooks';
import { useStore } from '@nanostores/preact';
import {
  chapterMatchesQuery,
  getChapterViBadge,
  getLocalizedCategoryLabel,
  getLocalizedChapterSummary,
  getLocalizedGroupTitle,
} from '../lib/dataClient';
import { $isSidebarOpen, $settings } from '../stores/appStore';
import type { Speaker, StoryIndex, ViStatusData } from '../types/story';

interface SidebarProps {
  index: StoryIndex | null;
  speakers?: Record<string, Speaker> | null;
  viStatus?: ViStatusData | null;
  activeChapterId?: string;
  onNavigate?: (path: string) => void;
}

export function Sidebar({ index, speakers, viStatus, activeChapterId, onNavigate }: SidebarProps) {
  const settings = useStore($settings);
  const isOpen = useStore($isSidebarOpen);
  const [query, setQuery] = useState('');
  const [expandedCats, setExpandedCats] = useState<Record<string, boolean>>({
    mainline: true,
    activity: true,
  });

  useEffect(() => {
    if (!index || !activeChapterId) return;
    for (const cat of index.categories) {
      if (cat.groups.some((g) => g.chapters.some((c) => c.id === activeChapterId))) {
        setExpandedCats((prev) => ({ ...prev, [cat.id]: true }));
        break;
      }
    }
  }, [index, activeChapterId]);

  const trimmed = query.trim().toLowerCase();

  const filteredCategories = useMemo(() => {
    if (!index) return [];
    if (!trimmed) return index.categories;
    return index.categories
      .map((cat) => {
        const groups = cat.groups
          .map((grp) => {
            const chapters = grp.chapters.filter((ch) => chapterMatchesQuery(ch, trimmed, speakers));
            return { ...grp, chapters };
          })
          .filter((g) => g.chapters.length > 0);
        return { ...cat, groups };
      })
      .filter((c) => c.groups.length > 0);
  }, [index, trimmed, speakers]);

  const toggleCat = (id: string) => {
    setExpandedCats((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleNav = (e: Event, path: string) => {
    $isSidebarOpen.set(false);
    if (onNavigate) {
      e.preventDefault();
      onNavigate(path);
    }
  };

  const sidebarContent = (
    <div class="flex h-full flex-col bg-[var(--bg-surface)]">
      <div class="border-b border-[var(--border-hairline)] p-3">
        <div class="flex items-center justify-between lg:hidden">
          <span class="font-display text-sm font-semibold tracking-wide text-[var(--accent-brass)]">
            Chapter Explorer
          </span>
          <button
            type="button"
            onClick={() => $isSidebarOpen.set(false)}
            aria-label="Close sidebar"
            class="rounded-md p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            ✕
          </button>
        </div>
        <label htmlFor="sidebar-search" class="sr-only">
          Filter chapters in sidebar
        </label>
        <div class="relative mt-2 lg:mt-0">
          <input
            id="sidebar-search"
            type="search"
            value={query}
            onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
            placeholder="Filter chapters, IDs, synopsis..."
            class="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] py-1.5 pr-3 pl-8 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
          <svg
            class="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-[var(--text-muted)]"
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

      <nav aria-label="Chapter directory" class="flex-1 overflow-y-auto p-2.5">
        {!index ? (
          <div class="space-y-2 p-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} class="h-8 animate-pulse rounded bg-[var(--bg-elevated)]" />
            ))}
          </div>
        ) : filteredCategories.length === 0 ? (
          <p class="px-2 py-6 text-center text-xs text-[var(--text-muted)]">
            No matching chapters found.
          </p>
        ) : (
          <div class="space-y-2">
            {filteredCategories.map((cat) => {
              const isExpanded = trimmed ? true : !!expandedCats[cat.id];
              return (
                <div key={cat.id} class="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)]/60">
                  <button
                    type="button"
                    onClick={() => toggleCat(cat.id)}
                    aria-expanded={isExpanded}
                    class="flex w-full items-center justify-between px-3 py-2 text-left text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--accent-brass)]"
                  >
                    <span>{getLocalizedCategoryLabel(cat, settings.lang)}</span>
                    <span class="font-mono-meta text-[10px] text-[var(--text-muted)]">
                      {cat.groups.reduce((acc, g) => acc + g.chapters.length, 0)} {isExpanded ? '▾' : '▸'}
                    </span>
                  </button>

                  {isExpanded && (
                    <div class="space-y-2 border-t border-[var(--border-hairline)] px-2 py-2">
                      {cat.groups.map((grp) => (
                        <div key={grp.id}>
                          <div class="px-1.5 py-1 text-[10px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
                            {getLocalizedGroupTitle(grp, settings.lang)}
                          </div>
                          <ul class="space-y-0.5">
                            {grp.chapters.map((ch) => {
                              const loc = getLocalizedChapterSummary(ch, settings.lang);
                              const active = ch.id === activeChapterId;
                              const viInfo = getChapterViBadge(ch, viStatus);
                              return (
                                <li key={ch.id}>
                                  <a
                                    href={`/chapter/${ch.id}`}
                                    onClick={(e) => handleNav(e, `/chapter/${ch.id}`)}
                                    class={`flex items-start gap-2 rounded-md px-2 py-1.5 text-xs transition ${
                                      active
                                        ? 'bg-[var(--accent-brass-soft)] font-semibold text-[var(--accent-brass)]'
                                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                                    }`}
                                  >
                                    <span class="font-mono-meta mt-0.5 shrink-0 text-[10px] text-[var(--text-muted)]">
                                      {ch.id}
                                    </span>
                                    <span class="line-clamp-2 flex-1 leading-snug">{loc.title}</span>
                                    {viInfo.hasVi && (
                                      <span
                                        title={
                                          viInfo.complete
                                            ? 'Đã dịch 100% (VI)'
                                            : `Đang dịch một phần (VI Partial — ${viInfo.percent}%)`
                                        }
                                        class={`font-mono-meta mt-0.5 shrink-0 rounded px-1 text-[9px] font-bold ${
                                          viInfo.complete
                                            ? 'bg-emerald-500/15 text-emerald-500'
                                            : 'bg-amber-500/15 text-amber-400'
                                        }`}
                                      >
                                        {viInfo.complete ? 'VI 100%' : `${Math.round(viInfo.percent)}%`}
                                      </span>
                                    )}
                                  </a>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </nav>

      <div class="space-y-1.5 border-t border-[var(--border-hairline)] px-3 py-2.5 text-[11px] text-[var(--text-muted)]">
        <a
          href="/translation/"
          onClick={(e) => handleNav(e, '/translation/')}
          class="flex items-center justify-between font-medium text-[var(--text-secondary)] hover:text-[var(--accent-brass)]"
        >
          <span>Tiến Độ Dịch VI &amp; Từ Điển</span>
          <span class="font-mono-meta text-emerald-500">
            {viStatus ? `${viStatus.overallPercent ?? 0}%` : 'VI'} →
          </span>
        </a>
        <a
          href="/speaker/"
          onClick={(e) => handleNav(e, '/speaker/')}
          class="flex items-center justify-between font-medium text-[var(--text-secondary)] hover:text-[var(--accent-brass)]"
        >
          <span>Browse Speakers</span>
          <span class="font-mono-meta">{index?.stats.speakers ?? '—'} →</span>
        </a>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside class="hidden w-72 shrink-0 border-r border-[var(--border-hairline)] lg:block">
        <div class="sticky top-14 h-[calc(100vh-3.5rem)]">{sidebarContent}</div>
      </aside>

      {/* Mobile drawer */}
      {isOpen && (
        <div class="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Chapter explorer">
          <div
            class="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => $isSidebarOpen.set(false)}
          />
          <aside class="relative z-10 h-full w-80 max-w-[85vw] border-r border-[var(--border-hairline)] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
