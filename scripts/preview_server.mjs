#!/usr/bin/env node
/**
 * Local Cloudflare Pages + R2 simulator for `dist/` + `wiki-data/`.
 * Mirrors Cloudflare Pages `_redirects` (/chapter/*, /speaker/*) and `/wiki-data/*`.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const distDir = path.resolve(process.cwd(), 'dist');
const wikiDir = path.resolve(process.cwd(), 'wiki-data');
const localSyncStore = new Map();

const portArgIdx = process.argv.indexOf('--port');
const port = portArgIdx !== -1 ? Number(process.argv[portArgIdx + 1]) || 4321 : 4321;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
};

function sendFile(res, filePath, extraHeaders = {}) {
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    ...extraHeaders,
  });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer((req, res) => {
  const fullUrl = req.url || '/';
  const pathname = decodeURIComponent(fullUrl.split('?')[0]);

  if (pathname === '/api/sync') {
    const cors = {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };
    if (req.method === 'OPTIONS') {
      res.writeHead(204, cors);
      res.end();
      return;
    }
    if (req.method === 'GET') {
      const parsedUrl = new URL(fullUrl, `http://127.0.0.1:${port}`);
      const code = (parsedUrl.searchParams.get('code') || '').trim().toUpperCase();
      if (!/^[A-Z0-9-]{4,24}$/.test(code)) {
        res.writeHead(400, cors);
        res.end(JSON.stringify({ error: 'Invalid sync code format.' }));
        return;
      }
      const stored = localSyncStore.get(code);
      if (!stored) {
        res.writeHead(404, cors);
        res.end(JSON.stringify({ error: `Sync code "${code}" not found.` }));
        return;
      }
      res.writeHead(200, cors);
      res.end(JSON.stringify({ ok: true, ...stored }));
      return;
    }
    if (req.method === 'POST') {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', () => {
        try {
          const parsed = JSON.parse(body || '{}');
          const code = String(parsed.syncCode || '').trim().toUpperCase();
          if (!/^[A-Z0-9-]{4,24}$/.test(code) || !parsed.data || typeof parsed.data !== 'object') {
            res.writeHead(400, cors);
            res.end(JSON.stringify({ error: 'Invalid syncCode or data.' }));
            return;
          }
          if (localSyncStore.size >= 500) {
            const oldestKey = localSyncStore.keys().next().value;
            if (oldestKey) localSyncStore.delete(oldestKey);
          }
          const savedAt = Date.now();
          localSyncStore.set(code, { syncCode: code, data: parsed.data, savedAt });
          res.writeHead(200, cors);
          res.end(JSON.stringify({ ok: true, syncCode: code, savedAt }));
        } catch {
          res.writeHead(400, cors);
          res.end(JSON.stringify({ error: 'Malformed JSON body.' }));
        }
      });
      return;
    }
  }

  if (pathname.startsWith('/wiki-data/')) {
    const rel = pathname.slice('/wiki-data/'.length);
    const full = path.resolve(wikiDir, rel);
    if (full.startsWith(wikiDir) && fs.existsSync(full) && fs.statSync(full).isFile()) {
      return sendFile(res, full, { 'Access-Control-Allow-Origin': '*' });
    }
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  // SPA / Cloudflare Pages _redirects parity
  if (/^\/chapter\/[^/]+\/?$/.test(pathname)) {
    return sendFile(res, path.join(distDir, 'chapter', 'index.html'));
  }
  if (/^\/speaker\/[^/]+\/?$/.test(pathname)) {
    return sendFile(res, path.join(distDir, 'speaker', 'index.html'));
  }
  if (/^\/translation(\/.*)?$/.test(pathname)) {
    return sendFile(res, path.join(distDir, 'translation', 'index.html'));
  }
  if (/^\/sync(\/.*)?$/.test(pathname)) {
    return sendFile(res, path.join(distDir, 'sync', 'index.html'));
  }

  let candidate = path.resolve(distDir, pathname.replace(/^\/+/, ''));
  if (!candidate.startsWith(distDir)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
    candidate = path.join(candidate, 'index.html');
  }
  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    return sendFile(res, candidate);
  }

  res.writeHead(404);
  res.end('Not found');
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Preview server listening at http://127.0.0.1:${port}/`);
});
