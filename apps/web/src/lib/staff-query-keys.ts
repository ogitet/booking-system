export const STAFFS_QUERY_KEY = ['admin', 'staffs'] as const

export function staffQueryKey(id: string) {
  return [...STAFFS_QUERY_KEY, id] as const
}
