import { build } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { withStudioContact } from './contact.js'

const path = file => fileURLToPath(new URL(file, import.meta.url))
const forbidden = new Set(['../src/context/AuthContext.jsx', '../src/lib/supabase.js', '../src/services/teamService.js'].map(path))

// Independent build: no environment files, production client, auth listener or
// staff signup code. Static imports are the only way the sample data is loaded.
await build({
  configFile: false,
  root: path('.'),
  base: '/demo/',
  envFile: false,
  envPrefix: 'GYMOS_DEMO_',
  publicDir: false,
  resolve: {
    alias: {
      '@/components/admin/attendance/QrScannerModal': path('qr.jsx'),
      '@/components/admin/members/MemberQrSearchModal': path('qr.jsx'),
      '@/components/admin/trainers/TrainerQrScannerModal': path('qr.jsx'),
      '@/components/admin/trainers/TrainerQrPassModal': path('qr.jsx'),
      '@/context/AuthContext': path('auth.js'),
      '@/lib/supabase': path('client.js'),
      '@/services/teamService': path('team.js'),
      '@': path('../src')
    }
  },
  plugins: [
    react(),
    {
      name: 'gymos-sample-data',
      enforce: 'pre',
      load(id) {
        if (forbidden.has(id) || id.includes('/node_modules/@supabase/')) {
          this.error('Production services are forbidden in the owner demo: ' + id)
        }
        if (id.startsWith(path('fixtures/')) && id.endsWith('.json.gz')) {
          const text = gunzipSync(readFileSync(id)).toString()
          return 'export default ' + JSON.stringify(withStudioContact(id, text))
        }
      }
    }
  ],
  build: { outDir: path('../dist/demo'), emptyOutDir: true, chunkSizeWarningLimit: 2100 }
})
