import { useEffect } from 'preact/hooks';
import type { CgEntry } from '../types/story';

interface CGGalleryProps {
  cgs: CgEntry[];
  activeCg: CgEntry | null;
  onSelectCg: (cg: CgEntry | null) => void;
  onJumpToScene?: (sceneId: string) => void;
}

export function CGGallery({ cgs, activeCg, onSelectCg, onJumpToScene }: CGGalleryProps) {
  useEffect(() => {
    if (!activeCg) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSelectCg(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeCg, onSelectCg]);

  return (
    <section aria-label="Chapter CG and Fragment Gallery" class="space-y-4">
      {cgs.length === 0 ? (
        <div class="surface-card rounded-xl p-6 text-center">
          <p class="font-display text-lg font-semibold text-[var(--text-primary)]">
            No embedded CG assets in this chapter
          </p>
          <p class="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
            To respect Bluepoch&apos;s copyright, proprietary game CGs are not mirrored on R2 unless publicly linked in the compendium (e.g. fragment icons).
          </p>
        </div>
      ) : (
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cgs.map((cg, idx) => (
            <div key={`${cg.id}-${idx}`} class="surface-card overflow-hidden rounded-xl">
              <button
                type="button"
                onClick={() => onSelectCg(cg)}
                class="block w-full overflow-hidden bg-[#f3eee4] p-2"
              >
                <img
                  src={cg.url}
                  alt={cg.caption || cg.id}
                  loading="lazy"
                  class="h-44 w-full object-contain transition hover:scale-[1.03]"
                />
              </button>
              <div class="border-t border-[var(--border-hairline)] p-3">
                <div class="font-mono-meta text-[10px] text-[var(--accent-brass)]">{cg.id}</div>
                <div class="mt-0.5 truncate text-xs font-medium text-[var(--text-primary)]">
                  {cg.sceneTitle}
                </div>
                {onJumpToScene && (
                  <button
                    type="button"
                    onClick={() => onJumpToScene(cg.sceneId)}
                    class="mt-2 text-[11px] font-medium text-[var(--accent-brass)] hover:underline"
                  >
                    Jump to scene →
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {activeCg && (
        <div
          class="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`CG preview: ${activeCg.id}`}
        >
          <div class="fixed inset-0 bg-black/80 backdrop-blur-xs" onClick={() => onSelectCg(null)} />
          <div class="surface-card brass-frame relative z-10 max-h-[90vh] w-full max-w-3xl overflow-hidden rounded-2xl p-4">
            <div class="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2">
              <div>
                <div class="font-mono-meta text-xs text-[var(--accent-brass)]">{activeCg.id}</div>
                <div class="text-xs text-[var(--text-muted)]">{activeCg.sceneTitle}</div>
              </div>
              <button
                type="button"
                onClick={() => onSelectCg(null)}
                aria-label="Close image preview"
                class="rounded-lg px-2 py-1 text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                ✕
              </button>
            </div>
            <div class="mt-3 flex max-h-[72vh] items-center justify-center overflow-auto rounded-lg bg-[#f3eee4] p-3">
              <img src={activeCg.url} alt={activeCg.caption || activeCg.id} class="max-h-[68vh] w-auto object-contain" />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
