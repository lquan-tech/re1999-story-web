import { useStore } from '@nanostores/preact';
import {
  $isSettingsOpen,
  $isSidebarOpen,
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
    <header class="sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/92 backdrop-blur-md">
      <div class="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-5">
        <div class="flex items-center gap-2 sm:gap-3">
          {showSidebarToggle && (
            <button
              type="button"
              onClick={() => $isSidebarOpen.set(!sidebarOpen)}
              aria-label={sidebarOpen ? 'Close chapter explorer' : 'Open chapter explorer'}
              aria-expanded={sidebarOpen}
              class="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-primary)] transition hover:border-[var(--accent-brass)] lg:hidden"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M4 6h16M4 12h16M4 18h16" stroke-linecap="round" />
              </svg>
            </button>
          )}

          <a
            href="/"
            onClick={(e) => handleLink(e, '/')}
            class="group flex items-center gap-2.5 text-[var(--text-primary)] no-underline"
          >
            <span class="flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border-brass)] bg-[var(--accent-brass-soft)] font-display text-sm font-bold text-[var(--accent-brass)]">
              99
            </span>
            <span class="flex flex-col leading-tight">
              <span class="font-display text-base font-bold tracking-wide sm:text-lg">
                Reverse: 1999
              </span>
              <span class="font-mono-meta hidden text-[10px] tracking-widest text-[var(--text-muted)] uppercase sm:block">
                Story Archive
              </span>
            </span>
          </a>

          <nav aria-label="Primary navigation" class="ml-2 hidden items-center gap-1 md:flex">
            <a
              href="/"
              onClick={(e) => handleLink(e, '/')}
              class={`rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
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
              class={`rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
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
              class={`rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                currentPath.startsWith('/translation')
                  ? 'bg-[var(--accent-brass-soft)] text-[var(--accent-brass)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              VI Translation
            </a>
          </nav>
        </div>

        <div class="flex items-center gap-1.5 sm:gap-2">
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
            class={`hidden h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition md:inline-flex ${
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

          {/* Settings Modal Trigger */}
          <button
            type="button"
            onClick={() => $isSettingsOpen.set(true)}
            aria-label="Open reader settings"
            title="Settings (MC Name, Gender, Reader Mode)"
            class="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2.5 text-xs font-medium text-[var(--text-secondary)] transition hover:border-[var(--border-brass)] hover:text-[var(--accent-brass)]"
          >
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
            <span class="hidden sm:inline">Settings</span>
          </button>
        </div>
      </div>
    </header>
  );
}
