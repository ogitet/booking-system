import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router/dom'
import { z } from 'zod'
import { router } from './router'
import './index.css'

// Zod のエラーメッセージを日本語にする（自分でメッセージを書いていないエラー用）
z.config(z.locales.ja())

// API から取得したデータのキャッシュを管理する
const queryClient = new QueryClient({
  // オフラインでも送信を一時停止しない。すぐに失敗させて、画面に「通信できませんでした」と出す。
  // （初期値の 'online' だと、接続が戻ったときに自動で送られ、思いがけない変更になることがあるため。Q40）
  defaultOptions: {
    queries: { networkMode: 'always' },
    mutations: { networkMode: 'always' },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)
