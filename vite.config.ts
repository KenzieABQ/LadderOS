/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { memoryStore, respond, storeFromEnv } from './api/online.ts';

// SINGLE=1 builds one self-contained page (dist-single/index.html) with every script, style and font
// inlined, for hosts that serve a single file or run pages in a sandboxed frame. See scripts/inline.cjs.
const single = !!process.env.SINGLE;

// `npm run dev` and `npm run preview` answer /api/online themselves, the same way the Vercel function does.
// Matches live in memory unless Upstash Redis variables are set in the shell.
function onlineApi(): Plugin {
  const store = storeFromEnv() ?? memoryStore();
  const mount = (use: (fn: (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse, next: () => void) => void) => void) =>
    use((req, res, next) => {
      const url = new URL(req.url ?? '/', 'http://local');
      if (url.pathname !== '/api/online') return next();
      const send = async (body: Record<string, unknown>) => {
        const r = await respond(store, body);
        res.statusCode = r.status;
        res.setHeader('Content-Type', 'application/json');
        res.end(await r.text());
      };
      if (req.method === 'GET') {
        if (url.searchParams.has('health')) { res.setHeader('Content-Type', 'application/json'); res.end('{"ok":true,"storage":true}'); return; }
        void send({ action: 'view', code: url.searchParams.get('code') ?? '', since: url.searchParams.get('since') ?? 0 });
        return;
      }
      let raw = '';
      req.on('data', (c) => (raw += c));
      req.on('end', () => {
        let body: Record<string, unknown> = {};
        try { body = JSON.parse(raw || '{}'); } catch { /* answered as a bad request below */ }
        void send(body);
      });
    });
  return {
    name: 'ladderbound-online',
    configureServer(server) { mount((fn) => { server.middlewares.use(fn); }); },
    configurePreviewServer(server) { mount((fn) => { server.middlewares.use(fn); }); },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), onlineApi()],
  build: single
    ? {
        outDir: 'dist-single',
        // every asset is inlined except the old .woff font fallbacks: browsers that run this game all read .woff2
        assetsInlineLimit: (file: string) => !file.endsWith('.woff'),
        cssCodeSplit: false,
        chunkSizeWarningLimit: 4000,
        rolldownOptions: { output: { codeSplitting: false } },
      }
    : {
        rolldownOptions: {
          output: {
            // React and the other libraries change rarely, so they get a chunk the browser can keep
            codeSplitting: { groups: [{ name: 'vendor', test: /node_modules/ }] },
          },
        },
      },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    testTimeout: 120000,
  },
});
