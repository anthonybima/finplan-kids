import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { createRequire } from 'node:module';
const { metaCsp } = createRequire(import.meta.url)('./security.config.cjs');

/** Web build only: strict CSP + no-index meta tags (hosts should ALSO send the headers from scripts-gen-headers.cjs). */
const webSecurity = (): Plugin => ({
  name: 'kids-web-security',
  transformIndexHtml: (html) => html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${metaCsp}" />\n    <meta name="robots" content="noindex, nofollow, noarchive" />\n    <meta name="referrer" content="no-referrer" />`),
});
const BUILD = (process.env.GITHUB_SHA || '').slice(0, 12) || `local-${Date.now()}`;
const versionFile = (): Plugin => ({ name: 'kids-version', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD, at: new Date().toISOString() }) }); } });

// Modes: default → dist/ · web → dist-web/ (hosting, hardened)
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), ...(mode === 'web' ? [webSecurity(), versionFile()] : [])],
  // npm run dev: run `PUBLIC_URL=http://localhost:5173 DATA_DIR=./.data PORT=8080 node server/server.mjs` and /api is proxied to it
  server: { proxy: { '/api': 'http://localhost:8080' } },
  define: { __BUILD__: JSON.stringify(BUILD) },
  build: { outDir: mode === 'web' ? 'dist-web' : 'dist', chunkSizeWarningLimit: 2000, sourcemap: false },
}));
