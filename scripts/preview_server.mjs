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
  const pathname = decodeURIComponent((req.url || '/').split('?')[0]);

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
