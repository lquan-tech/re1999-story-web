import type { StoryChoice } from '../types/story';

interface ChoiceButtonProps {
  choice: StoryChoice;
  displayText: string;
  subText?: string | null;
  visited?: boolean;
  onSelect: (choice: StoryChoice) => void;
}

export function ChoiceButton({ choice, displayText, subText, visited = false, onSelect }: ChoiceButtonProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect(choice)}
      class="group flex w-full items-center gap-3 rounded-xl border border-[var(--border-brass)] bg-[var(--bg-choice)] px-4 py-3 text-left transition hover:-translate-y-0.5 hover:border-[var(--accent-brass)] hover:bg-[var(--accent-brass-soft)]"
    >
      <span class="font-mono-meta flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--border-brass)] bg-[var(--bg-elevated)] text-xs font-bold text-[var(--accent-brass)] group-hover:bg-[var(--accent-brass)] group-hover:text-[#121110]">
        {choice.index}
      </span>
      <span class="min-w-0 flex-1">
        <span class="flex flex-wrap items-center gap-1.5 text-sm font-medium text-[var(--text-primary)]">
          {choice.fallbackLang && (
            <span class="font-mono-meta rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1 py-0.5 text-[10px] text-[var(--text-muted)]">
              [{choice.fallbackLang}]
            </span>
          )}
          <span>{displayText}</span>
        </span>
        {subText && subText !== displayText && (
          <span class="mt-0.5 block text-xs text-[var(--text-muted)]">
            {subText}
          </span>
        )}
      </span>
      {visited && (
        <span class="font-mono-meta rounded px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
          Visited
        </span>
      )}
      <span class="text-xs text-[var(--accent-brass)] transition group-hover:translate-x-0.5" aria-hidden="true">
        →
      </span>
    </button>
  );
}
