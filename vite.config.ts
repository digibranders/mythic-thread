import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { devApi } from './server/dev-api.js';

/** The pages with a clean address, each served from its HTML shell. Vercel uses the same map in vercel.json. */
const CLEAN_PAGES: Readonly<Record<string, string>> = {
  '/sketchbook': '/sketchbook.html',
  '/returns': '/returns.html',
  '/privacy': '/privacy.html',
  '/terms': '/terms.html',
};

const cleanAddresses = (): Plugin => {
  const rewrite = (req: { url?: string }, _res: unknown, next: () => void): void => {
    const [path = '', query] = (req.url ?? '').split('?');
    const target = CLEAN_PAGES[path];
    if (target !== undefined) req.url = query === undefined ? target : `${target}?${query}`;
    next();
  };
  return {
    name: 'clean-page-addresses',
    configureServer(server) {
      server.middlewares.use(rewrite);
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewrite);
    },
  };
};

export default defineConfig(({ mode }) => ({
  // the local stand-in for the Vercel functions; keys come from .env.local, which git ignores
  plugins: [react(), devApi(loadEnv(mode, process.cwd(), 'CASHFREE_')), cleanAddresses()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
    // the shop, the returns policy and the page shoppers land on after paying
    rollupOptions: { input: { main: 'index.html', returns: 'returns.html', privacy: 'privacy.html', terms: 'terms.html', order: 'order.html', sketchbook: 'sketchbook.html' } },
  },
}));
