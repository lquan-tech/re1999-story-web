// @ts-check
import { defineConfig } from 'astro/config';
import fs from 'node:fs';
import path from 'node:path';

import preact from '@astrojs/preact';
import tailwindcss from '@tailwindcss/vite';

/**
 * Serves ./wiki-data/* during `astro dev` and `astro preview` without copying
 * hundreds of static JSON files into dist/ (in production, JSON lives on R2).
 */
function serveLocalWikiData() {
  const wikiDataDir = path.resolve(process.cwd(), 'wiki-data');

  const attach = (middlewares) => {
    middlewares.use('/wiki-data', (req, res, next) => {
      const reqUrl = (req.url || '/').split('?')[0];
      const relPath = decodeURIComponent(reqUrl).replace(/^\/+/, '');
      const fullPath = path.resolve(wikiDataDir, relPath);
      if (!fullPath.startsWith(wikiDataDir) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
        return next();
      }
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Access-Control-Allow-Origin', '*');
      fs.createReadStream(fullPath).pipe(res);
    });
  };

  return {
    name: 'serve-local-wiki-data',
    configureServer(server) {
      attach(server.middlewares);
    },
    configurePreviewServer(server) {
      attach(server.middlewares);
    },
  };
}

// https://astro.build/config
export default defineConfig({
  output: 'static',
  integrations: [preact()],
  vite: {
    plugins: [tailwindcss(), serveLocalWikiData()],
  },
});
