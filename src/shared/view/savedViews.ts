import { useState } from 'react'

export interface SavedView {
  id: string
  name: string
  /** Query string tanpa `?` — sumber yang sama dengan address bar. */
  query: string
  createdAt: string
}

/** Batas tampilan per pengguna — lebih dari ini yang terlama dibuang. */
export const MAX_SAVED_VIEWS = 20

function storageKey(scope: string, userId: string): string {
  return `${scope}_views:${userId}`
}

function read(scope: string, userId: string): SavedView[] {
  try {
    const raw = localStorage.getItem(storageKey(scope, userId))
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (v): v is SavedView =>
        typeof v === 'object' &&
        v !== null &&
        typeof (v as SavedView).id === 'string' &&
        typeof (v as SavedView).name === 'string' &&
        typeof (v as SavedView).query === 'string',
    )
  } catch {
    // Mode privat, kuota penuh, atau data rusak: halaman tetap jalan tanpa tampilan tersimpan.
    return []
  }
}

function write(scope: string, userId: string, views: SavedView[]): void {
  try {
    localStorage.setItem(storageKey(scope, userId), JSON.stringify(views))
  } catch {
    // Gagal menyimpan tidak boleh menggagalkan halaman; pemanggil tetap dapat daftar baru.
  }
}

export function loadSavedViews(scope: string, userId: string | undefined): SavedView[] {
  if (!userId) return []
  return read(scope, userId)
}

/** Nama unik divalidasi UI sebelum memanggil ini. */
export function saveSavedView(
  scope: string,
  userId: string,
  name: string,
  query: string,
): SavedView[] {
  const entry: SavedView = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    name: name.trim(),
    query,
    createdAt: new Date().toISOString(),
  }
  const next = [entry, ...read(scope, userId)].slice(0, MAX_SAVED_VIEWS)
  write(scope, userId, next)
  return next
}

export function deleteSavedView(scope: string, userId: string, id: string): SavedView[] {
  const next = read(scope, userId).filter((v) => v.id !== id)
  write(scope, userId, next)
  return next
}

/**
 * Daftar tampilan tersimpan milik pengguna. Profil datang async: saat `userId`
 * berubah, daftar dimuat ulang dengan penyesuaian state saat render (bukan
 * effect berisi setState).
 */
export function useSavedViews(scope: string, userId: string | undefined) {
  const [views, setViews] = useState<SavedView[]>(() => loadSavedViews(scope, userId))
  const [owner, setOwner] = useState(userId)
  if (owner !== userId) {
    setOwner(userId)
    setViews(loadSavedViews(scope, userId))
  }

  const [saveOpen, setSaveOpen] = useState(false)

  const save = (name: string, query: string) => {
    if (!userId) return
    setViews(saveSavedView(scope, userId, name, query))
    setSaveOpen(false)
  }

  const remove = (id: string) => {
    if (!userId) return
    setViews(deleteSavedView(scope, userId, id))
  }

  return { views, saveOpen, setSaveOpen, save, remove }
}
