import { useEffect } from 'preact/hooks';
import { useStore } from '@nanostores/preact';
import {
  $isSettingsOpen,
  $isSyncOpen,
  $settings,
  clearReadingProgress,
  LANG_LABELS,
  resetSettings,
  updateSetting,
  type FontSizeMode,
  type McGender,
  type ReaderMode,
  type SubLangMode,
} from '../stores/appStore';
import type { LangCode } from '../types/story';

const LANGS: LangCode[] = ['en', 'ja', 'ko', 'zh-CN', 'zh-TW', 'vi'];

export function SettingsModal() {
  const open = useStore($isSettingsOpen);
  const settings = useStore($settings);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') $isSettingsOpen.set(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) return null;

  return (
    <div
      class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 safe-pb"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div
        class="fixed inset-0 bg-black/65 backdrop-blur-xs"
        onClick={() => $isSettingsOpen.set(false)}
      />

      <div class="surface-card brass-frame relative z-10 w-full max-w-lg rounded-2xl p-4 sm:p-6">
        <div class="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
          <div>
            <h2 id="settings-modal-title" class="font-display text-2xl font-bold text-[var(--text-primary)]">
              Reader Settings
            </h2>
            <p class="text-xs text-[var(--text-muted)]">
              Saved automatically in your browser (localStorage).
            </p>
          </div>
          <button
            type="button"
            onClick={() => $isSettingsOpen.set(false)}
            aria-label="Close settings"
            class="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
          >
            ✕
          </button>
        </div>

        <div class="mt-4 max-h-[70vh] space-y-5 overflow-y-auto pr-1">
          {/* Language + Bilingual Sub-line */}
          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="setting-lang" class="block text-xs font-semibold tracking-wide text-[var(--text-secondary)] uppercase">
                Story Language
              </label>
              <select
                id="setting-lang"
                value={settings.lang}
                onChange={(e) => updateSetting('lang', (e.target as HTMLSelectElement).value as LangCode)}
                class="mt-1.5 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                {LANGS.map((l) => (
                  <option key={l} value={l}>
                    {LANG_LABELS[l].name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="setting-sub-lang" class="block text-xs font-semibold tracking-wide text-[var(--text-secondary)] uppercase">
                Bilingual Sub-line
              </label>
              <select
                id="setting-sub-lang"
                value={settings.subLang}
                onChange={(e) => updateSetting('subLang', (e.target as HTMLSelectElement).value as SubLangMode)}
                class="mt-1.5 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                <option value="off">Off (Single language)</option>
                {LANGS.map((l) => (
                  <option key={l} value={l}>
                    {LANG_LABELS[l].name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* MC Name + Gender */}
          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="setting-mc-name" class="block text-xs font-semibold tracking-wide text-[var(--text-secondary)] uppercase">
                MC Name (Timekeeper)
              </label>
              <input
                id="setting-mc-name"
                type="text"
                value={settings.mcName}
                maxLength={32}
                placeholder="Vertin"
                onInput={(e) => updateSetting('mcName', (e.target as HTMLInputElement).value)}
                class="mt-1.5 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label htmlFor="setting-mc-gender" class="block text-xs font-semibold tracking-wide text-[var(--text-secondary)] uppercase">
                MC Gender / Pronouns
              </label>
              <select
                id="setting-mc-gender"
                value={settings.mcGender}
                onChange={(e) => updateSetting('mcGender', (e.target as HTMLSelectElement).value as McGender)}
                class="mt-1.5 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                <option value="female">Female (she / her — canon)</option>
                <option value="male">Male (he / him)</option>
                <option value="neutral">Neutral (they / them)</option>
              </select>
            </div>
          </div>

          {/* Proper noun variant */}
          <div>
            <span class="block text-xs font-semibold tracking-wide text-[var(--text-secondary)] uppercase">
              Proper Nouns & Terminology
            </span>
            <div class="mt-1.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => updateSetting('nameVariantMode', 'en')}
                class={`rounded-lg border px-3 py-2 text-xs font-medium transition ${
                  settings.nameVariantMode === 'en'
                    ? 'border-[var(--accent-brass)] bg-[var(--accent-brass-soft)] text-[var(--accent-brass)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                English Original (Vertin, Regulus)
              </button>
              <button
                type="button"
                onClick={() => updateSetting('nameVariantMode', 'hv')}
                class={`rounded-lg border px-3 py-2 text-xs font-medium transition ${
                  settings.nameVariantMode === 'hv'
                    ? 'border-[var(--accent-brass)] bg-[var(--accent-brass-soft)] text-[var(--accent-brass)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                Hán-Việt / Thuật ngữ VI
              </button>
            </div>
          </div>

          {/* Reader Mode */}
          <div>
            <span class="block text-xs font-semibold tracking-wide text-[var(--text-secondary)] uppercase">
              Choice Display Mode
            </span>
            <div class="mt-1.5 grid grid-cols-2 gap-2">
              {([
                ['interactive', 'Interactive Branching (Click → Scene)'],
                ['full', 'Full Compendium Script (Linear)'],
              ] as Array<[ReaderMode, string]>).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => updateSetting('readerMode', mode)}
                  class={`rounded-lg border px-3 py-2 text-xs font-medium transition ${
                    settings.readerMode === mode
                      ? 'border-[var(--accent-brass)] bg-[var(--accent-brass-soft)] text-[var(--accent-brass)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Theme + Font size */}
          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <span class="block text-xs font-semibold tracking-wide text-[var(--text-secondary)] uppercase">
                Theme
              </span>
              <div class="mt-1.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => updateSetting('theme', 'dark')}
                  class={`rounded-lg border px-3 py-2 text-xs font-medium ${
                    settings.theme === 'dark'
                      ? 'border-[var(--accent-brass)] bg-[var(--accent-brass-soft)] text-[var(--accent-brass)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  Dark
                </button>
                <button
                  type="button"
                  onClick={() => updateSetting('theme', 'light')}
                  class={`rounded-lg border px-3 py-2 text-xs font-medium ${
                    settings.theme === 'light'
                      ? 'border-[var(--accent-brass)] bg-[var(--accent-brass-soft)] text-[var(--accent-brass)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  Light
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="setting-font" class="block text-xs font-semibold tracking-wide text-[var(--text-secondary)] uppercase">
                Text Size
              </label>
              <select
                id="setting-font"
                value={settings.fontSize}
                onChange={(e) => updateSetting('fontSize', (e.target as HTMLSelectElement).value as FontSizeMode)}
                class="mt-1.5 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                <option value="compact">Compact</option>
                <option value="comfortable">Comfortable</option>
                <option value="large">Large</option>
              </select>
            </div>
          </div>
        </div>

        <div class="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-4">
          <div class="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                $isSettingsOpen.set(false);
                $isSyncOpen.set(true);
              }}
              class="rounded-lg border border-[var(--border-brass)] bg-[var(--accent-brass-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-brass)]"
            >
              Sync / Backup
            </button>
            <button
              type="button"
              onClick={resetSettings}
              class="rounded-lg border border-[var(--border-hairline)] px-3 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              Reset settings
            </button>
            <button
              type="button"
              onClick={clearReadingProgress}
              class="rounded-lg border border-[var(--border-hairline)] px-3 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--accent-crimson)]"
            >
              Clear bookmarks
            </button>
          </div>
          <button
            type="button"
            onClick={() => $isSettingsOpen.set(false)}
            class="rounded-lg bg-[var(--accent-brass)] px-4 py-1.5 text-xs font-semibold text-[#121110]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
