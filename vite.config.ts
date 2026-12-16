import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    // Jangan pernah menaruh aset sebagai base64 di CSS/JS: subset font
    // cyrillic-ext Plus Jakarta (1,7 KB) dulu ter-inline ke CSS render-blocking
    // dan selalu diunduh padahal tak dipakai. Semua aset jadi file sendiri
    // yang bisa di-cache terpisah.
    assetsInlineLimit: 0,
  },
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
    // Batas bawaan `waitFor` dinaikkan di sini (lihat src/testSetup.ts).
    setupFiles: ['./src/testSetup.ts'],
    // Batas per-test bawaan Vitest 5000ms. Komponen AntD (Modal, Drawer, Select)
    // butuh 2-3 detik untuk dirender di jsdom, dan saat suite penuh berjalan
    // paralel prosesnya berebut CPU sehingga test yang lolos sendirian bisa
    // kehabisan waktu. Naikkan batasnya, jangan tambal per test.
    testTimeout: 20000,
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
