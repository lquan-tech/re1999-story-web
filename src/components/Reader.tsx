import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useStore } from '@nanostores/preact';
import {
  getChapterViBadge,
  getLocalizedCategoryLabel,
  loadResolvedChapter,
  matchSubLine,
  prefetchChapter,
  type ResolvedChapter,
} from '../lib/dataClient';
import {
  $progress,
  $settings,
  LANG_LABELS,
  saveReadingProgress,
  transformStoryText,
  updateSetting,
  type SubLangMode,
} from '../stores/appStore';
import type {
  CgEntry,
  LangCode,
  NameVariants,
  Speaker,
  StoryChoice,
  StoryIndex,
  StoryScene,
  ViStatusData,
} from '../types/story';
import { CGGallery } from './CGGallery';
import { ChoiceButton } from './ChoiceButton';
import { DialogueLine } from './DialogueLine';
import { VideoPlayer } from './VideoPlayer';

const SUB_LANG_OPTIONS: SubLangMode[] = ['off', 'en', 'ja', 'ko', 'zh-CN', 'zh-TW', 'vi'];

interface ReaderProps {
  chapterId: string;
  index: StoryIndex | null;
  speakers: Record<string, Speaker> | null;
  variants: NameVariants | null;
  viStatus?: ViStatusData | null;
  onNavigate?: (path: string) => void;
}

function getQuerySceneId(): string | null {
  if (typeof window === 'undefined') return null;
  return new URLSearchParams(window.location.search).get('scene');
}

function syncSceneUrl(chapterId: string, sceneId: string): void {
  if (typeof window === 'undefined' || !sceneId) return;
  const targetPath = `/chapter/${encodeURIComponent(chapterId)}`;
  if (!window.location.pathname.startsWith('/chapter/')) return;
  const url = new URL(window.location.href);
  if (url.pathname === targetPath && url.searchParams.get('scene') === sceneId) return;
  url.pathname = targetPath;
  url.searchParams.set('scene', sceneId);
  window.history.replaceState({}, '', `${url.pathname}?${url.searchParams.toString()}`);
}

