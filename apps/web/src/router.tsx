import { createBrowserRouter } from 'react-router'
import { RootLayout } from '@/components/root-layout'
import { HomePage } from '@/pages/home'
import { SignUpPage } from '@/pages/sign-up'

// 画面の一覧（docs/requirements.md の「画面一覧」に対応する）
export const router = createBrowserRouter([
  {
    // すべての画面で共通のヘッダーを表示する
    element: <RootLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/sign-up', element: <SignUpPage /> },
    ],
  },
])
