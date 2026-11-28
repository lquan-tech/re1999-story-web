import type {
  ChapterData,
  ChapterI18n,
  ChapterSummary,
  LangCode,
  NameVariants,
  Speaker,
  StoryCategory,
  StoryGroup,
  StoryIndex,
  StoryLine,
  StoryScene,
  ViStatusData,
} from '../types/story';

const BASE_URL = (import.meta.env.PUBLIC_DATA_BASE_URL || '/wiki-data').replace(/\/+$/, '');

const SHORT_LANG_TAGS: Record<LangCode, string> = {
  en: 'EN',
  ja: 'JA',
  ko: 'KO',
  'zh-CN': '简中',
  'zh-TW': '繁中',
  vi: 'VI',
};

const cache = {
  index: null as Promise<StoryIndex> | null,
  speakers: null as Promise<Record<string, Speaker>> | null,
  variants: null as Promise<NameVariants> | null,
  viStatus: null as Promise<ViStatusData | null> | null,
  chapters: new Map<string, Promise<ChapterData>>(),
  i18n: new Map<string, Promise<ChapterI18n | null>>(),
};

async function fetchJson<T>(relPath: string): Promise<T> {
  const url = `${BASE_URL}/${relPath.replace(/^\/+/, '')}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch ${url} (${res.status})`);
  }
  return (await res.json()) as T;
}

export function fetchStoryIndex(): Promise<StoryIndex> {
  if (!cache.index) {
    cache.index = fetchJson<StoryIndex>('story_index.json');
  }
  return cache.index;
}

export function fetchSpeakers(): Promise<Record<string, Speaker>> {
  if (!cache.speakers) {
    cache.speakers = fetchJson<Record<string, Speaker>>('speakers.json');
  }
  return cache.speakers;
}

export function fetchNameVariants(): Promise<NameVariants> {
  if (!cache.variants) {
    cache.variants = fetchJson<NameVariants>('name_variants.json').catch(() => ({
      version: 'none',
      pairs: [],
    }));
  }
  return cache.variants;
}

export function fetchChapterBase(chapterId: string): Promise<ChapterData> {
  if (!cache.chapters.has(chapterId)) {
    cache.chapters.set(chapterId, fetchJson<ChapterData>(`chapters/${encodeURIComponent(chapterId)}.json`));
  }
  return cache.chapters.get(chapterId)!;
}

export function fetchViStatus(): Promise<ViStatusData | null> {
  if (!cache.viStatus) {
    cache.viStatus = fetchJson<ViStatusData>('i18n/vi/_status.json').catch(() => null);
  }
  return cache.viStatus;
}

export function fetchChapterI18n(lang: LangCode, chapterId: string): Promise<ChapterI18n | null> {
  const key = `${lang}:${chapterId}`;
  if (!cache.i18n.has(key)) {
    const p = fetchJson<ChapterI18n>(`i18n/${encodeURIComponent(lang)}/${encodeURIComponent(chapterId)}.json`).catch(
      () => null
    );
    cache.i18n.set(key, p);
  }
  return cache.i18n.get(key)!;
}

/** Prefetch next chapter base + i18n silently in background */
export function prefetchChapter(chapterId: string | null | undefined, lang: LangCode): void {
  if (!chapterId) return;
  fetchChapterBase(chapterId).catch(() => {});
  if (lang !== 'vi') {
    fetchChapterI18n(lang, chapterId).catch(() => {});
  }
}

export interface ResolvedChapter {
  chapter: ChapterData;
  activeLang: LangCode;
  requestedLang: LangCode;
  isViPlaceholder: boolean;
  isViPartial?: boolean;
  viProgress?: number;
  viTranslatedLines?: number;
  viTotalLines?: number;
  fallbackLangLabel?: string;
  isLangFallback: boolean;
}

/**
 * Merge base chapter JSON with selected i18n language JSON.
 * Handles both full localized scene reconstruction (for languages with slightly different line splits
 * or CN-only chapters) and lineId overlay patching (for complete & partial VI translations).
 */
