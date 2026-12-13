/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

// SINGLE=1 builds one self-contained page (dist-single/index.html) with every script, style and font
// inlined, for hosts that serve a single file or run pages in a sandboxed frame. See scripts/inline.cjs.
const single = !!process.env.SINGLE;

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: single
    ? {
        outDir: 'dist-single',
        assetsInlineLimit: () => true,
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