export function Reader({ chapterId, index, speakers, variants, viStatus, onNavigate }: ReaderProps) {
  const settings = useStore($settings);
  const progress = useStore($progress);

  const [resolved, setResolved] = useState<ResolvedChapter | null>(null);
  const [subResolved, setSubResolved] = useState<ResolvedChapter | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeSceneId, setActiveSceneId] = useState<string>('');
  const [sceneHistory, setSceneHistory] = useState<string[]>([]);
  const [visitedChoices, setVisitedChoices] = useState<Record<string, boolean>>({});
  const [activeTab, setActiveTab] = useState<'read' | 'cg' | 'video'>('read');
  const [activeCg, setActiveCg] = useState<CgEntry | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const prevChapterIdRef = useRef<string | null>(null);
  const activeSceneIdRef = useRef<string>('');
  activeSceneIdRef.current = activeSceneId;

  const preferredViFallback =
    settings.lang === 'vi' && settings.subLang !== 'off' && settings.subLang !== 'vi'
      ? settings.subLang
      : undefined;

  useEffect(() => {
    let cancelled = false;
    const isChapterSwitch = prevChapterIdRef.current !== chapterId;
    prevChapterIdRef.current = chapterId;

    if (isChapterSwitch) {
      setLoading(true);
      setError(null);
      setActiveTab('read');
      setSceneHistory([]);
    }

    loadResolvedChapter(chapterId, settings.lang, preferredViFallback)
      .then((res) => {
        if (cancelled) return;
        setResolved(res);
        const scenes = res.chapter.scenes;

        let targetScene = '';
        if (isChapterSwitch) {
          const urlScene = getQuerySceneId();
          const savedId = progress[chapterId]?.sceneId;
          if (urlScene && scenes.some((s) => s.id === urlScene)) {
            targetScene = urlScene;
          } else if (savedId && scenes.some((s) => s.id === savedId)) {
            targetScene = savedId;
          } else {
            targetScene = scenes[0]?.id || '';
          }
        } else {
          // Language switch inside same chapter: keep current reading scene & scroll
          const curId = activeSceneIdRef.current;
          if (curId && scenes.some((s) => s.id === curId)) {
            targetScene = curId;
          } else {
            const curUnit = curId.split('-')[0];
            const fallbackUnit = scenes.find((s) => s.id === curUnit || s.unitId === curUnit);
            targetScene = fallbackUnit?.id || scenes[0]?.id || '';
          }
        }

        setActiveSceneId(targetScene);
        if (targetScene) {
          syncSceneUrl(chapterId, targetScene);
        }
        setLoading(false);
        prefetchChapter(res.chapter.nextId, settings.lang);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Failed to load chapter');
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [chapterId, settings.lang, preferredViFallback]);

  // Load secondary language data for Bilingual Sub-line Mode
  useEffect(() => {
    const activeLang = resolved?.activeLang;
    if (settings.subLang === 'off' || !activeLang || settings.subLang === activeLang) {
      setSubResolved(null);
      return;
    }
    let cancelled = false;
    loadResolvedChapter(chapterId, settings.subLang)
      .then((res) => {
        if (cancelled) return;
        // Avoid showing duplicate sub-line if subLang fell back to same language as primary
        if (res.activeLang === activeLang && !res.isViPlaceholder) {
          setSubResolved(null);
        } else {
          setSubResolved(res);
        }
      })
      .catch(() => {
        if (!cancelled) setSubResolved(null);
      });
    return () => {
      cancelled = true;
    };
  }, [chapterId, settings.subLang, resolved?.activeLang]);

  const chapter = resolved?.chapter || null;

  const sceneMap = useMemo(() => {
    const m = new Map<string, StoryScene>();
    if (chapter) {
      for (const sc of chapter.scenes) m.set(sc.id, sc);
    }
    return m;
  }, [chapter]);

  const subSceneMap = useMemo(() => {
    const m = new Map<string, StoryScene>();
    if (subResolved?.chapter) {
      for (const sc of subResolved.chapter.scenes) m.set(sc.id, sc);
    }
    return m;
  }, [subResolved]);

  const unitRoots = useMemo(() => {
    if (!chapter) return [];
    return chapter.scenes.filter((s) => s.isUnitRoot && !s.isTrail);
  }, [chapter]);

  const activeScene = sceneMap.get(activeSceneId) || chapter?.scenes[0] || null;
  const activeUnitId = activeScene?.parentUnitId || activeScene?.unitId || '';
  const activeUnitRoot = sceneMap.get(activeUnitId) || activeScene;

  // In full-script mode, gather all scenes belonging to the active unit (or active trail)
  const unitScenesForFullMode = useMemo(() => {
    if (!chapter || !activeScene) return [];
    if (activeScene.isTrail) {
      return chapter.scenes.filter((s) => s.unitId === activeScene.unitId);
    }
    return chapter.scenes.filter((s) => !s.isTrail && s.unitId === activeUnitId);
  }, [chapter, activeScene, activeUnitId]);

  const goToScene = (targetId: string, pushHistory = true) => {
    if (!targetId || !sceneMap.has(targetId)) return;
    if (pushHistory && activeSceneId && activeSceneId !== targetId) {
      setSceneHistory((prev) => [...prev, activeSceneId]);
    }
    setActiveSceneId(targetId);
    saveReadingProgress(chapterId, targetId);
    syncSceneUrl(chapterId, targetId);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSelectChoice = (choice: StoryChoice) => {
    setVisitedChoices((prev) => ({ ...prev, [`${activeSceneId}:${choice.index}`]: true }));
    goToScene(choice.targetSceneId, true);
  };

  const handleBack = () => {
    setSceneHistory((prev) => {
      if (prev.length === 0) return prev;
      const copy = [...prev];
      const last = copy.pop()!;
      setActiveSceneId(last);
      saveReadingProgress(chapterId, last);
      syncSceneUrl(chapterId, last);
      return copy;
    });
  };

  const handleChapterNav = (e: Event, targetId: string | null) => {
    if (!targetId) return;
    if (onNavigate) {
      e.preventDefault();
      onNavigate(`/chapter/${targetId}`);
    }
  };

  const handleCopySceneLink = () => {
    if (typeof window === 'undefined' || !activeScene) return;
    syncSceneUrl(chapterId, activeScene.id);
    navigator.clipboard?.writeText(window.location.href).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    }).catch(() => {});
  };

  // Keyboard shortcuts: 1-9 for choices, ArrowLeft/ArrowRight for scene navigation
  useEffect(() => {
    if (!activeScene || activeTab !== 'read') return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (settings.readerMode === 'interactive' && activeScene.choices.length > 0 && /^[1-9]$/.test(e.key)) {
        const idx = Number(e.key);
        const match = activeScene.choices.find((c) => c.index === idx);
        if (match) {
          e.preventDefault();
          handleSelectChoice(match);
        }
      } else if (e.key === 'ArrowRight' && activeScene.choices.length === 0 && activeScene.nextSceneId) {
        e.preventDefault();
        goToScene(activeScene.nextSceneId, true);
      } else if (e.key === 'ArrowLeft' && sceneHistory.length > 0) {
        e.preventDefault();
        handleBack();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeScene, activeTab, settings.readerMode, sceneHistory.length]);

  const categoryLabel = useMemo(() => {
    if (!index || !chapter) return '';
    const cat = index.categories.find((c) => c.id === chapter.categoryId);
    return cat ? getLocalizedCategoryLabel(cat, settings.lang) : chapter.categoryId;
  }, [index, chapter, settings.lang]);

  const chapterSummary = useMemo(() => {
    if (!index || !chapter) return null;
    for (const cat of index.categories) {
      for (const grp of cat.groups) {
        const found = grp.chapters.find((c) => c.id === chapter.id);
        if (found) return found;
      }
    }
    return null;
  }, [index, chapter]);

  const viInfo = useMemo(() => {
    if (resolved?.activeLang === 'vi' && !resolved.isViPlaceholder) {
      const total = resolved.viTotalLines ?? chapter?.lineCount ?? 0;
      const translated = resolved.viTranslatedLines ?? total;
      const pct = resolved.viProgress ?? 100;
      const complete = resolved.isViPartial !== undefined ? !resolved.isViPartial : pct >= 100;
      return { hasVi: true, complete, percent: pct, translatedLines: translated, totalLines: total };
    }
    return chapterSummary ? getChapterViBadge(chapterSummary, viStatus) : null;
  }, [resolved, chapter, chapterSummary, viStatus]);

  const headerLanguages = useMemo(() => {
    if (!chapter) return [];
    const list = [...chapter.languages];
    if (!list.includes('vi')) list.push('vi');
    return list;
  }, [chapter]);

  const activeUnitIndex = unitRoots.findIndex((u) => u.id === activeUnitId);
  const prevUnit = activeUnitIndex > 0 ? unitRoots[activeUnitIndex - 1] : null;
  const nextUnit =
    activeUnitIndex >= 0 && activeUnitIndex + 1 < unitRoots.length
      ? unitRoots[activeUnitIndex + 1]
      : null;

  if (loading) {
    return (
      <div class="mx-auto max-w-3xl space-y-4 py-8">
        <div class="h-28 animate-pulse rounded-2xl bg-[var(--bg-elevated)]" />
        <div class="h-14 animate-pulse rounded-xl bg-[var(--bg-elevated)]" />
        <div class="h-96 animate-pulse rounded-2xl bg-[var(--bg-elevated)]" />
      </div>
    );
  }

  if (error || !chapter || !activeScene) {
    return (
      <div class="mx-auto max-w-xl py-12 text-center">
        <div class="surface-card rounded-2xl p-8">
          <h1 class="font-display text-2xl font-bold text-[var(--accent-crimson)]">
            Chapter could not be loaded
          </h1>
          <p class="mt-2 text-sm text-[var(--text-secondary)]">
            {error || `Chapter "${chapterId}" was not found in wiki-data.`}
          </p>
          <a
            href="/"
            onClick={(e) => {
              if (onNavigate) {
                e.preventDefault();
                onNavigate('/');
              }
            }}
            class="mt-5 inline-flex rounded-lg bg-[var(--accent-brass)] px-4 py-2 text-xs font-semibold text-[#121110]"
          >
            ← Back to Chapter Explorer
          </a>
        </div>
      </div>
    );
  }

  const subActiveScene = subSceneMap.get(activeScene.id) || subSceneMap.get(activeScene.unitId);

  return (
    <article class="mx-auto max-w-3xl pb-16">
      {/* Chapter Dossier Header */}
      <header class="surface-card brass-frame rounded-2xl p-5 sm:p-6">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <a
              href="/"
              onClick={(e) => {
                if (onNavigate) {
                  e.preventDefault();
                  onNavigate('/');
                }
              }}
              class="hover:text-[var(--accent-brass)]"
            >
              {categoryLabel}
            </a>
            <span>/</span>
            <span class="font-mono-meta text-[var(--accent-brass)]">#{chapter.id}</span>
            {viInfo?.hasVi && (
              <span
                class={`font-mono-meta rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                  viInfo.complete
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-500'
                    : 'border-amber-500/40 bg-amber-500/15 text-amber-400'
                }`}
              >
                {viInfo.complete
                  ? 'Đã dịch 100% (VI)'
                  : `Đang dịch một phần (VI Partial — ${viInfo.percent}%)`}
              </span>
            )}
          </div>

          <div class="flex flex-wrap items-center gap-1.5">
            {headerLanguages.map((l) => {
              const isSelected = resolved?.activeLang === l || (l === 'vi' && settings.lang === 'vi');
              return (
                <button
                  key={l}
                  type="button"
                  onClick={() => updateSetting('lang', l as LangCode)}
                  class={`font-mono-meta rounded px-1.5 py-0.5 text-[10px] transition ${
                    isSelected
                      ? 'bg-[var(--accent-brass)] font-bold text-[#121110]'
                      : 'border border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {LANG_LABELS[l as LangCode]?.short || l}
                </button>
              );
            })}
          </div>
        </div>

        <h1 class="font-display mt-3 text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
          {transformStoryText(chapter.title, settings, variants)}
        </h1>

        {chapter.synopsis && (
          <p class="mt-2 whitespace-pre-line text-sm leading-relaxed text-[var(--text-secondary)]">
            {transformStoryText(chapter.synopsis, settings, variants)}
          </p>
        )}

        <div class="font-mono-meta mt-4 flex flex-wrap items-center gap-3 border-t border-[var(--border-hairline)] pt-3 text-[11px] text-[var(--text-muted)]">
          <span>{chapter.storyUnitCount} units</span>
          <span>· {chapter.trailCount} trails</span>
          <span>· {chapter.lineCount.toLocaleString()} lines</span>
          <span>· {chapter.speakers.length} speakers</span>
        </div>
      </header>

      {/* Language / VI Placeholder / Partial Notice */}
      {resolved?.isViPlaceholder && (
        <div class="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-brass)] bg-[var(--accent-brass-soft)] px-4 py-3 text-xs text-[var(--text-primary)]">
          <div>
            <strong class="text-[var(--accent-brass)]">Tiếng Việt (Phase 3 — Đang dịch):</strong>{' '}
            Chương này chưa có bản dịch VI; đang hiển thị văn bản đối chiếu{' '}
            <span class="font-mono-meta font-semibold uppercase">{resolved.activeLang}</span>.
          </div>
          <a
            href="/translation/"
            onClick={(e) => {
              if (onNavigate) {
                e.preventDefault();
                onNavigate('/translation/');
              }
            }}
            class="font-semibold text-[var(--accent-brass)] hover:underline"
          >
            Xem tiến độ dịch →
          </a>
        </div>
      )}

      {!resolved?.isViPlaceholder && resolved?.isViPartial && (
        <div class="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-[var(--text-primary)]">
          <div>
            <strong class="text-amber-400">
              Đang dịch một phần (VI Partial — {resolved.viProgress}% ·{' '}
              {resolved.viTranslatedLines}/{resolved.viTotalLines} dòng):
            </strong>{' '}
            Các dòng chưa dịch sẽ fallback mượt sang{' '}
            <span class="font-mono-meta font-semibold">[{resolved.fallbackLangLabel || 'EN'}]</span>{' '}
            (hoặc theo ngôn ngữ Sub bạn chọn).
          </div>
          <a
            href="/translation/"
            onClick={(e) => {
              if (onNavigate) {
                e.preventDefault();
                onNavigate('/translation/');
              }
            }}
            class="font-semibold text-amber-400 hover:underline"
          >
            Tiến Độ Dịch &amp; Từ Điển →
          </a>
        </div>
      )}

      {!resolved?.isViPlaceholder && resolved?.isLangFallback && (
        <div class="mt-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-4 py-3 text-xs text-[var(--text-secondary)]">
          Ngôn ngữ <strong>{LANG_LABELS[settings.lang]?.name}</strong> chưa phát hành chương này (chỉ có trên{' '}
          {chapter.languages.join(', ')}). Đang hiển thị bản <strong>{resolved.activeLang}</strong>.
        </div>
      )}

      {/* Controls Bar: Unit selector, Tabs, Bilingual Sub-line, Reader Mode */}
      <div class="mt-4 flex flex-col gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 md:flex-row md:flex-wrap md:items-center md:justify-between">
        <div class="flex w-full min-w-0 flex-1 items-center gap-2 md:w-auto md:min-w-[220px]">
          <label htmlFor="unit-select" class="sr-only">
            Select story unit
          </label>
          <select
            id="unit-select"
            value={activeUnitId}
            onChange={(e) => {
              const id = (e.target as HTMLSelectElement).value;
              setActiveTab('read');
              goToScene(id, true);
            }}
            class="min-h-[34px] w-full min-w-0 flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)]"
          >
            {unitRoots.map((u, idx) => (
              <option key={u.id} value={u.id}>
                {idx + 1}. {u.id} · {u.title}
                {u.trails?.length ? ` (+${u.trails.length} trail)` : ''}
              </option>
            ))}
          </select>
        </div>

        <div class="flex w-full flex-wrap items-center justify-between gap-1.5 md:w-auto md:justify-end">
          <div class="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('read')}
              class={`min-h-[34px] rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                activeTab === 'read'
                  ? 'bg-[var(--accent-brass)] text-[#121110]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              Story
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('cg')}
              class={`min-h-[34px] rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                activeTab === 'cg'
                  ? 'bg-[var(--accent-brass)] text-[#121110]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              CG ({chapter.cgs.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('video')}
              class={`min-h-[34px] rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                activeTab === 'video'
                  ? 'bg-[var(--accent-brass)] text-[#121110]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              Video
            </button>
          </div>

          <div class="flex items-center gap-1.5">
            <label htmlFor="reader-sub-lang" class="sr-only">
              Bilingual sub-line language
            </label>
            <select
              id="reader-sub-lang"
              value={settings.subLang}
              onChange={(e) => updateSetting('subLang', (e.target as HTMLSelectElement).value as SubLangMode)}
              title="Bilingual sub-line language"
              class="min-h-[34px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-brass)]"
            >
              {SUB_LANG_OPTIONS.map((code) => (
                <option key={code} value={code}>
                  {code === 'off' ? 'Sub: Off' : `Sub: ${LANG_LABELS[code].short}`}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() =>
                updateSetting('readerMode', settings.readerMode === 'interactive' ? 'full' : 'interactive')
              }
              title="Switch between Interactive Branching and Full Script view"
              class="inline-flex min-h-[34px] items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-brass)]"
            >
              {settings.readerMode === 'interactive' ? 'Interactive' : 'Full Script'}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      {activeTab === 'cg' && (
        <div class="mt-5">
          <CGGallery
            cgs={chapter.cgs}
            activeCg={activeCg}
            onSelectCg={setActiveCg}
            onJumpToScene={(sid) => {
              setActiveCg(null);
              setActiveTab('read');
              goToScene(sid, true);
            }}
          />
        </div>
      )}

      {activeTab === 'video' && (
        <div class="mt-5">
          <VideoPlayer title={`${chapter.title} — Cutscenes`} videoUrl={null} />
        </div>
      )}

      {activeTab === 'read' && (
        <div class="mt-5 space-y-5">
          {/* Active Scene / Story Unit Card */}
          <section aria-label={activeScene.title} class="surface-card rounded-2xl p-5 sm:p-7">
            <div class="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-hairline)] pb-4">
              <div>
                <div class="flex items-center gap-2">
                  <span class="font-mono-meta rounded bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] text-[var(--accent-brass)]">
                    {activeScene.isTrail ? 'TRAIL' : 'UNIT'} {activeScene.id}
                  </span>
                  {activeScene.isBranch && (
                    <span class="font-mono-meta rounded bg-[var(--accent-crimson)]/15 px-2 py-0.5 text-[10px] text-[var(--accent-crimson)]">
                      Branch #{activeScene.branchIndex ?? ''}
                    </span>
                  )}
                </div>
                <h2 class="font-display mt-1.5 text-2xl font-bold text-[var(--text-primary)]">
                  {transformStoryText(activeScene.title, settings, variants)}
                </h2>
                {activeScene.synopsis && (
                  <p class="mt-1 text-xs italic text-[var(--text-muted)]">
                    {transformStoryText(activeScene.synopsis, settings, variants)}
                  </p>
                )}
              </div>

              <div class="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopySceneLink}
                  title="Copy deep link to this scene"
                  class="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--border-brass)] hover:text-[var(--accent-brass)]"
                >
                  {copiedLink ? 'Copied!' : 'Share link'}
                </button>
                {activeScene.isTrail && activeScene.parentUnitId && (
                  <button
                    type="button"
                    onClick={() => goToScene(activeScene.parentUnitId!, true)}
                    class="rounded-lg border border-[var(--border-brass)] bg-[var(--accent-brass-soft)] px-3 py-1.5 text-xs font-medium text-[var(--accent-brass)]"
                  >
                    ← Return to Unit {activeScene.parentUnitId}
                  </button>
                )}
              </div>
            </div>

            {settings.readerMode === 'interactive' ? (
              <div class="mt-4">
                {activeScene.lines.length === 0 && activeScene.choices.length === 0 ? (
                  <p class="py-6 text-center text-sm italic text-[var(--text-muted)]">
                    This gameplay node has no dialogue transcript in the client archive.
                  </p>
                ) : (
                  <div>
                    {activeScene.lines.map((line, lIdx) => {
                      const subLine = matchSubLine(line, lIdx, subActiveScene);
                      return (
                        <DialogueLine
                          key={line.lineId}
                          line={line}
                          subText={subLine?.text ?? null}
                          speakers={speakers}
                          variants={variants}
                          onSelectImage={(cgId, url, caption) =>
                            setActiveCg({
                              id: cgId,
                              sceneId: activeScene.id,
                              sceneTitle: activeScene.title,
                              url,
                              caption,
                            })
                          }
                          onNavigate={onNavigate}
                        />
                      );
                    })}
                  </div>
                )}

                {/* Choice Branching Buttons */}
                {activeScene.choices.length > 0 && (
                  <div class="mt-6 space-y-2.5 border-t border-[var(--border-hairline)] pt-5">
                    <div class="font-mono-meta text-[11px] font-semibold tracking-wider text-[var(--accent-brass)] uppercase">
                      Select a dialogue response (press 1–{activeScene.choices.length})
                    </div>
                    {activeScene.choices.map((ch) => {
                      const subChoice = subActiveScene?.choices.find((sc) => sc.index === ch.index);
                      return (
                        <ChoiceButton
                          key={`${activeScene.id}-${ch.index}`}
                          choice={ch}
                          displayText={transformStoryText(ch.text, settings, variants)}
                          subText={
                            subChoice && subChoice.text !== ch.text
                              ? transformStoryText(subChoice.text, settings, variants)
                              : null
                          }
                          visited={!!visitedChoices[`${activeScene.id}:${ch.index}`]}
                          onSelect={handleSelectChoice}
                        />
                      );
                    })}
                  </div>
                )}

                {/* Branch Comparison / Continuation Controls */}
                {activeScene.choices.length === 0 && (
                  <div class="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-4">
                    <div class="flex flex-wrap items-center gap-2">
                      {sceneHistory.length > 0 && (
                        <button
                          type="button"
                          onClick={handleBack}
                          class="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-brass)]"
                        >
                          ← Previous Scene
                        </button>
                      )}
                      {activeScene.siblingBranchIds?.map((sibId, idx) => (
                        <button
                          key={sibId}
                          type="button"
                          onClick={() => goToScene(sibId, true)}
                          class="rounded-lg border border-[var(--border-brass)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--accent-brass)] hover:bg-[var(--accent-brass-soft)]"
                        >
                          Compare Branch {idx + 1}
                        </button>
                      ))}
                    </div>

                    {activeScene.nextSceneId && sceneMap.has(activeScene.nextSceneId) && (
                      <button
                        type="button"
                        onClick={() => goToScene(activeScene.nextSceneId!, true)}
                        class="rounded-lg bg-[var(--accent-brass)] px-4 py-2 text-xs font-semibold text-[#121110] transition hover:opacity-90"
                      >
                        Next Scene →
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : (
              /* Full Compendium Script Mode */
              <div class="mt-4 space-y-6">
                {unitScenesForFullMode.map((sc) => {
                  const subSc = subSceneMap.get(sc.id);
                  return (
                    <div key={sc.id} class="space-y-2">
                      {sc.isBranch && (
                        <div class="rounded-lg border border-[var(--border-brass)] bg-[var(--bg-choice)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-brass)]">
                          Choice {sc.branchIndex ? `${sc.branchIndex}: ` : ''}
                          {sc.branchLabel ? transformStoryText(sc.branchLabel, settings, variants) : sc.title}
                        </div>
                      )}
                      {sc.lines.map((line, lIdx) => {
                        const subLine = matchSubLine(line, lIdx, subSc);
                        return (
                          <DialogueLine
                            key={line.lineId}
                            line={line}
                            subText={subLine?.text ?? null}
                            speakers={speakers}
                            variants={variants}
                            onSelectImage={(cgId, url, caption) =>
                              setActiveCg({ id: cgId, sceneId: sc.id, sceneTitle: sc.title, url, caption })
                            }
                            onNavigate={onNavigate}
                          />
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Attached Trails for the active Story Unit */}
          {activeUnitRoot?.trails && activeUnitRoot.trails.length > 0 && (
            <section class="surface-card rounded-2xl p-5" aria-label="Story Unit Trails">
              <div class="flex items-center justify-between">
                <h3 class="font-display text-xl font-bold text-[var(--text-primary)]">
                  Trails in this Unit ({activeUnitRoot.trails.length})
                </h3>
                <span class="font-mono-meta text-[11px] text-[var(--text-muted)]">Side discoveries</span>
              </div>
              <div class="mt-3 grid gap-2.5 sm:grid-cols-2">
                {activeUnitRoot.trails.map((tr) => {
                  const isCurrentTrail = activeScene.id === tr.sceneId || activeScene.unitId === tr.sceneId;
                  return (
                    <button
                      key={tr.sceneId}
                      type="button"
                      onClick={() => goToScene(tr.sceneId, true)}
                      class={`rounded-xl border p-3 text-left transition ${
                        isCurrentTrail
                          ? 'border-[var(--accent-brass)] bg-[var(--accent-brass-soft)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-brass)]'
                      }`}
                    >
                      <div class="font-mono-meta text-[10px] text-[var(--accent-brass)]">
                        ELEMENT {tr.elementId} {tr.action ? `· ${tr.action}` : ''}
                      </div>
                      <div class="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">
                        {transformStoryText(tr.title, settings, variants)}
                      </div>
                      {tr.description && (
                        <div class="mt-1 line-clamp-2 text-xs text-[var(--text-muted)]">
                          {transformStoryText(tr.description, settings, variants)}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Unit & Chapter Footer Navigation */}
          <footer class="flex flex-col gap-2.5 pt-2 sm:flex-row sm:items-center sm:justify-between">
            <div class="flex min-w-0 items-center gap-2">
              {prevUnit ? (
                <button
                  type="button"
                  onClick={() => goToScene(prevUnit.id, true)}
                  class="max-w-full truncate rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-brass)] sm:max-w-xs"
                >
                  ← Prev Unit: {prevUnit.title}
                </button>
              ) : chapter.prevId ? (
                <a
                  href={`/chapter/${chapter.prevId}`}
                  onClick={(e) => handleChapterNav(e, chapter.prevId)}
                  class="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-brass)]"
                >
                  ← Previous Chapter #{chapter.prevId}
                </a>
              ) : (
                <span />
              )}
            </div>

            <div class="flex min-w-0 items-center justify-end gap-2">
              {nextUnit ? (
                <button
                  type="button"
                  onClick={() => goToScene(nextUnit.id, true)}
                  class="max-w-full truncate rounded-lg border border-[var(--border-brass)] bg-[var(--accent-brass-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-brass)] sm:max-w-xs"
                >
                  Next Unit: {nextUnit.title} →
                </button>
              ) : chapter.nextId ? (
                <a
                  href={`/chapter/${chapter.nextId}`}
                  onClick={(e) => handleChapterNav(e, chapter.nextId)}
                  class="rounded-lg bg-[var(--accent-brass)] px-4 py-2 text-xs font-semibold text-[#121110]"
                >
                  Next Chapter #{chapter.nextId} →
                </a>
              ) : null}
            </div>
          </footer>
        </div>
      )}

      {/* Lightbox when clicking an inline CG inside dialogue */}
      {activeTab === 'read' && activeCg && (
        <CGGallery
          cgs={chapter.cgs}
          activeCg={activeCg}
          onSelectCg={setActiveCg}
        />
      )}
    </article>
  );
}