export async function loadResolvedChapter(
  chapterId: string,
  requestedLang: LangCode,
  preferredFallbackLang?: LangCode
): Promise<ResolvedChapter> {
  const base = await fetchChapterBase(chapterId);
  const defaultTag = SHORT_LANG_TAGS[(base.defaultLang as LangCode) || 'en'] || 'EN';

  if (requestedLang === 'vi') {
    const viStatus = await fetchViStatus();
    const statusProg = viStatus?.progressByChapter?.[chapterId];
    const hasViTranslation =
      viStatus &&
      (Boolean(statusProg) ||
        (Array.isArray(viStatus.chapters) && viStatus.chapters.includes(chapterId)) ||
        (!viStatus.chapters && (viStatus.translatedChapters ?? 0) > 0));
    const viData = hasViTranslation ? await fetchChapterI18n('vi', chapterId) : null;
    if (viData) {
      let fbChapter = base;
      let fbTag = defaultTag;
      if (
        preferredFallbackLang &&
        preferredFallbackLang !== 'vi' &&
        preferredFallbackLang !== base.defaultLang &&
        base.languages.includes(preferredFallbackLang)
      ) {
        const fbI18n = await fetchChapterI18n(preferredFallbackLang, chapterId);
        if (fbI18n) {
          fbChapter = applyI18nToChapter(base, fbI18n);
          fbTag = SHORT_LANG_TAGS[preferredFallbackLang] || preferredFallbackLang.toUpperCase();
        }
      }

      const translatedLines =
        viData.translatedLines ?? statusProg?.translatedLines ?? viData.lines?.length ?? 0;
      const totalLines = viData.totalLines ?? statusProg?.totalLines ?? base.lineCount;
      const progress =
        viData.progress ??
        statusProg?.percent ??
        (totalLines > 0 ? Math.round((translatedLines * 1000) / totalLines) / 10 : 100);
      const isPartial =
        viData.isPartial ?? (statusProg ? !statusProg.complete : translatedLines < totalLines);

      return {
        chapter: applyViOverlayToChapter(base, viData, fbChapter, fbTag, defaultTag),
        activeLang: 'vi',
        requestedLang,
        isViPlaceholder: false,
        isViPartial: isPartial,
        viProgress: progress,
        viTranslatedLines: translatedLines,
        viTotalLines: totalLines,
        fallbackLangLabel: fbTag,
        isLangFallback: false,
      };
    }
    return {
      chapter: base,
      activeLang: (base.defaultLang as LangCode) || 'en',
      requestedLang,
      isViPlaceholder: true,
      isLangFallback: true,
    };
  }

  if (requestedLang === base.defaultLang) {
    return {
      chapter: base,
      activeLang: requestedLang,
      requestedLang,
      isViPlaceholder: false,
      isLangFallback: false,
    };
  }

  if (!base.languages.includes(requestedLang)) {
    return {
      chapter: base,
      activeLang: (base.defaultLang as LangCode) || 'en',
      requestedLang,
      isViPlaceholder: false,
      isLangFallback: true,
    };
  }

  const i18nData = await fetchChapterI18n(requestedLang, chapterId);
  if (!i18nData) {
    return {
      chapter: base,
      activeLang: (base.defaultLang as LangCode) || 'en',
      requestedLang,
      isViPlaceholder: false,
      isLangFallback: true,
    };
  }

  return {
    chapter: applyI18nToChapter(base, i18nData),
    activeLang: requestedLang,
    requestedLang,
    isViPlaceholder: false,
    isLangFallback: false,
  };
}

function applyI18nToChapter(base: ChapterData, i18n: ChapterI18n): ChapterData {
  // If i18n supplies full scene list + sceneId-tagged lines, reconstruct localized scenes cleanly.
  if (Array.isArray(i18n.scenes) && i18n.scenes.length > 0 && Array.isArray(i18n.lines)) {
    const linesByScene = new Map<string, StoryLine[]>();
    for (const ln of i18n.lines) {
      if (!ln.sceneId) continue;
      let arr = linesByScene.get(ln.sceneId);
      if (!arr) {
        arr = [];
        linesByScene.set(ln.sceneId, arr);
      }
      arr.push({
        lineId: ln.lineId,
        sceneId: ln.sceneId,
        type: ln.type,
        speakerId: ln.speakerId,
        speakerName: ln.speakerName ?? null,
        text: ln.text,
        voiceId: null,
        cgId: ln.cgId ?? null,
        videoId: null,
        ...(ln.imageUrl ? { imageUrl: ln.imageUrl } : {}),
      });
    }

    const localizedScenes: StoryScene[] = i18n.scenes.map((scMeta) => ({
      ...scMeta,
      lines: linesByScene.get(scMeta.id) || [],
    }));

    return {
      ...base,
      title: i18n.title || base.title,
      synopsis: i18n.synopsis ?? base.synopsis,
      cgs: i18n.cgs && i18n.cgs.length > 0 ? i18n.cgs : base.cgs,
      sceneCount: localizedScenes.length,
      lineCount: i18n.lines.length,
      scenes: localizedScenes,
    };
  }

  // Fallback: lineId overlay patching (for Phase 3 partial VI line arrays)
  const linePatch = new Map<string, { text: string; speakerName?: string | null }>();
  if (Array.isArray(i18n.lines)) {
    for (const ln of i18n.lines) {
      linePatch.set(ln.lineId, { text: ln.text, speakerName: ln.speakerName });
    }
  }

  return {
    ...base,
    title: i18n.title || base.title,
    synopsis: i18n.synopsis ?? base.synopsis,
    scenes: base.scenes.map((sc) => ({
      ...sc,
      lines: sc.lines.map((ln) => {
        const p = linePatch.get(ln.lineId);
        return p ? { ...ln, text: p.text, speakerName: p.speakerName ?? ln.speakerName } : ln;
      }),
    })),
  };
}

