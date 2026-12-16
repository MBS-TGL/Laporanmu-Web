import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Plus Jakarta Sans self-host di public/fonts + @font-face di index.css:
// subset latin bisa di-preload dari index.html dan subset cyrillic/vietnamese
// yang tak pernah dipakai tidak ikut ke CSS render-blocking.
// Amiri (Arab) TIDAK diimpor di sini. Font itu hanya dipakai /quran dan rapor
// (layar + cetak), sementara impor di entry memuat 12 berkas font arabic+latinext
// ke CSS global setiap halaman. Pemakainya mengimpor sendiri subset `arabic`.
import { AppProviders } from './core/providers'
import { ErrorBoundary } from './shared/components/ErrorBoundary'
import App from './App'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProviders>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </AppProviders>
  </StrictMode>,
)

// PWA service worker — hanya di production (dev: HMR tidak boleh di-cache)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {
    // Gagal registrasi SW tidak boleh mematikan aplikasi
  })
}
