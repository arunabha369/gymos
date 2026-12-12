import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `vite build --mode demo` makes a self-contained demo (no server) in dist-demo/
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  base: mode === 'demo' ? './' : '/',
  define: mode === 'demo' ? { 'import.meta.env.VITE_DEMO': JSON.stringify('1') } : {},
  build: mode === 'demo' ? { outDir: 'dist-demo' } : {},
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:5000', '/uploads': 'http://localhost:5000' },
  },
}));
