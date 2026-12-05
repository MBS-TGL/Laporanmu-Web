import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { useProfile } from '../../shared/hooks/useProfile'
import { logAudit } from '../../shared/utils/auditLogger'
import { changePassword, signOutEverywhere, updateMyProfile, type MyProfileInput } from './api'

export function useUpdateMyProfile() {
  const qc = useQueryClient()
  const { profile } = useProfile()

  return useMutation({
    mutationFn: (input: MyProfileInput) => updateMyProfile(input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['profile'] })
      void logAudit({
        action: 'UPDATE',
        source: 'AUTH',
        tableName: 'profiles',
        recordId: profile?.id ?? null,
        newData: { self_profile: true },
      })
    },
  })
}

export function useChangePassword() {
  const { profile } = useProfile()

  return useMutation({
    mutationFn: ({ current, next }: { current: string; next: string }) => {
      if (!profile?.email) throw new Error('Email akun tidak ditemukan')
      return changePassword(profile.email, current, next)
    },
    onSuccess: () => {
      void logAudit({
        action: 'UPDATE',
        source: 'AUTH',
        tableName: 'profiles',
        recordId: profile?.id ?? null,
        newData: { password_changed: true },
      })
    },
  })
}

export function useSignOutEverywhere() {
  const navigate = useNavigate()

  return useMutation({
    mutationFn: signOutEverywhere,
    onSuccess: () => navigate('/login', { replace: true }),
  })
}
