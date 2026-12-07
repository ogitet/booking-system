// PostgreSQL のエラーを見分ける。
// Drizzle は DB のエラーを DrizzleQueryError で包み、PostgreSQL の元のエラーを cause に入れる。
// 元のエラーの code（SQLSTATE）で、どの制約に違反したのかが分かる

// よく使うエラーのコード（https://www.postgresql.org/docs/current/errcodes-appendix.html）
export const PG_ERROR = {
  uniqueViolation: '23505', // ユニーク制約の違反（同じ値がすでにある）
  exclusionViolation: '23P01', // 排他制約の違反（⑦ の予約のダブルブッキング）
} as const

export function getPgErrorCode(error: unknown): string | undefined {
  // cause をたどりながら、code を持っているエラーを探す
  let current: unknown = error
  while (current instanceof Error) {
    if ('code' in current && typeof current.code === 'string') {
      return current.code
    }
    current = current.cause
  }
  return undefined
}
