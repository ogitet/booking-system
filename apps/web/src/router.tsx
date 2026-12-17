import { createBrowserRouter } from 'react-router'
import { RequireStaff } from '@/components/require-staff'
import { RootLayout } from '@/components/root-layout'
import { AdminBusinessHoursPage } from '@/pages/admin/business-hours'
import { AdminHomePage } from '@/pages/admin/home'
import { AdminMenusPage } from '@/pages/admin/menus'
import { AdminStaffDetailPage } from '@/pages/admin/staff-detail'
import { AdminStaffsPage } from '@/pages/admin/staffs'
import { ForgotPasswordPage } from '@/pages/forgot-password'
import { HomePage } from '@/pages/home'
import { LoginPage } from '@/pages/login'
import { ResetPasswordPage } from '@/pages/reset-password'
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
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
      {
        // スタッフだけが見られる画面
        element: <RequireStaff />,
        children: [
          { path: '/admin', element: <AdminHomePage /> },
          { path: '/admin/menus', element: <AdminMenusPage /> },
          { path: '/admin/business-hours', element: <AdminBusinessHoursPage /> },
          { path: '/admin/staffs', element: <AdminStaffsPage /> },
          { path: '/admin/staffs/:id', element: <AdminStaffDetailPage /> },
        ],
      },
    ],
  },
])
