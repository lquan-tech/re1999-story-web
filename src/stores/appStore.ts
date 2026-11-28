import { atom } from 'nanostores';
import type { LangCode, NameVariantPair, NameVariants } from '../types/story';

export type McGender = 'female' | 'male' | 'neutral';
export type NameVariantMode = 'en' | 'hv';
export type ReaderMode = 'interactive' | 'full';
export type ThemeMode = 'dark' | 'light';
export type FontSizeMode = 'compact' | 'comfortable' | 'large';
export type SubLangMode = LangCode | 'off';

export interface UserSettings {
  lang: LangCode;
  subLang: SubLangMode;
  theme: ThemeMode;
  mcName: string;
  mcGender: McGender;
  nameVariantMode: NameVariantMode;
  readerMode: ReaderMode;
  fontSize: FontSizeMode;
}

const SETTINGS_KEY = 're1999_settings_v1';
const PROGRESS_KEY = 're1999_progress_v1';
const SYNC_META_KEY = 're1999_sync_meta_v1';

export interface SyncBundle {
  v: number;
  updatedAt: number;
  settings: UserSettings;
  progress: Record<string, { sceneId: string; updatedAt: number }>;
}

export interface SyncMeta {
  syncCode: string;
  autoSync: boolean;
  lastSyncedAt: number | null;
}

const DEFAULT_SYNC_META: SyncMeta = {
  syncCode: '',
  autoSync: false,
  lastSyncedAt: null,
};

