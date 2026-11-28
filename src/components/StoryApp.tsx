import { useEffect, useState } from 'preact/hooks';
import { useStore } from '@nanostores/preact';
import {
  fetchNameVariants,
  fetchSpeakers,
  fetchStoryIndex,
  fetchViStatus,
} from '../lib/dataClient';
import {
  $isSyncOpen,
  $syncToast,
  handleUrlSyncHashIfPresent,
  hydrateUserStores,
} from '../stores/appStore';
import type { NameVariants, Speaker, StoryIndex, ViStatusData } from '../types/story';
import { HomeView } from './HomeView';
import { Navbar } from './Navbar';
import { Reader } from './Reader';
import { SettingsModal } from './SettingsModal';
import { Sidebar } from './Sidebar';
import { SpeakerView } from './SpeakerView';
import { SyncModal } from './SyncModal';
import { TranslationView } from './TranslationView';

interface RouteState {
  kind: 'home' | 'chapter' | 'speaker' | 'translation' | 'sync';
  id?: string;
  path: string;
}

function parseLocation(): RouteState {
  if (typeof window === 'undefined') {
    return { kind: 'home', path: '/' };
  }
  const url = new URL(window.location.href);
  const path = url.pathname;
  const qChapter = url.searchParams.get('chapter');
  if (qChapter) {
    return { kind: 'chapter', id: qChapter, path };
  }
  const chMatch = path.match(/^\/chapter\/([^/]+)\/?$/);
  if (chMatch) {
    return { kind: 'chapter', id: decodeURIComponent(chMatch[1]), path };
  }
  const spMatch = path.match(/^\/speaker\/([^/]+)\/?$/);
  if (spMatch) {
    return { kind: 'speaker', id: decodeURIComponent(spMatch[1]), path };
  }
  if (/^\/speaker\/?$/.test(path)) {
    return { kind: 'speaker', path };
  }
  if (/^\/translation(\/.*)?$/.test(path)) {
    return { kind: 'translation', path: '/translation/' };
  }
  if (/^\/sync(\/.*)?$/.test(path)) {
    return { kind: 'sync', path: '/sync/' };
  }
  return { kind: 'home', path: '/' };
}

interface StoryAppProps {
  initialKind?: 'home' | 'chapter' | 'speaker' | 'translation' | 'sync';
}

