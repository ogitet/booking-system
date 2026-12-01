import { createBrowserRouter } from 'react-router'
import { RequireStaff } from '@/components/require-staff'
import { RootLayout } from '@/components/root-layout'
import { AdminHomePage } from '@/pages/admin/home'
import { HomePage } from '@/pages/home'
import { LoginPage } from '@/pages/login'
import { SignUpPage } from '@/pages/sign-up'

// 画面の一覧（docs/requirements.md の「画面一覧」に対応する）
export const router = createBrowserRouter([
  {
    // すべての画面で共通のヘッダーを表示する
    element: <RootLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/sign-up', element: <SignUpPage /> },
      { path: '/login', element: <LoginPage /> },
      {
        // スタッフだけが見られる画面
        element: <RequireStaff />,
        children: [{ path: '/admin', element: <AdminHomePage /> }],
      },
    ],
  },
])
