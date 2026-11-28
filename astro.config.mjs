// @ts-check
import { defineConfig } from 'astro/config';
import fs from 'node:fs';
import path from 'node:path';

import preact from '@astrojs/preact';
import tailwindcss from '@tailwindcss/vite';

/**
 * @typedef {{ use: (pathOrHandler: any, handler?: any) => void }} ConnectServer
 * @typedef {{ middlewares: ConnectServer }} DevServer
 * @typedef {import('node:http').IncomingMessage} IncomingMessage
 * @typedef {import('node:http').ServerResponse} ServerResponse
 */

/**
 * Serves ./wiki-data/* locally and rewrites /chapter/:id and /speaker/:id
 * to their static shell pages during `astro dev` and `astro preview`
 * (mirroring Cloudflare Pages public/_redirects).
 * @returns {any}
 */
function localDevPlugin() {
  const wikiDataDir = path.resolve(process.cwd(), 'wiki-data');

  /** @param {ConnectServer} middlewares */
  const attachWiki = (middlewares) => {
    middlewares.use(
      '/wiki-data',
      /** @param {IncomingMessage} req @param {ServerResponse} res @param {() => void} next */
      (req, res, next) => {
        const reqUrl = (req.url || '/').split('?')[0];
        const relPath = decodeURIComponent(reqUrl).replace(/^\/+/, '');
        const fullPath = path.resolve(wikiDataDir, relPath);
        if (!fullPath.startsWith(wikiDataDir) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
          return next();
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Access-Control-Allow-Origin', '*');
        fs.createReadStream(fullPath).pipe(res);
      }
    );
  };

  return {
    name: 're1999-local-dev',
    /** @param {DevServer} server */
    configureServer(server) {
      attachWiki(server.middlewares);
      server.middlewares.use(
        /** @param {IncomingMessage} req @param {ServerResponse} _res @param {() => void} next */
        (req, _res, next) => {
          const raw = req.url || '/';
          const [pathname, qs] = raw.split('?');
          const suffix = qs ? `?${qs}` : '';
          if (/^\/chapter\/[^/]+\/?$/.test(pathname)) {
            req.url = `/chapter/${suffix}`;
          } else if (/^\/speaker\/[^/]+\/?$/.test(pathname)) {
            req.url = `/speaker/${suffix}`;
          } else if (/^\/translation(\/.*)?$/.test(pathname)) {
            req.url = `/translation/${suffix}`;
          }
          next();
        }
      );
    },
    /** @param {DevServer} server */
    configurePreviewServer(server) {
      attachWiki(server.middlewares);
      const distDir = path.resolve(process.cwd(), 'dist');
      server.middlewares.use(
        /** @param {IncomingMessage} req @param {ServerResponse} res @param {() => void} next */
        (req, res, next) => {
          const pathname = (req.url || '/').split('?')[0];
          if (/^\/chapter\/[^/]+\/?$/.test(pathname)) {
            const target = path.join(distDir, 'chapter', 'index.html');
            if (fs.existsSync(target)) {
              res.setHeader('Content-Type', 'text/html; charset=utf-8');
              fs.createReadStream(target).pipe(res);
              return;
            }
          } else if (/^\/speaker\/[^/]+\/?$/.test(pathname)) {
            const target = path.join(distDir, 'speaker', 'index.html');
            if (fs.existsSync(target)) {
              res.setHeader('Content-Type', 'text/html; charset=utf-8');
              fs.createReadStream(target).pipe(res);
              return;
            }
          } else if (/^\/translation(\/.*)?$/.test(pathname)) {
            const target = path.join(distDir, 'translation', 'index.html');
            if (fs.existsSync(target)) {
              res.setHeader('Content-Type', 'text/html; charset=utf-8');
              fs.createReadStream(target).pipe(res);
              return;
            }
          }
          next();
        }
      );
    },
  };
}

// https://astro.build/config
export default defineConfig({
  output: 'static',
  integrations: [preact()],
  vite: {
    plugins: [tailwindcss(), localDevPlugin()],
  },
});
