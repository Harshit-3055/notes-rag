import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Proxy API calls to the Express server so the browser only ever talks to
    // one origin, and the Anthropic key stays in the server process.
    proxy: {
      '/api': 'http://localhost:8787',
    },
  },
});
