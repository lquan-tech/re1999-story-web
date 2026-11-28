export type LangCode = 'en' | 'ja' | 'ko' | 'zh-CN' | 'zh-TW' | 'vi';

export interface StoryStats {
  categories: number;
  groups: number;
  chapters: number;
  chapterFiles: number;
  scenes: number;
  storyUnits: number;
  totalStoryUnitsAcrossLangs: number;
  trails: number;
  totalTrailsAcrossLangs: number;
  lines: number;
  voicedLines: number;
  videoScenes: number;
  speakers: number;
  languages: Record<string, { chapters: number; storyUnits: number; trails: number }>;
}

export interface ChapterSummary {
  id: string;
  part: number;
  categoryId: string;
  title: string;
  synopsis: string;
  titleEn: string | null;
  titleJp: string | null;
  titleKo: string | null;
  titleCn: string | null;
  titleTw: string | null;
  titleVi: string | null;
  synopsisEn: string | null;
  synopsisJp: string | null;
  synopsisKo: string | null;
  synopsisCn: string | null;
  synopsisTw: string | null;
  synopsisVi: string | null;
  sceneCount: number;
  storyUnitCount: number;
  trailCount: number;
  lineCount: number;
  voicedCount: number;
  videoCount: number;
  hasEn: boolean;
  hasJa: boolean;
  hasKo: boolean;
  hasCn: boolean;
  hasTw: boolean;
  hasVi: boolean;
  viProgress?: number;
  viTranslatedLines?: number;
  viComplete?: boolean;
  languages: string[];
  speakers: string[];
}

export interface StoryGroup {
  id: string;
  title: string;
  titleVi: string;
  titleJp: string;
  titleCn: string;
  chapterCount: number;
  chapters: ChapterSummary[];
}

export interface StoryCategory {
  id: string;
  label: string;
  labelVi: string;
  labelJp: string;
  labelKo: string;
  labelCn: string;
  labelTw: string;
  groupCount: number;
  chapterCount: number;
  groups: StoryGroup[];
}

export interface StoryIndex {
  version: string;
  generatedAt: string;
  baselines: { cn: string; global: string };
  stats: StoryStats;
  categories: StoryCategory[];
}

export type LineType =
  | 'dialogue'
  | 'narration'
  | 'title_card'
  | 'section'
  | 'quote'
  | 'image'
  | 'choice';

export interface StoryLine {
  lineId: string;
  sceneId?: string;
  type: LineType;
  speakerId: string | null;
  speakerName?: string | null;
  text: string;
  voiceId: string | null;
  cgId: string | null;
  videoId: string | null;
  imageUrl?: string;
  fallbackLang?: string | null;
}

export interface StoryChoice {
  index: number;
  text: string;
  targetSceneId: string;
  fallbackLang?: string | null;
}

export interface TrailRef {
  sceneId: string;
  elementId: string;
  title: string;
  action?: string;
  description?: string;
}

export interface StoryScene {
  id: string;
  unitId: string;
  title: string;
  synopsis: string;
  isUnitRoot: boolean;
  isBranch: boolean;
  branchIndex?: number | null;
  branchLabel?: string;
  isTrail: boolean;
  elementId?: string;
  parentUnitId?: string;
  action?: string;
  nextSceneId: string | null;
  siblingBranchIds?: string[];
  trails?: TrailRef[];
  lines: StoryLine[];
  choices: StoryChoice[];
}

export interface CgEntry {
  id: string;
  sceneId: string;
  sceneTitle: string;
  url: string;
  caption: string;
}

export interface ChapterData {
  id: string;
  categoryId: string;
  groupId: string;
  title: string;
  synopsis: string;
  defaultLang: string;
  languages: string[];
  prevId: string | null;
  nextId: string | null;
  sceneCount: number;
  storyUnitCount: number;
  trailCount: number;
  lineCount: number;
  voicedCount: number;
  videoCount: number;
  speakers: string[];
  cgs: CgEntry[];
  scenes: StoryScene[];
}

export interface ChapterI18n {
  id: string;
  lang: LangCode;
  title: string;
  synopsis: string;
  storyUnitCount: number;
  trailCount: number;
  isPartial?: boolean;
  translatedLines?: number;
  totalLines?: number;
  progress?: number;
  cgs?: CgEntry[];
  scenes: Array<Omit<StoryScene, 'lines'>>;
  lines: Array<{
    lineId: string;
    sceneId: string;
    speakerId: string | null;
    speakerName?: string | null;
    type: LineType;
    text: string;
    imageUrl?: string;
    cgId?: string | null;
  }>;
}

export interface ViChapterProgress {
  title: string;
  titleVi: string | null;
  categoryId: string;
  translatedLines: number;
  totalLines: number;
  percent: number;
  complete: boolean;
}

export interface ViStatusData {
  lang: string;
  status: string;
  message: string;
  translatedChapters: number;
  completeChapters?: number;
  partialChapters?: number;
  totalChapters: number;
  totalLinesTranslated?: number;
  totalLines?: number;
  overallPercent?: number;
  chapters?: string[];
  progressByChapter?: Record<string, ViChapterProgress>;
}

export type FactionId = 'foundation' | 'manus' | 'apeiron' | 'zeno' | 'civilian';

export interface Speaker {
  id: string;
  name: string;
  nameEn: string | null;
  nameJa: string | null;
  nameKo: string | null;
  nameCn: string | null;
  nameTw: string | null;
  nameVi: string | null;
  portraitUrl: string | null;
  faction?: FactionId;
  color: string;
  lineCount: number;
  chapterCount: number;
  isImportant: boolean;
}

export interface NameVariantPair {
  en: string;
  hv: string;
  kind: string;
  key: string;
}

export interface NameVariants {
  version: string;
  pairs: NameVariantPair[];
}
