import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    // The browser only ever talks to one origin, so the session cookie needs no CORS.
    proxy: { '/api': process.env.API_URL || 'http://localhost:5001' },
  },
});
