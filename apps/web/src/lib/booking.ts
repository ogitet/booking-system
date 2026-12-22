import { useQuery } from '@tanstack/react-query'
import { useMatch } from 'react-router'
import { api, readErrorMessage } from '@/lib/api'

export function useBookingPath() {
  return useMatch('/admin/*') ? '/admin/booking' : '/booking'
}

export function useMenus() {
  return useQuery({
    queryKey: ['menus'],
    queryFn: async () => {
      const res = await api.menus.$get()
      if (!res.ok) throw new Error(await readErrorMessage(res, 'メニューを読み込めませんでした'))
      return res.json()
    },
  })
}

export function useStaffs() {
  return useQuery({
    queryKey: ['staffs'],
    queryFn: async () => {
      const res = await api.staffs.$get()
      if (!res.ok) throw new Error(await readErrorMessage(res, 'スタッフを読み込めませんでした'))
      return res.json()
    },
  })
}
