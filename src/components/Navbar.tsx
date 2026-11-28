import { useStore } from '@nanostores/preact';
import {
  $isSettingsOpen,
  $isSidebarOpen,
  $isSyncOpen,
  $settings,
  LANG_LABELS,
  updateSetting,
} from '../stores/appStore';
import type { LangCode } from '../types/story';

const LANG_ORDER: LangCode[] = ['en', 'ja', 'ko', 'zh-CN', 'zh-TW', 'vi'];

interface NavbarProps {
  currentPath?: string;
  onNavigate?: (path: string) => void;
  showSidebarToggle?: boolean;
}

export function Navbar({ currentPath = '/', onNavigate, showSidebarToggle = true }: NavbarProps) {
  const settings = useStore($settings);
  const sidebarOpen = useStore($isSidebarOpen);

  const handleLink = (e: Event, path: string) => {
    if (onNavigate) {
      e.preventDefault();
      onNavigate(path);
    }
  };

  return (
    <header class="sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/92 backdrop-blur-md safe-pt safe-px">
      <div class="mx-auto flex h-14 max-w-[1440px] 2xl:max-w-[1560px] items-center justify-between gap-1.5 px-2.5 sm:px-5">
        <div class="flex min-w-0 items-center gap-1.5 sm:gap-3">
          {showSidebarToggle && (
            <button
              type="button"
              onClick={() => $isSidebarOpen.set(!sidebarOpen)}
              aria-label={sidebarOpen ? 'Close chapter explorer' : 'Open chapter explorer'}
              aria-expanded={sidebarOpen}
              class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-primary)] transition hover:border-[var(--accent-brass)] lg:hidden"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M4 6h16M4 12h16M4 18h16" stroke-linecap="round" />
              </svg>
            </button>
          )}

          <a
            href="/"
            onClick={(e) => handleLink(e, '/')}
            class="group flex shrink-0 items-center gap-2 text-[var(--text-primary)] no-underline sm:gap-2.5"
          >
            <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--border-brass)] bg-[var(--accent-brass-soft)] font-display text-sm font-bold text-[var(--accent-brass)]">
              99
            </span>
            <span class="flex flex-col leading-tight">
              <span class="font-display whitespace-nowrap text-base font-bold tracking-wide sm:text-lg">
                Reverse: 1999
              </span>
              <span class="font-mono-meta hidden whitespace-nowrap text-[10px] tracking-widest text-[var(--text-muted)] uppercase xl:block">
                Story Archive
              </span>
            </span>
          </a>

          <nav aria-label="Primary navigation" class="ml-2 hidden shrink-0 items-center gap-1 lg:flex">
            <a
              href="/"
              onClick={(e) => handleLink(e, '/')}
              class={`whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                currentPath === '/'
                  ? 'bg-[var(--accent-brass-soft)] text-[var(--accent-brass)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Chapters
            </a>
            <a
              href="/speaker/"
              onClick={(e) => handleLink(e, '/speaker/')}
              class={`whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                currentPath.startsWith('/speaker')
                  ? 'bg-[var(--accent-brass-soft)] text-[var(--accent-brass)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Speakers
            </a>
            <a
              href="/translation/"
              onClick={(e) => handleLink(e, '/translation/')}
              class={`whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                currentPath.startsWith('/translation')
                  ? 'bg-[var(--accent-brass-soft)] text-[var(--accent-brass)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              VI Translation
            </a>
          </nav>
        </div>

        <div class="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Language Switcher */}
          <div class="hidden items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5 sm:flex" role="group" aria-label="Story language">
            {LANG_ORDER.map((code) => {
              const active = settings.lang === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => updateSetting('lang', code)}
                  title={LANG_LABELS[code].name}
                  class={`rounded-md px-2 py-1 text-xs font-medium transition ${
                    active
                      ? 'bg-[var(--accent-brass)] text-[#121110] shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {LANG_LABELS[code].short}
                </button>
              );
            })}
          </div>

          {/* Mobile compact language select */}
          <label class="sr-only" htmlFor="mobile-lang-select">
            Story language
          </label>
          <select
            id="mobile-lang-select"
            value={settings.lang}
            onChange={(e) => updateSetting('lang', (e.target as HTMLSelectElement).value as LangCode)}
            class="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2 text-xs font-medium text-[var(--text-primary)] sm:hidden"
          >
            {LANG_ORDER.map((code) => (
              <option key={code} value={code}>
                {LANG_LABELS[code].short}
              </option>
            ))}
          </select>

          {/* Proper noun EN <-> Hán-Việt toggle */}
          <button
            type="button"
            onClick={() => updateSetting('nameVariantMode', settings.nameVariantMode === 'en' ? 'hv' : 'en')}
            title="Toggle proper noun display: Original EN vs Hán-Việt"
            aria-pressed={settings.nameVariantMode === 'hv'}
            class={`hidden h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition lg:inline-flex ${
              settings.nameVariantMode === 'hv'
                ? 'border-[var(--accent-brass)] bg-[var(--accent-brass-soft)] text-[var(--accent-brass)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-brass)]'
            }`}
          >
            <span>{settings.nameVariantMode === 'hv' ? 'Hán-Việt' : 'EN Names'}</span>
          </button>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={() => updateSetting('theme', settings.theme === 'dark' ? 'light' : 'dark')}
            aria-label={settings.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={settings.theme === 'dark' ? 'Light mode (Archival Vellum)' : 'Dark mode (Suitcase Obsidian)'}
            class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] transition hover:border-[var(--border-brass)] hover:text-[var(--accent-brass)]"
          >
            {settings.theme === 'dark' ? (
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41" stroke-linecap="round" />
              </svg>
            ) : (
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            )}
          </button>

          {/* Cross-Device Sync Trigger */}
          <button
            type="button"
            onClick={() => $isSyncOpen.set(true)}
            aria-label="Cross-device sync"
            title="Đồng bộ tiến độ đọc (QR / Cloud Sync)"
            class="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2 text-xs font-medium text-[var(--text-secondary)] transition hover:border-[var(--border-brass)] hover:text-[var(--accent-brass)] sm:px-2.5"
          >
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" stroke-linecap="round" stroke-linejoin="round" />
              <path d="M3 3v5h5" stroke-linecap="round" stroke-linejoin="round" />
              <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" stroke-linecap="round" stroke-linejoin="round" />
              <path d="M16 16h5v5" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            <span class="hidden sm:inline">Sync</span>
          </button>

          {/* Settings Modal Trigger */}
          <button
            type="button"
            onClick={() => $isSettingsOpen.set(true)}
            aria-label="Open reader settings"
            title="Settings (MC Name, Gender, Reader Mode)"
            class="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2 text-xs font-medium text-[var(--text-secondary)] transition hover:border-[var(--border-brass)] hover:text-[var(--accent-brass)] sm:px-2.5"
          >
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
            <span class="hidden sm:inline">Settings</span>
          </button>
        </div>
      </div>

      {/* Compact Mobile/Tablet Navigation Strip (360px - 1023px) */}
      <nav
        aria-label="Mobile navigation"
        class="no-scrollbar flex items-center justify-between gap-1 overflow-x-auto border-t border-[var(--border-hairline)] px-2.5 py-1.5 lg:hidden"
      >
        <div class="flex items-center gap-1">
          <a
            href="/"
            onClick={(e) => handleLink(e, '/')}
            class={`shrink-0 rounded-md px-2 py-1 text-[11px] font-medium transition ${
              currentPath === '/'
                ? 'bg-[var(--accent-brass-soft)] text-[var(--accent-brass)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Chapters
          </a>
          <a
            href="/speaker/"
            onClick={(e) => handleLink(e, '/speaker/')}
            class={`shrink-0 rounded-md px-2 py-1 text-[11px] font-medium transition ${
              currentPath.startsWith('/speaker')
                ? 'bg-[var(--accent-brass-soft)] text-[var(--accent-brass)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Speakers
          </a>
          <a
            href="/translation/"
            onClick={(e) => handleLink(e, '/translation/')}
            class={`shrink-0 rounded-md px-2 py-1 text-[11px] font-medium transition ${
              currentPath.startsWith('/translation')
                ? 'bg-[var(--accent-brass-soft)] text-[var(--accent-brass)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            VI Progress
          </a>
        </div>
        <button
          type="button"
          onClick={() => updateSetting('nameVariantMode', settings.nameVariantMode === 'en' ? 'hv' : 'en')}
          class={`shrink-0 rounded-md border px-2 py-1 text-[11px] font-medium ${
            settings.nameVariantMode === 'hv'
              ? 'border-[var(--accent-brass)] bg-[var(--accent-brass-soft)] text-[var(--accent-brass)]'
              : 'border-[var(--border-hairline)] text-[var(--text-muted)]'
          }`}
        >
          {settings.nameVariantMode === 'hv' ? 'Hán-Việt' : 'EN Names'}
        </button>
      </nav>
    </header>
  );
}