function applyViOverlayToChapter(
  base: ChapterData,
  vi: ChapterI18n,
  fallbackChapter: ChapterData,
  fbTag: string,
  defaultTag: string
): ChapterData {
  const viSceneMap = new Map<string, Omit<StoryScene, 'lines'>>();
  for (const vsc of vi.scenes || []) {
    viSceneMap.set(vsc.id, vsc);
  }

  const fbSceneMap = new Map<string, StoryScene>();
  for (const fsc of fallbackChapter.scenes || []) {
    fbSceneMap.set(fsc.id, fsc);
  }

  const linePatch = new Map<string, { text: string; speakerName?: string | null }>();
  for (const ln of vi.lines || []) {
    linePatch.set(ln.lineId, { text: ln.text, speakerName: ln.speakerName });
  }

  const patchedScenes: StoryScene[] = base.scenes.map((sc) => {
    const vsc = viSceneMap.get(sc.id);
    const fsc = fbSceneMap.get(sc.id) || fbSceneMap.get(sc.unitId);

    const vChoicesByIdx = new Map<number, string>();
    for (const vc of vsc?.choices || []) {
      vChoicesByIdx.set(vc.index, vc.text);
    }

    const patchedChoices = sc.choices.map((c) => {
      const viChoiceText = vChoicesByIdx.get(c.index);
      if (viChoiceText) {
        return { ...c, text: viChoiceText, fallbackLang: null };
      }
      const fbChoice = fsc?.choices?.find((fc) => fc.index === c.index);
      return fbChoice
        ? { ...c, text: fbChoice.text, fallbackLang: fbTag }
        : { ...c, fallbackLang: defaultTag };
    });

    const patchedLines: StoryLine[] = sc.lines.map((ln, lIdx) => {
      const p = linePatch.get(ln.lineId);
      if (p) {
        return {
          ...ln,
          text: p.text,
          speakerName: p.speakerName ?? ln.speakerName,
          fallbackLang: null,
        };
      }
      const fbLine = fallbackChapter !== base && fsc ? matchSubLine(ln, lIdx, fsc) : undefined;
      if (fbLine) {
        return {
          ...ln,
          text: fbLine.text,
          speakerName: fbLine.speakerName ?? ln.speakerName,
          fallbackLang: fbTag,
        };
      }
      return { ...ln, fallbackLang: defaultTag };
    });

    return {
      ...sc,
      title: vsc?.title || fsc?.title || sc.title,
      synopsis: vsc?.synopsis ?? fsc?.synopsis ?? sc.synopsis,
      branchLabel: vsc?.branchLabel ?? sc.branchLabel,
      trails: vsc?.trails && vsc.trails.length > 0 ? vsc.trails : sc.trails,
      choices: patchedChoices,
      lines: patchedLines,
    };
  });

  return {
    ...base,
    title: vi.title || base.title,
    synopsis: vi.synopsis ?? base.synopsis,
    scenes: patchedScenes,
  };
}

export function getChapterViBadge(
  ch: ChapterSummary,
  viStatus?: ViStatusData | null
): {
  hasVi: boolean;
  complete: boolean;
  percent: number;
  translatedLines: number;
  totalLines: number;
} {
  const prog = viStatus?.progressByChapter?.[ch.id];
  if (prog) {
    return {
      hasVi: true,
      complete: Boolean(prog.complete),
      percent: prog.percent,
      translatedLines: prog.translatedLines,
      totalLines: prog.totalLines,
    };
  }
  if (ch.hasVi) {
    const pct = ch.viProgress ?? 100;
    const total = ch.lineCount;
    const translated = ch.viTranslatedLines ?? total;
    const complete = ch.viComplete ?? pct >= 100;
    return {
      hasVi: true,
      complete,
      percent: pct,
      translatedLines: translated,
      totalLines: total,
    };
  }
  return {
    hasVi: false,
    complete: false,
    percent: 0,
    translatedLines: 0,
    totalLines: ch.lineCount,
  };
}

