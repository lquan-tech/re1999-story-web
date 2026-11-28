import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useStore } from '@nanostores/preact';
import QRCode from 'qrcode';
import {
  $isSyncOpen,
  $progress,
  $settings,
  $syncMeta,
  applySyncBundle,
  decodeSyncPayloadFromBase64,
  encodeSyncPayloadToBase64,
  exportSyncBundle,
  generateSyncCode,
  pullCloudSync,
  pushCloudSync,
  updateSyncMeta,
} from '../stores/appStore';

interface SyncModalProps {
  onNavigate?: (path: string) => void;
}

export function SyncModal({ onNavigate }: SyncModalProps) {
  const open = useStore($isSyncOpen);
  const settings = useStore($settings);
  const progress = useStore($progress);
  const syncMeta = useStore($syncMeta);

  const [tab, setTab] = useState<'qr' | 'cloud'>('qr');
  const [qrSvg, setQrSvg] = useState<string>('');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [importText, setImportText] = useState('');
  const [codeInput, setCodeInput] = useState(syncMeta.syncCode || '');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string; resumePath?: string | null } | null>(
    null
  );
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (syncMeta.syncCode && !codeInput) {
      setCodeInput(syncMeta.syncCode);
    }
  }, [syncMeta.syncCode]);

  useEffect(() => {
    if (!open) return;
    setFeedback(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') $isSyncOpen.set(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const transferUrl = useMemo(() => {
    if (!open || typeof window === 'undefined') return '';
    const bundle = exportSyncBundle();
    const encoded = encodeSyncPayloadToBase64(bundle);
    return `${window.location.origin}/sync#data=${encoded}`;
  }, [open, settings, progress]);

  useEffect(() => {
    if (!open || tab !== 'qr' || !transferUrl) return;
    let cancelled = false;
    QRCode.toString(transferUrl, {
      type: 'svg',
      margin: 2,
      width: 200,
      color: { dark: '#1f1b16', light: '#fbf8f1' },
    })
      .then((svg) => {
        if (!cancelled) setQrSvg(svg);
      })
      .catch(() => {
        if (!cancelled) setQrSvg('');
      });
    return () => {
      cancelled = true;
    };
  }, [open, tab, transferUrl]);

  if (!open) return null;

  const bookmarkCount = Object.keys(progress).length;

  const handleCopyTransferUrl = () => {
    if (!transferUrl) return;
    navigator.clipboard?.writeText(transferUrl).then(() => {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    }).catch(() => {});
  };

  const handleDownloadBackup = () => {
    const bundle = exportSyncBundle();
    const dateStr = new Date().toISOString().slice(0, 10);
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `re1999_backup_${dateStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback({ kind: 'ok', text: `Đã xuất file re1999_backup_${dateStr}.json (${bookmarkCount} chương).` });
  };

  const handleRestoreFromString = (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed) {
      setFeedback({ kind: 'err', text: 'Vui lòng dán link đồng bộ (#data=...) hoặc nội dung JSON.' });
      return;
    }
    try {
      const parsed = decodeSyncPayloadFromBase64(trimmed) ?? JSON.parse(trimmed);
      const res = applySyncBundle(parsed, 'merge');
      updateSyncMeta({ lastSyncedAt: Date.now() });
      setImportText('');
      setFeedback({
        kind: 'ok',
        text: `Đã khôi phục cài đặt và ${res.chapterCount} chương đã đánh dấu.`,
        resumePath: res.resumePath,
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không thể đọc dữ liệu khôi phục.',
      });
    }
  };

  const handleFileChange = (e: Event) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        handleRestoreFromString(reader.result);
      }
      input.value = '';
    };
    reader.readAsText(file);
  };

  const handleGenerateCode = () => {
    const nextCode = generateSyncCode();
    setCodeInput(nextCode);
    updateSyncMeta({ syncCode: nextCode });
  };

  const handleCloudPush = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const targetCode = codeInput.trim().toUpperCase() || generateSyncCode();
      setCodeInput(targetCode);
      const res = await pushCloudSync(targetCode);
      setFeedback({
        kind: 'ok',
        text: `Đã đẩy tiến độ (${bookmarkCount} chương) lên đám mây với mã ${res.syncCode}.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Đồng bộ đám mây thất bại.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCloudPull = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await pullCloudSync(codeInput);
      setCodeInput(res.syncCode);
      setFeedback({
        kind: 'ok',
        text: `Đã đồng bộ về máy từ mã ${res.syncCode} (${res.chapterCount} chương).`,
        resumePath: res.resumePath,
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không kéo được dữ liệu từ mã đồng bộ.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleJumpToResumed = (path: string) => {
    $isSyncOpen.set(false);
    if (onNavigate) {
      onNavigate(path);
    } else if (typeof window !== 'undefined') {
      window.location.href = path;
    }
  };

  return (
    <div
      class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 safe-pb"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sync-modal-title"
    >
      <div
        class="fixed inset-0 bg-black/65 backdrop-blur-xs"
        onClick={() => $isSyncOpen.set(false)}
      />

      <div class="surface-card brass-frame relative z-10 w-full max-w-xl rounded-2xl p-4 sm:p-6">
        <div class="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-3">
          <div>
            <h2 id="sync-modal-title" class="font-display text-2xl font-bold text-[var(--text-primary)]">
              Đồng Bộ Đa Thiết Bị
            </h2>
            <p class="text-xs text-[var(--text-muted)]">
              Chuyển tiến độ đọc ({bookmarkCount} chương) &amp; cài đặt giữa PC, điện thoại và máy tính bảng.
            </p>
          </div>
          <button
            type="button"
            onClick={() => $isSyncOpen.set(false)}
            aria-label="Close sync dialog"
            class="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
          >
            ✕
          </button>
        </div>

        {/* Method Tabs */}
        <div class="mt-3.5 grid grid-cols-2 gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1">
          <button
            type="button"
            onClick={() => {
              setTab('qr');
              setFeedback(null);
            }}
            class={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
              tab === 'qr'
                ? 'bg-[var(--accent-brass)] text-[#121110]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            QR &amp; File JSON (Offline)
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('cloud');
              setFeedback(null);
            }}
            class={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
              tab === 'cloud'
                ? 'bg-[var(--accent-brass)] text-[#121110]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Mã Đồng Bộ Cloud (KV)
          </button>
        </div>

        {feedback && (
          <div
            class={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
              feedback.kind === 'ok'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500'
                : 'border-[var(--accent-crimson)]/40 bg-[var(--accent-crimson)]/10 text-[var(--accent-crimson)]'
            }`}
          >
            <span>{feedback.text}</span>
            {feedback.resumePath && (
              <button
                type="button"
                onClick={() => handleJumpToResumed(feedback.resumePath!)}
                class="rounded-md bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-[#121110]"
              >
                Mở chương vừa đọc →
              </button>
            )}
          </div>
        )}

        <div class="mt-4 max-h-[62dvh] space-y-4 overflow-y-auto pr-1">
          {tab === 'qr' ? (
            <>
              <div class="flex flex-col items-center gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:flex-row sm:items-start">
                <div class="shrink-0 overflow-hidden rounded-xl border border-[var(--border-brass)] bg-[#fbf8f1] p-2 shadow-sm">
                  {qrSvg ? (
                    <div
                      class="h-40 w-40 [&>svg]:h-full [&>svg]:w-full"
                      aria-label="QR Code chuyển giao tiến độ đọc"
                      dangerouslySetInnerHTML={{ __html: qrSvg }}
                    />
                  ) : (
                    <div class="flex h-40 w-40 items-center justify-center text-xs text-[#786e5f]">
                      Đang tạo QR...
                    </div>
                  )}
                </div>

                <div class="min-w-0 flex-1 space-y-2.5 text-xs">
                  <div class="font-semibold text-[var(--text-primary)]">
                    Quét QR bằng điện thoại để chuyển ngay
                  </div>
                  <p class="leading-relaxed text-[var(--text-secondary)]">
                    Dữ liệu được nén trực tiếp vào đường dẫn <code class="text-[var(--accent-brass)]">/sync#data=...</code> (100% phía trình duyệt, không qua máy chủ). Quét xong điện thoại tự khôi phục cài đặt và mở đúng cảnh bạn đang đọc dở.
                  </p>
                  <div class="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleCopyTransferUrl}
                      class="rounded-lg bg-[var(--accent-brass)] px-3 py-1.5 text-xs font-semibold text-[#121110] hover:opacity-90"
                    >
                      {copiedUrl ? 'Đã sao chép link!' : 'Sao chép link đồng bộ'}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadBackup}
                      class="rounded-lg border border-[var(--border-brass)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-brass)]"
                    >
                      Xuất file sao lưu (JSON)
                    </button>
                  </div>
                </div>
              </div>

              <div class="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="text-xs font-semibold text-[var(--text-primary)]">
                    Nhập file sao lưu hoặc dán Link / JSON
                  </span>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleFileChange}
                    class="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    class="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent-brass)] hover:border-[var(--border-brass)]"
                  >
                    Chọn file .json từ máy
                  </button>
                </div>

                <textarea
                  rows={2}
                  value={importText}
                  onInput={(e) => setImportText((e.target as HTMLTextAreaElement).value)}
                  placeholder="Dán link /sync#data=... hoặc nội dung file JSON backup tại đây..."
                  class="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
                <div class="flex justify-end">
                  <button
                    type="button"
                    onClick={() => handleRestoreFromString(importText)}
                    class="rounded-lg border border-[var(--border-brass)] bg-[var(--accent-brass-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-brass)]"
                  >
                    Khôi phục dữ liệu
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div class="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
              <div>
                <label htmlFor="cloud-sync-code" class="block text-xs font-semibold text-[var(--text-primary)]">
                  Mã Đồng Bộ 6+ ký tự (Lưu trữ Cloudflare KV · 30 ngày)
                </label>
                <div class="mt-2 flex flex-wrap gap-2">
                  <input
                    id="cloud-sync-code"
                    type="text"
                    value={codeInput}
                    maxLength={24}
                    placeholder="Ví dụ: R199-7K9A"
                    onInput={(e) => setCodeInput((e.target as HTMLInputElement).value.toUpperCase())}
                    class="font-mono-meta min-w-[160px] flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-sm font-bold tracking-wider text-[var(--accent-brass)] uppercase"
                  />
                  <button
                    type="button"
                    onClick={handleGenerateCode}
                    class="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-brass)]"
                  >
                    Tạo mã ngẫu nhiên
                  </button>
                </div>
              </div>

              <div class="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCloudPush}
                  class="rounded-xl bg-[var(--accent-brass)] px-4 py-2.5 text-xs font-semibold text-[#121110] transition hover:opacity-90 disabled:opacity-50"
                >
                  {busy ? 'Đang xử lý...' : '↑ Đẩy tiến độ lên Cloud'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCloudPull}
                  class="rounded-xl border border-[var(--border-brass)] bg-[var(--bg-elevated)] px-4 py-2.5 text-xs font-semibold text-[var(--accent-brass)] transition hover:bg-[var(--accent-brass-soft)] disabled:opacity-50"
                >
                  {busy ? 'Đang xử lý...' : '↓ Kéo tiến độ về máy'}
                </button>
              </div>

              <label class="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2.5 text-xs text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={syncMeta.autoSync}
                  onChange={(e) =>
                    updateSyncMeta({ autoSync: (e.target as HTMLInputElement).checked })
                  }
                  class="h-4 w-4 accent-[var(--accent-brass)]"
                />
                <span>Tự động đồng bộ nền lên Cloud khi chuyển cảnh hoặc đọc xong chương</span>
              </label>

              {syncMeta.lastSyncedAt && (
                <p class="font-mono-meta text-[11px] text-[var(--text-muted)]">
                  Lần đồng bộ gần nhất: {new Date(syncMeta.lastSyncedAt).toLocaleString()}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