const DEFAULT_SETTINGS: UserSettings = {
  lang: 'en',
  subLang: 'off',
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
export const $syncMeta = atom<SyncMeta>(DEFAULT_SYNC_META);
export const $isSettingsOpen = atom<boolean>(false);
export const $isSyncOpen = atom<boolean>(false);
export const $isSidebarOpen = atom<boolean>(false);
export const $syncToast = atom<string | null>(null);

function loadInitialSyncMeta(): SyncMeta {
  if (typeof window === 'undefined') return DEFAULT_SYNC_META;
  try {
    const raw = localStorage.getItem(SYNC_META_KEY);
    return raw ? { ...DEFAULT_SYNC_META, ...JSON.parse(raw) } : DEFAULT_SYNC_META;
  } catch {
    return DEFAULT_SYNC_META;
  }
}

/** Hydrate persisted settings and reading progress after mount to avoid SSR hydration mismatches. */
export function hydrateUserStores(): void {
  if (typeof window === 'undefined') return;
  const loaded = loadInitialSettings();
  $settings.set(loaded);
  document.documentElement.classList.toggle('dark', loaded.theme === 'dark');
  $progress.set(loadInitialProgress());
  $syncMeta.set(loadInitialSyncMeta());
}

export function updateSyncMeta(partial: Partial<SyncMeta>): void {
  const next = { ...$syncMeta.get(), ...partial };
  $syncMeta.set(next);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(SYNC_META_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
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

let autoSyncTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleAutoSync(): void {
  if (typeof window === 'undefined') return;
  const meta = $syncMeta.get();
  if (!meta.autoSync || !meta.syncCode.trim()) return;
  if (autoSyncTimer) clearTimeout(autoSyncTimer);
  autoSyncTimer = setTimeout(() => {
    pushCloudSync(meta.syncCode).catch(() => {});
  }, 1500);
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
  scheduleAutoSync();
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

export function generateSyncCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `R199-${suffix}`;
}

export function exportSyncBundle(): SyncBundle {
  return {
    v: 1,
    updatedAt: Date.now(),
    settings: $settings.get(),
    progress: $progress.get(),
  };
}

function normalizeSyncBundle(raw: unknown): SyncBundle | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  // Compact wire format: { v: 1, t, s: [lang, subLang, theme, mcName, mcGender, nv, rm, fs], p: { cid: [sid, ts] } }
  if (Array.isArray(obj.s) && obj.s.length >= 8) {
    const s = obj.s as unknown[];
    const settings: UserSettings = {
      ...DEFAULT_SETTINGS,
      lang: (s[0] as LangCode) || DEFAULT_SETTINGS.lang,
      subLang: (s[1] as SubLangMode) || DEFAULT_SETTINGS.subLang,
      theme: (s[2] as ThemeMode) || DEFAULT_SETTINGS.theme,
      mcName: typeof s[3] === 'string' && s[3] ? s[3] : DEFAULT_SETTINGS.mcName,
      mcGender: (s[4] as McGender) || DEFAULT_SETTINGS.mcGender,
      nameVariantMode: (s[5] as NameVariantMode) || DEFAULT_SETTINGS.nameVariantMode,
      readerMode: (s[6] as ReaderMode) || DEFAULT_SETTINGS.readerMode,
      fontSize: (s[7] as FontSizeMode) || DEFAULT_SETTINGS.fontSize,
    };
    const progress: Record<string, { sceneId: string; updatedAt: number }> = {};
    if (obj.p && typeof obj.p === 'object') {
      for (const [cid, val] of Object.entries(obj.p as Record<string, unknown>)) {
        if (Array.isArray(val) && typeof val[0] === 'string') {
          progress[cid] = { sceneId: val[0], updatedAt: Number(val[1]) || Date.now() };
        }
      }
    }
    return {
      v: Number(obj.v) || 1,
      updatedAt: Number(obj.t) || Date.now(),
      settings,
      progress,
    };
  }

  // Standard verbose format: { v, updatedAt, settings, progress }
  const settingsObj = obj.settings && typeof obj.settings === 'object' ? (obj.settings as Partial<UserSettings>) : {};
  const progressObj = obj.progress && typeof obj.progress === 'object' ? (obj.progress as Record<string, unknown>) : {};
  if (!obj.settings && !obj.progress) return null;

  const progress: Record<string, { sceneId: string; updatedAt: number }> = {};
  for (const [cid, val] of Object.entries(progressObj)) {
    if (val && typeof val === 'object' && typeof (val as { sceneId?: unknown }).sceneId === 'string') {
      const entry = val as { sceneId: string; updatedAt?: number };
      progress[cid] = {
        sceneId: entry.sceneId,
        updatedAt: typeof entry.updatedAt === 'number' ? entry.updatedAt : Date.now(),
      };
    }
  }

  return {
    v: Number(obj.v) || 1,
    updatedAt: typeof obj.updatedAt === 'number' ? obj.updatedAt : Date.now(),
    settings: { ...DEFAULT_SETTINGS, ...settingsObj },
    progress,
  };
}

export function applySyncBundle(
  rawBundle: unknown,
  mode: 'merge' | 'replace' = 'merge'
): { chapterCount: number; resumePath: string | null } {
  const bundle = normalizeSyncBundle(rawBundle);
  if (!bundle) {
    throw new Error('Dữ liệu đồng bộ không hợp lệ hoặc bị hỏng.');
  }

  const nextSettings: UserSettings = { ...DEFAULT_SETTINGS, ...bundle.settings };
  $settings.set(nextSettings);
  persistSettings(nextSettings);

  const curProgress = mode === 'merge' ? { ...$progress.get() } : {};
  for (const [cid, incoming] of Object.entries(bundle.progress)) {
    const existing = curProgress[cid];
    if (!existing || incoming.updatedAt >= existing.updatedAt) {
      curProgress[cid] = incoming;
    }
  }
  $progress.set(curProgress);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(curProgress));
    } catch {
      // ignore
    }
  }

  const sortedEntries = Object.entries(curProgress).sort((a, b) => b[1].updatedAt - a[1].updatedAt);
  const top = sortedEntries[0];
  const resumePath = top ? `/chapter/${encodeURIComponent(top[0])}?scene=${encodeURIComponent(top[1].sceneId)}` : null;

  return {
    chapterCount: Object.keys(curProgress).length,
    resumePath,
  };
}

