interface KvNamespaceLike {
  get(key: string, type?: 'text'): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

interface SyncEnv {
  SYNC_KV?: KvNamespaceLike;
}

interface SyncRequestContext {
  request: Request;
  env: SyncEnv;
}

const CODE_RE = /^[A-Z0-9-]{4,24}$/;
const TTL_30_DAYS = 60 * 60 * 24 * 30;
const MAX_PAYLOAD_BYTES = 512 * 1024;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}

function normalizeCode(raw: string | null | undefined): string {
  return (raw || '').trim().toUpperCase();
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}

export async function onRequestGet({ request, env }: SyncRequestContext): Promise<Response> {
  if (!env.SYNC_KV) {
    return jsonResponse(
      { error: 'SYNC_KV binding is not configured on this Cloudflare Pages deployment.' },
      503
    );
  }
  const url = new URL(request.url);
  const code = normalizeCode(url.searchParams.get('code'));
  if (!CODE_RE.test(code)) {
    return jsonResponse({ error: 'Invalid sync code format.' }, 400);
  }

  const raw = await env.SYNC_KV.get(`sync:${code}`, 'text');
  if (!raw) {
    return jsonResponse({ error: `Sync code "${code}" not found or expired.` }, 404);
  }

  try {
    const parsed = JSON.parse(raw);
    return jsonResponse({ ok: true, ...parsed }, 200);
  } catch {
    return jsonResponse({ error: 'Corrupted sync record.' }, 500);
  }
}

export async function onRequestPost({ request, env }: SyncRequestContext): Promise<Response> {
  if (!env.SYNC_KV) {
    return jsonResponse(
      { error: 'SYNC_KV binding is not configured on this Cloudflare Pages deployment.' },
      503
    );
  }

  const textBody = await request.text();
  if (textBody.length > MAX_PAYLOAD_BYTES) {
    return jsonResponse({ error: 'Sync payload exceeds 512 KB limit.' }, 413);
  }

  let body: { syncCode?: string; data?: unknown };
  try {
    body = JSON.parse(textBody);
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const code = normalizeCode(body.syncCode);
  if (!CODE_RE.test(code)) {
    return jsonResponse({ error: 'Invalid syncCode (expected e.g. R199-7K9A).' }, 400);
  }
  if (!body.data || typeof body.data !== 'object') {
    return jsonResponse({ error: 'Missing sync data object.' }, 400);
  }

  const savedAt = Date.now();
  const record = { syncCode: code, data: body.data, savedAt };
  await env.SYNC_KV.put(`sync:${code}`, JSON.stringify(record), { expirationTtl: TTL_30_DAYS });
  return jsonResponse({ ok: true, syncCode: code, savedAt }, 200);
}
