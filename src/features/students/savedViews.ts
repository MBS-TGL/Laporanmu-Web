export interface SavedView {
  id: string
  name: string
  /** Query string tanpa `?` — sumber yang sama dengan address bar. */
  query: string
  createdAt: string
}

/** Batas tampilan per pengguna — lebih dari ini yang terlama dibuang. */
export const MAX_SAVED_VIEWS = 20

function storageKey(userId: string): string {
  return `students_views:${userId}`
}

function read(userId: string): SavedView[] {
  try {
    const raw = localStorage.getItem(storageKey(userId))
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
    // Mode privat, kuota penuh, atau data rusak — halaman tetap jalan tanpa tampilan tersimpan.
    return []
  }
}

function write(userId: string, views: SavedView[]): void {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(views))
  } catch {
    // Gagal menyimpan tidak boleh menggagalkan halaman; pemanggil tetap dapat daftar baru.
  }
}

export function loadSavedViews(userId: string | undefined): SavedView[] {
  if (!userId) return []
  return read(userId)
}

/** Nama duplikat ditolak lebih awal oleh UI; di sini hanya menambah entri baru. */
export function saveSavedView(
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
  const next = [entry, ...read(userId)].slice(0, MAX_SAVED_VIEWS)
  write(userId, next)
  return next
}

export function deleteSavedView(userId: string, id: string): SavedView[] {
  const next = read(userId).filter((v) => v.id !== id)
  write(userId, next)
  return next
}