export function StoryApp({ initialKind = 'home' }: StoryAppProps) {
  const syncToast = useStore($syncToast);
  const [route, setRoute] = useState<RouteState>({
    kind: initialKind,
    path: initialKind === 'home' ? '/' : `/${initialKind}/`,
  });
  const [index, setIndex] = useState<StoryIndex | null>(null);
  const [speakers, setSpeakers] = useState<Record<string, Speaker> | null>(null);
  const [variants, setVariants] = useState<NameVariants | null>(null);
  const [viStatus, setViStatus] = useState<ViStatusData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    hydrateUserStores();
    const syncResult = handleUrlSyncHashIfPresent();
    if (syncResult.restored) {
      $syncToast.set(
        `Đã khôi phục cài đặt và ${syncResult.chapterCount} chương từ liên kết đồng bộ!`
      );
      if (syncResult.resumePath) {
        window.history.replaceState({}, '', syncResult.resumePath);
      } else {
        window.history.replaceState({}, '', '/');
      }
      setTimeout(() => $syncToast.set(null), 6000);
    } else if (/^\/sync(\/.*)?$/.test(window.location.pathname)) {
      $isSyncOpen.set(true);
    }
    setRoute(parseLocation());
    const onPop = () => setRoute(parseLocation());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    Promise.all([fetchStoryIndex(), fetchSpeakers(), fetchNameVariants(), fetchViStatus()])
      .then(([idx, spk, vars, vstat]) => {
        setIndex(idx);
        setSpeakers(spk);
        setVariants(vars);
        setViStatus(vstat);
      })
      .catch((err) => {
        setLoadError(err instanceof Error ? err.message : 'Failed to load wiki-data');
      });
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const base = 'Reverse: 1999 Story Archive';
    if (route.kind === 'chapter' && route.id) {
      let chTitle = `#${route.id}`;
      if (index) {
        for (const cat of index.categories) {
          for (const grp of cat.groups) {
            const found = grp.chapters.find((c) => c.id === route.id);
            if (found) {
              chTitle = `${found.title} (#${found.id})`;
              break;
            }
          }
        }
      }
      document.title = `${chTitle} — ${base}`;
    } else if (route.kind === 'speaker') {
      const spName = route.id && speakers?.[route.id]?.name;
      document.title = spName ? `${spName} — Speakers — ${base}` : `Speakers — ${base}`;
    } else if (route.kind === 'translation') {
      document.title = `Tiến Độ Dịch Tiếng Việt & Từ Điển — ${base}`;
    } else if (route.kind === 'sync') {
      document.title = `Đồng Bộ Đa Thiết Bị — ${base}`;
    } else {
      document.title = base;
    }
  }, [route.kind, route.id, index, speakers]);

  const navigate = (nextPath: string) => {
    if (typeof window === 'undefined') return;
    if (window.location.pathname + window.location.search !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setRoute(parseLocation());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div class="flex min-h-screen flex-col">
      <Navbar currentPath={route.path} onNavigate={navigate} />

      {syncToast && (
        <div class="mx-auto mt-3 w-full max-w-3xl px-3 sm:px-6">
          <div class="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-medium text-emerald-500">
            <span>{syncToast}</span>
            <button
              type="button"
              onClick={() => $syncToast.set(null)}
              aria-label="Dismiss notification"
              class="rounded px-1.5 py-0.5 hover:bg-emerald-500/20"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      <div class="mx-auto flex w-full max-w-[1440px] 2xl:max-w-[1560px] flex-1 safe-px">
        <Sidebar
          index={index}
          speakers={speakers}
          viStatus={viStatus}
          activeChapterId={route.kind === 'chapter' ? route.id : undefined}
          onNavigate={navigate}
        />

        <main class="min-w-0 flex-1 px-3 py-5 sm:px-6 lg:px-8">
          {loadError ? (
            <div class="surface-card mx-auto max-w-xl rounded-2xl p-6 text-center">
              <h1 class="font-display text-2xl font-bold text-[var(--accent-crimson)]">
                Could not connect to wiki-data
              </h1>
              <p class="mt-2 text-xs text-[var(--text-secondary)]">{loadError}</p>
            </div>
          ) : route.kind === 'chapter' ? (
            route.id ? (
              <Reader
                chapterId={route.id}
                index={index}
                speakers={speakers}
                variants={variants}
                viStatus={viStatus}
                onNavigate={navigate}
              />
            ) : (
              <div class="mx-auto max-w-3xl space-y-4 py-8">
                <div class="h-28 animate-pulse rounded-2xl bg-[var(--bg-elevated)]" />
                <div class="h-64 animate-pulse rounded-2xl bg-[var(--bg-elevated)]" />
              </div>
            )
          ) : route.kind === 'speaker' ? (
            <SpeakerView
              speakerId={route.id}
              index={index}
              speakers={speakers}
              viStatus={viStatus}
              onNavigate={navigate}
            />
          ) : route.kind === 'translation' ? (
            <TranslationView
              index={index}
              viStatus={viStatus}
              variants={variants}
              onNavigate={navigate}
            />
          ) : (
            <HomeView index={index} speakers={speakers} viStatus={viStatus} onNavigate={navigate} />
          )}
        </main>
      </div>

      <footer class="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] text-center text-xs text-[var(--text-muted)]">
        <p>
          Non-commercial fan story archive · Text normalized from{' '}
          <a
            href="https://github.com/VioletWilde/Reverse1999-Story-Compendium"
            target="_blank"
            rel="noreferrer"
            class="text-[var(--accent-brass)] hover:underline"
          >
            VioletWilde/Reverse1999-Story-Compendium
          </a>{' '}
          · <em>Reverse: 1999</em> belongs to Bluepoch.
        </p>
      </footer>

      <SettingsModal />
      <SyncModal onNavigate={navigate} />
    </div>
  );
}
