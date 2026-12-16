import { Spin, Result } from 'antd'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
// (modul ini lazy dari router — jangan diimpor statis oleh entry)
import { useProfile, useSession } from '../hooks/useProfile'
import { useRbac } from '../rbac/useRbac'
import { PendingGate } from './PendingGate'

export function ProtectedRoute() {
  const sessionQuery = useSession()
  const { profile, isLoading } = useProfile()
  const { permissions, isLoading: rbacLoading } = useRbac()
  const location = useLocation()

  if (sessionQuery.isPending || isLoading || rbacLoading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100dvh' }}>
        <Spin size="large" />
      </div>
    )
  }

  if (!sessionQuery.data?.user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  if (!profile) {
    return (
      <Result
        status="warning"
        title="Profil tidak ditemukan"
        subTitle="Akun Anda tidak memiliki profil terdaftar. Hubungi administrator."
      />
    )
  }

  // Akun 'pending' mendapat layar khusus menunggu persetujuan.
  if (profile.role === 'pending') return <PendingGate email={profile.email} />

  // Selain itu, akses ditentukan matriks izin: role kustom yang sudah
  // diberi izin boleh masuk. Role tanpa satu pun izin (dan bukan pending)
  // melihat 403 walau namanya terdaftar di daftar role statis.
  if (profile.role !== 'developer' && permissions.length === 0) {
    return (
      <Result
        status="403"
        title="Akses Ditolak"
        subTitle={`Akun Anda memiliki role "${profile.role}" dan belum diberi akses ke aplikasi ini. Hubungi administrator.`}
      />
    )
  }

  return <Outlet />
}

export function PublicRoute() {
  const sessionQuery = useSession()
  const { isLoading } = useProfile()

  if (sessionQuery.isPending || isLoading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100dvh' }}>
        <Spin size="large" />
      </div>
    )
  }

  if (sessionQuery.data?.user) {
    return <Navigate to="/dashboard" replace />
  }

  return <Outlet />
}
