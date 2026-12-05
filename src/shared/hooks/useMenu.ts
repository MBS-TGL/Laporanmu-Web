import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  fetchMenuFavorites,
  fetchNavBadges,
  pinMenu,
  unpinMenu,
  type NavBadges,
} from '../api/menu'

/** Badge sidebar: ringan, cache 60 detik, refresh 5 menit selama tab terlihat. */
export function useNavBadges(enabled = true) {
  return useQuery<NavBadges>({
    queryKey: ['nav-badges'],
    queryFn: fetchNavBadges,
    enabled,
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
    refetchIntervalInBackground: false,
    retry: false,
  })
}

export function useMenuFavorites() {
  return useQuery({
    queryKey: ['menu-favorites'],
    queryFn: fetchMenuFavorites,
    staleTime: 5 * 60_000,
    retry: false,
  })
}

export function useToggleMenuFavorite() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ itemTo, pinned }: { itemTo: string; pinned: boolean }) =>
      pinned ? unpinMenu(itemTo) : pinMenu(itemTo),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['menu-favorites'] })
    },
  })
}
