import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

const demoHead = {
  name: 'demo-head',
  transformIndexHtml: (html) => html.replace(/<title>[^<]*<\/title>/, '<title>GymOS live demo</title>\n    <meta name="claude:search" content="A clickable demo of GymOS, gym management software for a sample gym. Visitors log in as owner, front desk, trainer or member and explore the dashboard, members, check-in, billing with GST invoices, classes, leads, reports and the member app. Dark sidebar app with lime accents; changes are not saved." />'),
};

// `vite build --mode demo` makes a self-contained demo (no server) in dist-demo/
export default defineConfig(({ mode }) => ({
  // The demo is one self-contained HTML file, so it opens anywhere (framed pages, a file on disk)
  plugins: mode === 'demo' ? [react(), demoHead, viteSingleFile()] : [react()],
  base: mode === 'demo' ? './' : '/',
  define: mode === 'demo' ? { 'import.meta.env.VITE_DEMO': JSON.stringify('1') } : {},
  build: mode === 'demo' ? { outDir: 'dist-demo' } : {},
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:5000', '/uploads': 'http://localhost:5000' },
  },
}));
