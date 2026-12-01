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
const queryClient = new QueryClient()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)
