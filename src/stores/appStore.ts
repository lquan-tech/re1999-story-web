import { atom } from 'nanostores';
import type { LangCode, NameVariants } from '../types/story';

export type McGender = 'female' | 'male' | 'neutral';
export type NameVariantMode = 'en' | 'hv';
export type ReaderMode = 'interactive' | 'full';
export type ThemeMode = 'dark' | 'light';
export type FontSizeMode = 'compact' | 'comfortable' | 'large';

export interface UserSettings {
  lang: LangCode;
  theme: ThemeMode;
  mcName: string;
  mcGender: McGender;
  nameVariantMode: NameVariantMode;
  readerMode: ReaderMode;
  fontSize: FontSizeMode;
}

const SETTINGS_KEY = 're1999_settings_v1';
const PROGRESS_KEY = 're1999_progress_v1';

const DEFAULT_SETTINGS: UserSettings = {
  lang: 'en',
  theme: 'dark',
  mcName: 'Vertin',
  mcGender: 'female',
  nameVariantMode: 'en',
  readerMode: 'interactive',
  fontSize: 'comfortable',
};

function loadInitialSettings(): UserSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadInitialProgress(): Record<string, { sceneId: string; updatedAt: number }> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export const $settings = atom<UserSettings>(DEFAULT_SETTINGS);
export const $progress = atom<Record<string, { sceneId: string; updatedAt: number }>>({});
export const $isSettingsOpen = atom<boolean>(false);
export const $isSidebarOpen = atom<boolean>(false);

/** Hydrate persisted settings and reading progress after mount to avoid SSR hydration mismatches. */
export function hydrateUserStores(): void {
  if (typeof window === 'undefined') return;
  const loaded = loadInitialSettings();
  $settings.set(loaded);
  document.documentElement.classList.toggle('dark', loaded.theme === 'dark');
  $progress.set(loadInitialProgress());
}

function persistSettings(next: UserSettings): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    document.documentElement.classList.toggle('dark', next.theme === 'dark');
  } catch {
    // ignore storage quota errors
  }
}

export function updateSetting<K extends keyof UserSettings>(key: K, value: UserSettings[K]): void {
  const next = { ...$settings.get(), [key]: value };
  $settings.set(next);
  persistSettings(next);
}

export function resetSettings(): void {
  $settings.set(DEFAULT_SETTINGS);
  persistSettings(DEFAULT_SETTINGS);
}

export function saveReadingProgress(chapterId: string, sceneId: string): void {
  const prev = $progress.get();
  const next = {
    ...prev,
    [chapterId]: { sceneId, updatedAt: Date.now() },
  };
  $progress.set(next);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
}

export function clearReadingProgress(): void {
  $progress.set({});
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(PROGRESS_KEY);
    } catch {
      // ignore
    }
  }
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function preserveCaseReplace(match: string, target: string): string {
  if (!match) return target;
  const first = match[0];
  if (first === first.toUpperCase() && first !== first.toLowerCase()) {
    return target[0].toUpperCase() + target.slice(1);
  }
  return target;
}

/**
 * Transform dialogue/narration text with:
 *  1) Custom MC name (replacing default Vertin aliases when customized)
 *  2) MC gender pronoun adjustments when MC gender != female (primarily for MC/Vertin narration/lines)
 *  3) Proper-noun EN <-> Hán-Việt toggle from name_variants.json
 */
export function transformStoryText(
  text: string,
  settings: UserSettings,
  variants: NameVariants | null,
  options?: { isMcLine?: boolean }
): string {
  let out = text;
  const customMc = settings.mcName.trim();
  const hasCustomMc = customMc.length > 0 && customMc.toLowerCase() !== 'vertin';

  if (hasCustomMc) {
    out = out
      .replace(/\bVertin\b/g, customMc)
      .replace(/维尔汀|維爾汀|ヴェルティ|버틴/g, customMc);
  }

  // Apply MC gender pronoun helper on MC-centric text when gender is customized away from canon female
  if (settings.mcGender !== 'female' && (options?.isMcLine || /\bVertin\b/.test(text) || (hasCustomMc && out.includes(customMc)))) {
    if (settings.mcGender === 'male') {
      out = out
        .replace(/\b(she|her|hers|herself)\b/gi, (m) => {
          const low = m.toLowerCase();
          if (low === 'she') return preserveCaseReplace(m, 'he');
          if (low === 'hers') return preserveCaseReplace(m, 'his');
          if (low === 'herself') return preserveCaseReplace(m, 'himself');
          return preserveCaseReplace(m, 'him');
        })
        .replace(/\b(cô ấy|chị ấy|nàng)\b/gi, (m) => preserveCaseReplace(m, 'anh ấy'));
    } else if (settings.mcGender === 'neutral') {
      out = out
        .replace(/\b(she|her|hers|herself)\b/gi, (m) => {
          const low = m.toLowerCase();
          if (low === 'she') return preserveCaseReplace(m, 'they');
          if (low === 'hers') return preserveCaseReplace(m, 'theirs');
          if (low === 'herself') return preserveCaseReplace(m, 'themself');
          return preserveCaseReplace(m, 'them');
        })
        .replace(/\b(cô ấy|chị ấy|nàng)\b/gi, (m) => preserveCaseReplace(m, 'họ'));
    }
  }

  if (settings.nameVariantMode === 'hv' && variants?.pairs?.length) {
    // Sort longer pairs first so "St. Pavlov Foundation" matches before shorter words
    const pairs = [...variants.pairs].sort((a, b) => b.en.length - a.en.length);
    for (const pair of pairs) {
      if (!pair.en || !pair.hv || pair.en === pair.hv) continue;
      const re = new RegExp(`\\b${escapeRegExp(pair.en)}\\b`, 'g');
      out = out.replace(re, pair.hv);
    }
  }

  return out;
}

export function transformSpeakerDisplay(
  speakerName: string,
  speakerId: string | null | undefined,
  settings: UserSettings,
  variants: NameVariants | null
): string {
  const customMc = settings.mcName.trim();
  if (speakerId === 'vertin' && customMc && customMc.toLowerCase() !== 'vertin') {
    return customMc;
  }
  if (settings.nameVariantMode === 'hv' && variants?.pairs?.length) {
    const found = variants.pairs.find((p) => p.en.toLowerCase() === speakerName.toLowerCase());
    if (found) return found.hv;
  }
  return speakerName;
}

export const LANG_LABELS: Record<LangCode, { short: string; name: string }> = {
  en: { short: 'EN', name: 'English (3.9)' },
  ja: { short: 'JA', name: '日本語 (3.9)' },
  ko: { short: 'KO', name: '한국어 (3.9)' },
  'zh-CN': { short: '简中', name: '简体中文 (4.1)' },
  'zh-TW': { short: '繁中', name: '繁體中文 (3.9)' },
  vi: { short: 'VI', name: 'Tiếng Việt (Đang dịch)' },
};
