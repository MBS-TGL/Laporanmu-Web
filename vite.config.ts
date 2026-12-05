import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    strictPort: true,
    watch: {
      usePolling: true,
      interval: 300,
    },
  },
  test: {
    environment: 'jsdom',
    // Shell pengguna bisa mewarisi NODE_ENV=production; paksa build dev React
    // agar `act` tersedia untuk @testing-library/react.
    env: {
      NODE_ENV: 'test',
      // Unit test tidak memanggil jaringan; nilai ini hanya agar modul
      // supabase.ts tidak melempar saat CI tidak punya .env.local.
      VITE_SUPABASE_URL: 'http://localhost:54321',
      VITE_SUPABASE_ANON_KEY: 'test-anon-key',
    },
  },
  // Catatan: vendor splitting (advancedChunks/manualChunks) sudah dicoba dan
  // JUSTRU membengkakkan output di rolldown-vite (tree-shaking antd rusak) —
  // jangan ditambahkan lagi tanpa pengukuran.
})
