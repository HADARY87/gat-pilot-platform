import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

function getBuildVersion(): string {
  const iso = new Date().toISOString();
  const day = iso.slice(0, 10).replace(/-/g, '.');
  const hhmm = iso.slice(11, 16).replace(':', '');
  return `v${day}-${hhmm}`;
}

/**
 * Guardrail 3 Build-Time Enforcer:
 * Blocks any direct import of `@supabase/supabase-js` outside `src/lib/supabaseClient.ts`
 * and blocks any import of `supabaseClient` outside `src/services/`.
 */
function enforceDalIsolation(): Plugin {
  return {
    name: 'enforce-dal-isolation',
    enforce: 'pre',
    resolveId(source, importer) {
      if (!importer) return null;
      const normalizedImporter = importer.replace(/\\/g, '/');
      // Only inspect source files under `src/` (skip node_modules & Vite dev HTML synthetic importer)
      if (
        normalizedImporter.includes('/node_modules/') ||
        !normalizedImporter.includes('/src/')
      ) {
        return null;
      }

      if (
        source === '@supabase/supabase-js' &&
        !normalizedImporter.endsWith('/src/lib/supabaseClient.ts')
      ) {
        throw new Error(
          `[Guardrail 3 Violation] "@supabase/supabase-js" may only be imported in src/lib/supabaseClient.ts. Imported from: ${normalizedImporter}`
        );
      }

      if (
        source.includes('supabaseClient') &&
        !normalizedImporter.includes('/src/services/')
      ) {
        throw new Error(
          `[Guardrail 3 Violation] "supabaseClient" may only be imported inside src/services/*.service.ts. Imported from: ${normalizedImporter}`
        );
      }

      return null;
    },
  };
}

export default defineConfig({
  define: {
    __APP_BUILD_VERSION__: JSON.stringify(getBuildVersion()),
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
      },
    },
  },
  plugins: [
    enforceDalIsolation(),
    react(),
    VitePWA({
      // KILL SWITCH (2026-12-30): the old service worker serves a stale app
      // shell on cold loads (direct /labs shows the false offline error and
      // never reaches the new build). selfDestroying replaces /sw.js — same
      // name/scope, do NOT rename — with a worker that skipWaiting()s, then
      // on activate unregisters itself, deletes ALL Cache Storage entries,
      // and reloads its clients from the network. No precache manifest is
      // generated at all in this mode, so index.html cannot be precached.
      // injectRegister:false stops fresh clients from registering the
      // destroyer (which would reload-loop); existing registrations still
      // update to it via the browser's service-worker update check.
      // Keep this deployed until every old client has visited at least
      // once; only then may the PWA be re-enabled (remove selfDestroying +
      // injectRegister and the kill code in src/App.tsx together).
      selfDestroying: true,
      injectRegister: false,
      registerType: 'autoUpdate',
      manifest: false,
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        navigateFallbackDenylist: [/.*/],
        // Belt-and-braces if the PWA is ever re-enabled: never precache the
        // app shell (index.html) or the register script.
        globPatterns: ['**/*.{js,css,ico,png,svg,webmanifest,woff2}'],
        globIgnores: ['**/index.html', '**/registerSW.js'],
        runtimeCaching: [
          {
            // Never serve a cached app shell: a stale index.html points at
            // chunk hashes the latest deploy deleted, which is exactly the
            // cold-load false-offline error. Navigations always go network.
            urlPattern: ({ request }) => request.mode === 'navigate',
            handler: 'NetworkOnly',
          },
          {
            urlPattern: ({ url }) =>
              url.hostname.includes('supabase.co') || url.pathname.startsWith('/rest/v1/'),
            handler: 'NetworkOnly',
          },
        ],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-query': ['@tanstack/react-query'],
          'vendor-supabase': ['@supabase/supabase-js'],
          'vendor-katex': ['katex'],
        },
      },
    },
  },
});
