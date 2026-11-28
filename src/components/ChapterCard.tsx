import { useStore } from '@nanostores/preact';
import { getChapterViBadge, getLocalizedChapterSummary } from '../lib/dataClient';
import { $progress, $settings } from '../stores/appStore';
import type { ChapterSummary, Speaker, ViStatusData } from '../types/story';
import { SpeakerAvatar } from './SpeakerAvatar';

interface ChapterCardProps {
  chapter: ChapterSummary;
  categoryLabel?: string;
  speakersMap?: Record<string, Speaker> | null;
  viStatus?: ViStatusData | null;
  onNavigate?: (path: string) => void;
}

export function ChapterCard({ chapter, categoryLabel, speakersMap, viStatus, onNavigate }: ChapterCardProps) {
  const settings = useStore($settings);
  const progress = useStore($progress);
  const loc = getLocalizedChapterSummary(chapter, settings.lang);
  const saved = progress[chapter.id];
  const viInfo = getChapterViBadge(chapter, viStatus);

  const topSpeakers = chapter.speakers
    .filter((id) => id !== 'unknown')
    .slice(0, 4)
    .map((id) => speakersMap?.[id])
    .filter(Boolean) as Speaker[];

  const handleClick = (e: Event) => {
    if (onNavigate) {
      e.preventDefault();
      onNavigate(`/chapter/${chapter.id}`);
    }
  };

  return (
    <a
      href={`/chapter/${chapter.id}`}
      onClick={handleClick}
      class="surface-card group flex flex-col justify-between rounded-xl p-4 transition duration-200 hover:-translate-y-0.5 hover:border-[var(--accent-brass)]"
    >
      <div>
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <span class="font-mono-meta rounded border border-[var(--border-brass)] bg-[var(--accent-brass-soft)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--accent-brass)]">
              #{chapter.id}
            </span>
            {categoryLabel && (
              <span class="text-[11px] font-medium text-[var(--text-muted)]">{categoryLabel}</span>
            )}
          </div>
          <div class="flex items-center gap-1.5">
            {viInfo.hasVi && (
              <span
                title={
                  viInfo.complete
                    ? 'Đã dịch 100% (VI)'
                    : `Đang dịch một phần (VI Partial — ${viInfo.percent}%)`
                }
                class={`font-mono-meta rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                  viInfo.complete
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-500'
                    : 'border-amber-500/40 bg-amber-500/15 text-amber-400'
                }`}
              >
                {viInfo.complete ? 'VI 100%' : `VI ${Math.round(viInfo.percent)}%`}
              </span>
            )}
            {saved && (
              <span class="font-mono-meta rounded-full bg-[var(--accent-crimson)]/15 px-2 py-0.5 text-[10px] font-medium text-[var(--accent-crimson)]">
                Resume
              </span>
            )}
          </div>
        </div>

        <h3 class="font-display mt-2.5 text-xl font-bold leading-snug text-[var(--text-primary)] group-hover:text-[var(--accent-brass)]">
          {loc.title}
        </h3>

        {loc.synopsis ? (
          <p class="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
            {loc.synopsis}
          </p>
        ) : (
          <p class="mt-1.5 text-xs italic text-[var(--text-muted)]">
            {chapter.storyUnitCount} story units · {chapter.lineCount.toLocaleString()} lines
          </p>
        )}
      </div>

      <div class="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
        <div class="flex items-center -space-x-1.5">
          {topSpeakers.map((spk) => (
            <span key={spk.id} class="rounded-full bg-[var(--bg-elevated)] ring-2 ring-[var(--bg-elevated)]">
              <SpeakerAvatar speaker={spk} size="xs" />
            </span>
          ))}
        </div>

        <div class="font-mono-meta flex items-center gap-2 text-[10px] text-[var(--text-muted)]">
          <span>{chapter.storyUnitCount}u</span>
          {chapter.trailCount > 0 && <span>· {chapter.trailCount}t</span>}
          <span>· {chapter.lineCount.toLocaleString()}l</span>
          <span class="rounded border border-[var(--border-hairline)] px-1 py-0.5 uppercase">
            {chapter.hasEn ? 'Global' : 'CN'}
          </span>
        </div>
      </div>
    </a>
  );
}