export function encodeSyncPayloadToBase64(bundle: SyncBundle): string {
  const s = bundle.settings;
  const compactP: Record<string, [string, number]> = {};
  for (const [cid, entry] of Object.entries(bundle.progress)) {
    compactP[cid] = [entry.sceneId, entry.updatedAt];
  }
  const compact = {
    v: 1,
    t: bundle.updatedAt,
    s: [s.lang, s.subLang, s.theme, s.mcName, s.mcGender, s.nameVariantMode, s.readerMode, s.fontSize],
    p: compactP,
  };
  const jsonStr = JSON.stringify(compact);
  const bytes = new TextEncoder().encode(jsonStr);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeSyncPayloadFromBase64(encodedOrUrl: string): SyncBundle | null {
  try {
    let raw = encodedOrUrl.trim();
    const hashMatch = raw.match(/#data=([A-Za-z0-9_-]+)/);
    if (hashMatch) {
      raw = hashMatch[1];
    } else if (raw.startsWith('data=')) {
      raw = raw.slice(5);
    }
    if (raw.startsWith('{')) {
      return normalizeSyncBundle(JSON.parse(raw));
    }
    const b64 = raw.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const binary = atob(b64 + pad);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const jsonStr = new TextDecoder().decode(bytes);
    return normalizeSyncBundle(JSON.parse(jsonStr));
  } catch {
    return null;
  }
}

export function handleUrlSyncHashIfPresent(): { restored: boolean; resumePath: string | null; chapterCount: number } {
  if (typeof window === 'undefined') return { restored: false, resumePath: null, chapterCount: 0 };
  const hash = window.location.hash || '';
  if (!hash.startsWith('#data=')) {
    return { restored: false, resumePath: null, chapterCount: 0 };
  }
  const decoded = decodeSyncPayloadFromBase64(hash);
  if (!decoded) {
    return { restored: false, resumePath: null, chapterCount: 0 };
  }
  const res = applySyncBundle(decoded, 'merge');
  updateSyncMeta({ lastSyncedAt: Date.now() });
  return { restored: true, resumePath: res.resumePath, chapterCount: res.chapterCount };
}

export async function pushCloudSync(customCode?: string): Promise<{ syncCode: string; savedAt: number }> {
  const code = (customCode || $syncMeta.get().syncCode || generateSyncCode()).trim().toUpperCase();
  const data = exportSyncBundle();
  const res = await fetch('/api/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ syncCode: code, data }),
  });
  const payload = (await res.json().catch(() => ({}))) as { ok?: boolean; syncCode?: string; savedAt?: number; error?: string };
  if (!res.ok) {
    throw new Error(payload.error || `Không thể đẩy đồng bộ (${res.status})`);
  }
  const savedAt = payload.savedAt || Date.now();
  updateSyncMeta({ syncCode: payload.syncCode || code, lastSyncedAt: savedAt });
  return { syncCode: payload.syncCode || code, savedAt };
}

export async function pullCloudSync(codeInput: string): Promise<{ syncCode: string; chapterCount: number; resumePath: string | null }> {
  const code = codeInput.trim().toUpperCase();
  if (!code) {
    throw new Error('Vui lòng nhập mã đồng bộ.');
  }
  const res = await fetch(`/api/sync?code=${encodeURIComponent(code)}`);
  const payload = (await res.json().catch(() => ({}))) as { data?: unknown; syncCode?: string; savedAt?: number; error?: string };
  if (!res.ok || !payload.data) {
    throw new Error(payload.error || `Không tìm thấy mã đồng bộ "${code}" (${res.status})`);
  }
  const result = applySyncBundle(payload.data, 'merge');
  updateSyncMeta({ syncCode: payload.syncCode || code, lastSyncedAt: payload.savedAt || Date.now() });
  return {
    syncCode: payload.syncCode || code,
    chapterCount: result.chapterCount,
    resumePath: result.resumePath,
  };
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

interface CompiledVariantRule {
  pair: NameVariantPair;
  enRegex: RegExp | null;
  keyRegex: RegExp | null;
}

interface CompiledVariants {
  rules: CompiledVariantRule[];
  byTermLower: Map<string, string>;
  otherCharacterRegex: RegExp | null;
}

const variantCache = new WeakMap<NameVariants, CompiledVariants>();

const EXTRA_NON_MC_NAMES = [
  'Sonetto', 'Regulus', 'Schneider', 'Matilda', 'Sotheby', 'Druvis',
  'Lilya', 'Arcana', 'Mesmer', 'Forget Me Not', 'APPLe',
  'Mr. Duncan', 'Madam Z', 'Constantine',
];

function getCompiledVariants(variants: NameVariants | null): CompiledVariants | null {
  if (!variants || !variants.pairs?.length) return null;
  const cached = variantCache.get(variants);
  if (cached) return cached;

  const sorted = [...variants.pairs].sort(
    (a, b) => Math.max(b.en.length, b.key?.length || 0) - Math.max(a.en.length, a.key?.length || 0)
  );

  const rules: CompiledVariantRule[] = [];
  const byTermLower = new Map<string, string>();
  const otherCharTerms = new Set<string>(EXTRA_NON_MC_NAMES);

  for (const pair of sorted) {
    if (!pair.hv) continue;
    if (pair.en && pair.en !== pair.hv) {
      byTermLower.set(pair.en.toLowerCase(), pair.hv);
    }
    if (pair.key && pair.key !== pair.hv) {
      byTermLower.set(pair.key.toLowerCase(), pair.hv);
    }
    if (pair.kind === 'character' && pair.en && pair.en.toLowerCase() !== 'vertin') {
      otherCharTerms.add(pair.en);
    }
    const enRegex =
      pair.en && pair.en !== pair.hv
        ? new RegExp(`(?<![A-Za-z0-9_])${escapeRegExp(pair.en)}(?![A-Za-z0-9_])`, 'g')
        : null;
    const keyRegex =
      pair.key && pair.key !== pair.hv
        ? new RegExp(escapeRegExp(pair.key), 'g')
        : null;
    if (enRegex || keyRegex) {
      rules.push({ pair, enRegex, keyRegex });
    }
  }

  const charPatterns = [...otherCharTerms]
    .filter((t) => /^[A-Za-z]/.test(t) && t.length >= 2)
    .sort((a, b) => b.length - a.length)
    .map((t) => escapeRegExp(t));
  const otherCharacterRegex = charPatterns.length
    ? new RegExp(`\\b(?:${charPatterns.join('|')}|(?:Ms\\.|Miss|Mrs\\.|Madame|Madam)\\s+[A-Z][a-z]+)\\b`)
    : null;

  const compiled: CompiledVariants = { rules, byTermLower, otherCharacterRegex };
  variantCache.set(variants, compiled);
  return compiled;
}

// Trailing words after "her" that indicate object pronoun ("to her", "at her and...") rather than possessive ("her suitcase")
const OBJECT_HER_FOLLOWERS = new Set([
  'and', 'or', 'but', 'to', 'at', 'with', 'for', 'from', 'of', 'on', 'in',
  'into', 'onto', 'out', 'away', 'back', 'up', 'down', 'over', 'off',
  'about', 'around', 'through', 'before', 'after', 'while', 'when', 'as',
  'than', 'because', 'if', 'so', 'then', 'that', 'which', 'is', 'was',
]);

function replaceEnglishGenderPronouns(text: string, gender: 'male' | 'neutral'): string {
  return text.replace(/\b(she|her|hers|herself)\b/gi, (match, _grp, offset: number, fullStr: string) => {
    const low = match.toLowerCase();
    if (low === 'she') {
      return preserveCaseReplace(match, gender === 'male' ? 'he' : 'they');
    }
    if (low === 'hers') {
      return preserveCaseReplace(match, gender === 'male' ? 'his' : 'theirs');
    }
    if (low === 'herself') {
      return preserveCaseReplace(match, gender === 'male' ? 'himself' : 'themself');
    }

    // Disambiguate possessive "her <noun>" vs object "... her[.,!?;] / her <prep/conj>"
    const rest = fullStr.slice(offset + match.length);
    const trimmedRest = rest.replace(/^[ \t]+/, '');
    if (!trimmedRest || /^[.,!?;:—–\-"')\]”…]/.test(trimmedRest)) {
      return preserveCaseReplace(match, gender === 'male' ? 'him' : 'them');
    }
    const nextWordMatch = trimmedRest.match(/^([A-Za-z]+)/);
    if (nextWordMatch && OBJECT_HER_FOLLOWERS.has(nextWordMatch[1].toLowerCase())) {
      return preserveCaseReplace(match, gender === 'male' ? 'him' : 'them');
    }
    return preserveCaseReplace(match, gender === 'male' ? 'his' : 'their');
  });
}

/**
 * Transform dialogue/narration text with:
 *  1) Custom MC name (replacing default Vertin aliases when customized)
 *  2) MC gender pronoun adjustments ONLY on narration or lines explicitly mentioning MC
 *  3) Proper-noun EN / CJK <-> Hán-Việt toggle via cached regex rules
 */
export function transformStoryText(
  text: string,
  settings: UserSettings,
  variants: NameVariants | null,
  options?: { isNarration?: boolean }
): string {
  let out = text;
  const customMc = settings.mcName.trim();
  const hasCustomMc = customMc.length > 0 && customMc.toLowerCase() !== 'vertin';

  if (hasCustomMc) {
    out = out
      .replace(/\bVertin\b/g, customMc)
      .replace(/维尔汀|維爾汀|ヴェルティ|버틴/g, customMc);
  }

  const compiled = getCompiledVariants(variants);
  const mentionsMc =
    /\b(Vertin|Timekeeper)\b/i.test(text) ||
    /维尔汀|維爾汀|ヴェルティ|버틴|司辰/.test(text) ||
    (hasCustomMc && out.includes(customMc));
  const mentionsOtherChar =
    !mentionsMc &&
    Boolean(
      compiled?.otherCharacterRegex?.test(text) ||
        /\b(Sonetto|Regulus|Schneider|Matilda|Sotheby|Druvis|Lilya|Arcana|Mesmer|(?:Ms\.|Miss|Mrs\.|Madame|Madam)\s+[A-Z][a-z]+)\b/.test(text)
    );
  if (settings.mcGender !== 'female' && (mentionsMc || (options?.isNarration && !mentionsOtherChar))) {
    if (settings.mcGender === 'male') {
      out = replaceEnglishGenderPronouns(out, 'male').replace(
        /\b(cô ấy|chị ấy|nàng)\b/gi,
        (m) => preserveCaseReplace(m, 'anh ấy')
      );
    } else if (settings.mcGender === 'neutral') {
      out = replaceEnglishGenderPronouns(out, 'neutral').replace(
        /\b(cô ấy|chị ấy|nàng)\b/gi,
        (m) => preserveCaseReplace(m, 'họ')
      );
    }
  }

  if (settings.nameVariantMode === 'hv') {
    if (compiled) {
      for (const rule of compiled.rules) {
        if (rule.enRegex) {
          out = out.replace(rule.enRegex, rule.pair.hv);
        }
        if (rule.keyRegex) {
          out = out.replace(rule.keyRegex, rule.pair.hv);
        }
      }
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
  if (settings.nameVariantMode === 'hv') {
    const compiled = getCompiledVariants(variants);
    const hv = compiled?.byTermLower.get(speakerName.toLowerCase());
    if (hv) return hv;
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
