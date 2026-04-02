import { defineConfig } from 'vite';

/**
 * Match only paths like /api/search, /api/quote/..., /api/history/...
 * Do NOT use prefix "/api" alone — it also matches "/api.js" (frontend module filename)
 * and sends that to Express, which breaks loading api.js and can break the app.
 */
const apiProxy = {
  '^/api/': {
    target: 'http://127.0.0.1:3001',
    changeOrigin: true
  }
};

export default defineConfig({
  server: {
    proxy: { ...apiProxy }
  },
  preview: {
    proxy: { ...apiProxy }
  }
});
