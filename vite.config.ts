import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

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
      registerType: 'prompt',
      manifest: false,
      workbox: {
        cleanupOutdatedCaches: true,
        navigateFallbackDenylist: [/^\/api\//, /supabase/i, /^\/robots\.txt$/i, /^\/sitemap\.xml$/i],
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webmanifest,woff2}'],
        runtimeCaching: [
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