export function getLocalizedChapterSummary(
  ch: ChapterSummary,
  lang: LangCode
): { title: string; synopsis: string } {
  const titleMap: Record<LangCode, string | null> = {
    en: ch.titleEn,
    ja: ch.titleJp,
    ko: ch.titleKo,
    'zh-CN': ch.titleCn,
    'zh-TW': ch.titleTw,
    vi: ch.titleVi,
  };
  const synMap: Record<LangCode, string | null> = {
    en: ch.synopsisEn,
    ja: ch.synopsisJp,
    ko: ch.synopsisKo,
    'zh-CN': ch.synopsisCn,
    'zh-TW': ch.synopsisTw,
    vi: ch.synopsisVi,
  };
  return {
    title: titleMap[lang] || ch.title,
    synopsis: synMap[lang] ?? ch.synopsis,
  };
}

export function getLocalizedSpeakerName(speaker: Speaker | undefined, lang: LangCode, fallback?: string | null): string {
  if (!speaker) return fallback || 'Narrator';
  const map: Record<LangCode, string | null> = {
    en: speaker.nameEn,
    ja: speaker.nameJa,
    ko: speaker.nameKo,
    'zh-CN': speaker.nameCn,
    'zh-TW': speaker.nameTw,
    vi: speaker.nameVi,
  };
  return map[lang] || speaker.name || fallback || speaker.id;
}

export function getLocalizedCategoryLabel(cat: StoryCategory, lang: LangCode): string {
  const map: Record<LangCode, string | undefined> = {
    en: cat.label,
    ja: cat.labelJp,
    ko: cat.labelKo,
    'zh-CN': cat.labelCn,
    'zh-TW': cat.labelTw,
    vi: cat.labelVi,
  };
  return map[lang] || cat.label;
}

export function getLocalizedGroupTitle(grp: StoryGroup, lang: LangCode): string {
  const map: Record<LangCode, string | undefined> = {
    en: grp.title,
    ja: grp.titleJp,
    ko: grp.title,
    'zh-CN': grp.titleCn,
    'zh-TW': grp.titleCn,
    vi: grp.titleVi,
  };
  return map[lang] || grp.title;
}

export function chapterMatchesQuery(
  ch: ChapterSummary,
  queryLower: string,
  speakersMap?: Record<string, Speaker> | null
): boolean {
  const speakerNames = speakersMap
    ? ch.speakers
        .slice(0, 20)
        .map((sid) => {
          const sp = speakersMap[sid];
          return sp
            ? [sp.name, sp.nameEn, sp.nameCn, sp.nameJa, sp.nameKo, sp.nameTw, sp.nameVi].filter(Boolean).join(' ')
            : sid;
        })
        .join(' ')
    : '';

  const haystack = [
    ch.id,
    ch.title,
    ch.titleEn,
    ch.titleJp,
    ch.titleKo,
    ch.titleCn,
    ch.titleTw,
    ch.titleVi,
    ch.synopsis,
    ch.synopsisEn,
    ch.synopsisJp,
    ch.synopsisKo,
    ch.synopsisCn,
    ch.synopsisTw,
    ch.synopsisVi,
    speakerNames,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  return haystack.includes(queryLower);
}

export function matchSubLine(
  line: StoryLine,
  lineIdx: number,
  subScene: StoryScene | undefined
): StoryLine | undefined {
  if (!subScene || !subScene.lines.length) return undefined;
  const exact = subScene.lines.find((sl) => sl.lineId === line.lineId);
  if (exact) return exact;
  return subScene.lines[lineIdx];
}

export function flattenChapters(index: StoryIndex): Array<ChapterSummary & { categoryLabel: string; groupTitle: string }> {
  const out: Array<ChapterSummary & { categoryLabel: string; groupTitle: string }> = [];
  for (const cat of index.categories) {
    for (const grp of cat.groups) {
      for (const ch of grp.chapters) {
        out.push({
          ...ch,
          categoryLabel: cat.label,
          groupTitle: grp.title,
        });
      }
    }
  }
  return out;
}
