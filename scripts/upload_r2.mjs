#!/usr/bin/env node
/**
 * Upload wiki-data/ JSON files to Cloudflare R2 bucket `re1999-wiki-data`.
 * Usage:
 *   node scripts/upload_r2.mjs [--dry-run] [--bucket re1999-wiki-data] [--prefix wiki-data] [--concurrency 8]
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

function parseArgs(argv) {
  const opts = {
    dryRun: false,
    bucket: 're1999-wiki-data',
    prefix: 'wiki-data',
    dir: path.resolve(process.cwd(), 'wiki-data'),
    concurrency: 8,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--bucket') opts.bucket = argv[++i];
    else if (a === '--prefix') opts.prefix = argv[++i];
    else if (a === '--dir') opts.dir = path.resolve(argv[++i]);
    else if (a === '--concurrency') opts.concurrency = Math.max(1, Number(argv[++i]) || 8);
  }
  return opts;
}

function walkFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walkFiles(full));
    else if (entry.isFile()) results.push(full);
  }
  return results.sort();
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!fs.existsSync(opts.dir)) {
    console.error(`Directory not found: ${opts.dir}`);
    process.exit(1);
  }
  const files = walkFiles(opts.dir);
  console.log(`Found ${files.length} files in ${opts.dir} (bucket=${opts.bucket}, prefix=${opts.prefix})`);

  if (opts.dryRun) {
    for (const f of files.slice(0, 15)) {
      const rel = path.relative(opts.dir, f).replace(/\\/g, '/');
      console.log(`[dry-run] ${f} -> ${opts.bucket}/${opts.prefix}/${rel}`);
    }
    if (files.length > 15) console.log(`... and ${files.length - 15} more files`);
    return;
  }

  let idx = 0;
  let uploaded = 0;
  const npxCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';

  async function worker() {
    while (idx < files.length) {
      const file = files[idx++];
      const rel = path.relative(opts.dir, file).replace(/\\/g, '/');
      const key = `${opts.prefix}/${rel}`;
      const cacheControl = rel === 'story_index.json'
        ? 'public, max-age=300'
        : 'public, max-age=86400';

      await execFileAsync(npxCmd, [
        'wrangler', 'r2', 'object', 'put',
        `${opts.bucket}/${key}`,
        '--file', file,
        '--content-type', 'application/json; charset=utf-8',
        '--cache-control', cacheControl,
        '--remote',
      ]);
      uploaded++;
      if (uploaded % 50 === 0 || uploaded === files.length) {
        console.log(`Uploaded ${uploaded}/${files.length}`);
      }
    }
  }

  await Promise.all(Array.from({ length: opts.concurrency }, () => worker()));
  console.log('R2 upload complete.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
