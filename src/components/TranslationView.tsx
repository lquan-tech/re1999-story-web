import { useMemo, useState } from 'preact/hooks';
import { useStore } from '@nanostores/preact';
import {
  flattenChapters,
  getChapterViBadge,
  getLocalizedCategoryLabel,
} from '../lib/dataClient';
import { $settings, updateSetting } from '../stores/appStore';
import type { NameVariants, StoryIndex, ViStatusData } from '../types/story';

interface TranslationViewProps {
  index: StoryIndex | null;
  viStatus: ViStatusData | null;
  variants: NameVariants | null;
  onNavigate?: (path: string) => void;
}

const KIND_LABELS: Record<string, string> = {
  all: 'Tất cả',
  character: 'Nhân vật',
  org: 'Tổ chức',
  location: 'Địa danh',
  term: 'Thuật ngữ',
  title: 'Danh hiệu',
};

export function TranslationView({ index, viStatus, variants, onNavigate }: TranslationViewProps) {
  const settings = useStore($settings);
  const [glossaryQuery, setGlossaryQuery] = useState('');
  const [selectedKind, setSelectedKind] = useState<string>('all');

  const allChapters = useMemo(() => (index ? flattenChapters(index) : []), [index]);

  const chapterProgressRows = useMemo(() => {
    const out: Array<{
      id: string;
      title: string;
      titleVi: string | null;
      categoryLabel: string;
      translatedLines: number;
      totalLines: number;
      percent: number;
      complete: boolean;
    }> = [];
    if (!index) return out;
    for (const cat of index.categories) {
      const catLabel = getLocalizedCategoryLabel(cat, settings.lang);
      for (const grp of cat.groups) {
        for (const ch of grp.chapters) {
          const badge = getChapterViBadge(ch, viStatus);
          if (badge.hasVi) {
            out.push({
              id: ch.id,
              title: ch.title,
              titleVi: viStatus?.progressByChapter?.[ch.id]?.titleVi ?? ch.titleVi,
              categoryLabel: catLabel,
              translatedLines: badge.translatedLines,
              totalLines: badge.totalLines,
              percent: badge.percent,
              complete: badge.complete,
            });
          }
        }
      }
    }
    return out.sort((a, b) => {
      if (a.complete !== b.complete) return a.complete ? -1 : 1;
      if (b.percent !== a.percent) return b.percent - a.percent;
      return a.id.localeCompare(b.id);
    });
  }, [index, viStatus, settings.lang]);

  const categoryStats = useMemo(() => {
    if (!index) return [];
    return index.categories.map((cat) => {
      let complete = 0;
      let partial = 0;
      let totalChapters = 0;
      let translatedLines = 0;
      let totalLines = 0;

      for (const grp of cat.groups) {
        for (const ch of grp.chapters) {
          totalChapters += 1;
          const badge = getChapterViBadge(ch, viStatus);
          totalLines += badge.totalLines;
          if (badge.hasVi) {
            translatedLines += Math.min(badge.translatedLines, badge.totalLines);
            if (badge.complete) complete += 1;
            else partial += 1;
          }
        }
      }
      const percent = totalLines > 0 ? Math.round((translatedLines * 10000) / totalLines) / 100 : 0;
      return {
        id: cat.id,
        label: getLocalizedCategoryLabel(cat, settings.lang),
        labelVi: cat.labelVi,
        complete,
        partial,
        totalChapters,
        translatedLines,
        totalLines,
        percent,
      };
    });
  }, [index, viStatus, settings.lang]);

  const overall = useMemo(() => {
    const totalChapters = categoryStats.reduce((s, c) => s + c.totalChapters, 0) || allChapters.length;
    const completeChapters = categoryStats.reduce((s, c) => s + c.complete, 0);
    const partialChapters = categoryStats.reduce((s, c) => s + c.partial, 0);
    const translatedLines =
      viStatus?.totalLinesTranslated ?? categoryStats.reduce((s, c) => s + c.translatedLines, 0);
    const totalLines = viStatus?.totalLines ?? categoryStats.reduce((s, c) => s + c.totalLines, 0);
    const percent = totalLines > 0 ? Math.round((translatedLines * 10000) / totalLines) / 100 : 0;
    return {
      totalChapters,
      completeChapters,
      partialChapters,
      translatedLines,
      totalLines,
      percent,
    };
  }, [categoryStats, allChapters.length, viStatus]);

  const availableKinds = useMemo(() => {
    const set = new Set<string>(['all']);
    for (const p of variants?.pairs || []) {
      if (p.kind) set.add(p.kind);
    }
    return Array.from(set);
  }, [variants]);

  const filteredGlossary = useMemo(() => {
    const q = glossaryQuery.trim().toLowerCase();
    return (variants?.pairs || []).filter((pair) => {
      if (selectedKind !== 'all' && pair.kind !== selectedKind) return false;
      if (!q) return true;
      return [pair.en, pair.hv, pair.key, pair.kind]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [variants, glossaryQuery, selectedKind]);

  const openChapterInVi = (e: Event, chapterId: string) => {
    e.preventDefault();
    updateSetting('lang', 'vi');
    if (onNavigate) {
      onNavigate(`/chapter/${chapterId}`);
    } else if (typeof window !== 'undefined') {
      window.location.href = `/chapter/${chapterId}`;
    }
  };

  if (!index) {
    return (
      <div class="mx-auto max-w-5xl space-y-4 py-6">
        <div class="h-44 animate-pulse rounded-2xl bg-[var(--bg-elevated)]" />
        <div class="h-64 animate-pulse rounded-2xl bg-[var(--bg-elevated)]" />
      </div>
    );
  }

  return (
    <div class="mx-auto max-w-5xl space-y-8 pb-16">
      {/* Header & Overall Progress */}
      <section class="surface-card brass-frame rounded-2xl p-6 sm:p-7">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="font-mono-meta inline-flex items-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-500">
            PHASE 3 · TIẾNG VIỆT CỘNG ĐỒNG
          </span>
          <span class="font-mono-meta text-xs text-[var(--text-muted)]">
            {overall.completeChapters} hoàn chỉnh · {overall.partialChapters} đang dịch / {overall.totalChapters} chương
          </span>
        </div>

        <h1 class="font-display mt-3 text-3xl font-bold text-[var(--text-primary)] sm:text-4xl">
          Tiến Độ Dịch Tiếng Việt &amp; Từ Điển Thuật Ngữ
        </h1>
        <p class="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
          Theo dõi tiến độ Việt hóa theo từng tuyến truyện của <em>Reverse: 1999</em> và tra cứu bảng thống nhất thuật ngữ Anh ↔ 简体中文 ↔ Hán-Việt / Tiếng Việt.
        </p>

        {/* Master Progress Bar */}
        <div class="mt-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
          <div class="flex flex-wrap items-baseline justify-between gap-2 text-xs">
            <span class="font-semibold text-[var(--text-primary)]">
              Tiến độ toàn dự án ({overall.translatedLines.toLocaleString()} / {overall.totalLines.toLocaleString()} dòng)
            </span>
            <span class="font-mono-meta text-sm font-bold text-emerald-500">{overall.percent}%</span>
          </div>
          <div class="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
            <div
              class="h-full rounded-full bg-gradient-to-r from-emerald-500 to-[var(--accent-brass)] transition-all"
              style={{ width: `${Math.max(overall.percent, overall.translatedLines > 0 ? 1.5 : 0)}%` }}
            />
          </div>
          <p class="mt-2.5 text-[11px] text-[var(--text-muted)]">
            CLI Pipeline:{' '}
            <code class="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[var(--accent-brass)]">
              python scripts/vi_pipeline.py export --chapter &lt;id&gt;
            </code>{' '}
            → dịch file <code class="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5">translations/vi/&lt;id&gt;.jsonl</code> →{' '}
            <code class="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[var(--accent-brass)]">
              import --all
            </code>
          </p>
        </div>
      </section>

      {/* Progress By Category */}
      <section aria-label="Tiến độ theo danh mục" class="space-y-3">
        <h2 class="font-display text-2xl font-bold text-[var(--text-primary)]">
          Tiến độ theo Danh mục (Category)
        </h2>
        <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {categoryStats.map((cat) => (
            <div key={cat.id} class="surface-card rounded-xl p-4">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <h3 class="text-sm font-bold text-[var(--text-primary)]">{cat.label}</h3>
                  <p class="text-[11px] text-[var(--text-muted)]">{cat.labelVi}</p>
                </div>
                <span class="font-mono-meta text-xs font-bold text-[var(--accent-brass)]">
                  {cat.percent.toFixed(2)}%
                </span>
              </div>

              <div class="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                <div
                  class="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${Math.max(cat.percent, cat.translatedLines > 0 ? 2 : 0)}%` }}
                />
              </div>

              <div class="font-mono-meta mt-2.5 flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                <span>
                  {cat.complete} xong · {cat.partial} dở / {cat.totalChapters} ch
                </span>
                <span>
                  {cat.translatedLines.toLocaleString()} / {cat.totalLines.toLocaleString()}l
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Active Translated / In-Progress Chapters */}
      <section aria-label="Danh sách chương đã và đang dịch" class="space-y-3">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <h2 class="font-display text-2xl font-bold text-[var(--text-primary)]">
            Các chương Đã dịch &amp; Đang dịch Tiếng Việt ({chapterProgressRows.length})
          </h2>
          <span class="text-xs text-[var(--text-muted)]">
            Bấm để mở ngay với chế độ Tiếng Việt (tự động fallback [EN] cho dòng chưa dịch)
          </span>
        </div>

        <div class="grid gap-3.5 sm:grid-cols-2">
          {chapterProgressRows.map((ch) => (
            <a
              key={ch.id}
              href={`/chapter/${ch.id}`}
              onClick={(e) => openChapterInVi(e, ch.id)}
              class="surface-card group flex flex-col justify-between rounded-xl p-4 transition hover:border-[var(--accent-brass)]"
            >
              <div>
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex items-center gap-2">
                    <span class="font-mono-meta rounded border border-[var(--border-brass)] bg-[var(--accent-brass-soft)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--accent-brass)]">
                      #{ch.id}
                    </span>
                    <span class="text-[11px] text-[var(--text-muted)]">{ch.categoryLabel}</span>
                  </div>
                  <span
                    class={`font-mono-meta rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                      ch.complete
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-500'
                        : 'border-amber-500/40 bg-amber-500/15 text-amber-400'
                    }`}
                  >
                    {ch.complete ? 'Đã dịch 100% (VI)' : `Đang dịch một phần (${ch.percent}%)`}
                  </span>
                </div>

                <h3 class="font-display mt-2.5 text-xl font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-brass)]">
                  {ch.titleVi || ch.title}
                </h3>
                {ch.titleVi && ch.titleVi !== ch.title && (
                  <p class="text-xs text-[var(--text-muted)]">{ch.title}</p>
                )}
              </div>

              <div class="mt-4 space-y-2 border-t border-[var(--border-hairline)] pt-3">
                <div class="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                  <div
                    class={`h-full rounded-full ${ch.complete ? 'bg-emerald-500' : 'bg-amber-400'}`}
                    style={{ width: `${ch.percent}%` }}
                  />
                </div>
                <div class="flex items-center justify-between text-xs">
                  <span class="font-mono-meta text-[11px] text-[var(--text-muted)]">
                    {ch.translatedLines.toLocaleString()} / {ch.totalLines.toLocaleString()} dòng
                  </span>
                  <span class="font-semibold text-[var(--accent-brass)]">Đọc bản VI →</span>
                </div>
              </div>
            </a>
          ))}
        </div>
      </section>

      {/* Terminology & Character Name Glossary */}
      <section aria-label="Từ điển Thuật ngữ và Nhân vật" class="surface-card rounded-2xl p-5 sm:p-6">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 class="font-display text-2xl font-bold text-[var(--text-primary)]">
              Từ điển Thuật ngữ &amp; Nhân vật ({filteredGlossary.length}/{variants?.pairs.length ?? 0})
            </h2>
            <p class="mt-1 text-xs text-[var(--text-secondary)]">
              Đối chiếu chuẩn EN ↔ 简体中文 ↔ Hán-Việt / Tiếng Việt từ <code class="text-[var(--accent-brass)]">name_variants.json</code>.
            </p>
          </div>

          <div class="relative w-full sm:w-72">
            <label htmlFor="glossary-search" class="sr-only">
              Tìm kiếm thuật ngữ tiếng Anh, tiếng Trung hoặc Hán-Việt
            </label>
            <input
              id="glossary-search"
              type="search"
              value={glossaryQuery}
              onInput={(e) => setGlossaryQuery((e.target as HTMLInputElement).value)}
              placeholder="Tra cứu: Storm, 重塑之手, Vertin..."
              class="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-2 pr-3 pl-9 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
            <svg
              class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--text-muted)]"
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

        {/* Kind Filter Pills */}
        <div class="mt-3 flex flex-wrap gap-1.5">
          {availableKinds.map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => setSelectedKind(kind)}
              class={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                selectedKind === kind
                  ? 'bg-[var(--accent-brass)] text-[#121110]'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-brass)]'
              }`}
            >
              {KIND_LABELS[kind] || kind}
            </button>
          ))}
        </div>

        <div class="mt-4 overflow-x-auto rounded-xl border border-[var(--border-hairline)]">
          <table class="w-full min-w-[540px] border-collapse text-left text-xs">
            <thead class="bg-[var(--bg-surface)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              <tr>
                <th class="border-b border-[var(--border-hairline)] px-2.5 py-2.5 sm:px-3.5">English (EN)</th>
                <th class="border-b border-[var(--border-hairline)] px-2.5 py-2.5 sm:px-3.5">简体中文 (ZH-CN)</th>
                <th class="border-b border-[var(--border-hairline)] px-2.5 py-2.5 sm:px-3.5">Hán-Việt / Thuật ngữ VI</th>
                <th class="border-b border-[var(--border-hairline)] px-2.5 py-2.5 sm:px-3.5">Nhóm</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[var(--border-hairline)]">
              {filteredGlossary.length === 0 ? (
                <tr>
                  <td colSpan={4} class="px-4 py-6 text-center text-[var(--text-muted)]">
                    Không tìm thấy thuật ngữ phù hợp với &ldquo;{glossaryQuery}&rdquo;.
                  </td>
                </tr>
              ) : (
                filteredGlossary.map((pair, idx) => (
                  <tr key={`${pair.en}-${pair.key}-${idx}`} class="hover:bg-[var(--bg-surface)]/60">
                    <td class="px-2.5 py-2.5 font-semibold text-[var(--text-primary)] sm:px-3.5">{pair.en}</td>
                    <td class="px-2.5 py-2.5 text-[var(--text-secondary)] sm:px-3.5">{pair.key}</td>
                    <td class="px-2.5 py-2.5 font-medium text-[var(--accent-brass)] sm:px-3.5">{pair.hv}</td>
                    <td class="px-2.5 py-2.5 sm:px-3.5">
                      <span class="font-mono-meta rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                        {KIND_LABELS[pair.kind] || pair.kind}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
