import { hc } from 'hono/client'
import type { AppType } from '@booking/api/app'

// API の型（AppType）をもとにしたクライアント。
// URL や返り値に型がつくので、API が変わるとこのクライアントを使う場所で型エラーになる
export const api = hc<AppType>('/', {
  // 通信そのものに失敗したとき（オフライン・サーバーが落ちているなど）、fetch は英語のエラー（"Failed to fetch"）を投げる。
  // そのまま画面に出ないように、日本語のエラーに置き換える
  fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
    try {
      return await fetch(input, init)
    } catch {
      throw new Error('通信できませんでした。インターネットの接続を確認して、もう一度お試しください')
    }
  },
}).api

// 失敗したレスポンス（4xx・5xx）から、API が返したエラーの文を取り出す。
// API は { message: '...' } の形でエラーを返す。読み取れないときは fallback を使う
export async function readErrorMessage(res: Response, fallback: string) {
  const body = (await res.json().catch(() => null)) as { message?: unknown } | null
  return typeof body?.message === 'string' ? body.message : fallback
}
