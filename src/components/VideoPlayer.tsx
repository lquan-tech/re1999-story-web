interface VideoPlayerProps {
  videoUrl?: string | null;
  title?: string;
}

function isEmbedUrl(url: string): boolean {
  return /youtube\.com|youtu\.be|vimeo\.com|bilibili\.com/i.test(url);
}

export function VideoPlayer({ videoUrl, title = 'Scene Cutscene' }: VideoPlayerProps) {
  if (!videoUrl) {
    return (
      <div class="surface-card rounded-xl p-5">
        <div class="flex items-center gap-3">
          <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-brass)] bg-[var(--accent-brass-soft)] text-lg text-[var(--accent-brass)]">
            ▶
          </span>
          <div>
            <h3 class="font-display text-lg font-semibold text-[var(--text-primary)]">{title}</h3>
            <p class="mt-0.5 text-xs text-[var(--text-muted)]">
              No public cutscene stream is linked for this scene (game cutscene assets are excluded in MVP).
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div class="surface-card overflow-hidden rounded-xl p-3">
      <div class="mb-2 flex items-center justify-between px-1">
        <span class="font-display text-base font-semibold text-[var(--text-primary)]">{title}</span>
        <span class="font-mono-meta text-[10px] text-[var(--accent-brass)] uppercase">Cutscene</span>
      </div>
      {isEmbedUrl(videoUrl) ? (
        <div class="aspect-video w-full overflow-hidden rounded-lg bg-black">
          <iframe
            src={videoUrl}
            title={title}
            class="h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      ) : (
        <video
          src={videoUrl}
          controls
          preload="metadata"
          class="aspect-video w-full rounded-lg bg-black"
        />
      )}
    </div>
  );
}
