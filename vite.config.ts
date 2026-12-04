import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import {
  backgroundRemovalData,
  backgroundRemovalDependencies,
} from './build/backgroundRemovalData.ts';
import { BACKGROUND_REMOVAL_CACHE, BACKGROUND_REMOVAL_FOLDER } from './src/domain/config.ts';

const PAPER = '#f4f1ea';

/**
 * Content Security Policy: nichts von fremden Servern, keine Inline-Skripte, kein 'unsafe-eval'.
 * Nur im Produktions-Build, weil der Dev-Server Inline-Skripte braucht.
 * - 'wasm-unsafe-eval': WebAssembly des Freistellens.
 * - blob: bei connect-src und worker-src: Die Freistellen-Bibliothek lädt ihre WASM-Datei und ihren
 *   Hilfsprozess als lokale blob:-Adressen (kein Netzverkehr).
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  "connect-src 'self' blob:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

function contentSecurityPolicy(): Plugin {
  return {
    name: 'kleiderschrank:csp',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY },
        injectTo: 'head-prepend',
      },
    ],
  };
}

export default defineConfig({
  // Relative Pfade, damit die App auch unter dem Unterpfad /kleiderschrank/ läuft.
  base: './',
  plugins: [
    react(),
    contentSecurityPolicy(),
    backgroundRemovalDependencies(),
    backgroundRemovalData(),
    VitePWA({
      registerType: 'autoUpdate',
      // Die Registrierung kommt aus src/register-sw.ts, nicht als Inline-Skript (CSP).
      injectRegister: false,
      includeAssets: ['icons/apple-touch-icon.png'],
      manifest: {
        name: 'Kleiderschrank',
        short_name: 'Kleiderschrank',
        description: 'Meine Kleidung, Outfit-Vorschläge und was ich lange nicht getragen habe',
        lang: 'de',
        display: 'standalone',
        orientation: 'portrait',
        start_url: './',
        scope: './',
        background_color: PAPER,
        theme_color: PAPER,
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Alles, was die App braucht, liegt im Cache: Code, Stile und Seite (Icons über das Manifest).
        globPatterns: ['**/*.{js,css,html}'],
        // Modell und WASM des Freistellens sind groß und gehören nicht in die Installation: Sie
        // werden erst beim ersten Freistellen geladen und dann zur Laufzeit zwischengespeichert.
        globIgnores: [`${BACKGROUND_REMOVAL_FOLDER}/**`],
        runtimeCaching: [
          {
            urlPattern: new RegExp(`/${BACKGROUND_REMOVAL_FOLDER}/`),
            handler: 'CacheFirst',
            options: {
              cacheName: BACKGROUND_REMOVAL_CACHE,
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
  ],
});
