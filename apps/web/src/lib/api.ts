import { hc } from 'hono/client'
import type { AppType } from '@booking/api/app'

// API の型（AppType）をもとにしたクライアント。
// URL や返り値に型がつくので、API が変わるとこのクライアントを使う場所で型エラーになる
export const api = hc<AppType>('/').api
