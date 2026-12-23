import { createBrowserRouter, Navigate } from 'react-router'
import { RequireRole } from '@/components/require-role'
import { RootLayout } from '@/components/root-layout'
import { AdminLayout } from '@/components/admin-layout'
import { ForgotPasswordPage } from '@/pages/forgot-password'
import { BookingDatePage, BookingMenusPage, BookingStaffsPage } from '@/pages/booking'
import { BookingConfirmPage, BookingCompletePage } from '@/pages/booking-confirm'
import { ReservationsPage } from '@/pages/reservations'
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
      { path: '/booking/menus', element: <BookingMenusPage /> },
      { path: '/booking/staffs', element: <BookingStaffsPage /> },
      { path: '/booking/date', element: <BookingDatePage /> },
      {
        element: <RequireRole role="customer" />,
        children: [
          { path: '/mypage', element: <ReservationsPage /> },
          { path: '/booking/confirm', element: <BookingConfirmPage /> },
          { path: '/booking/complete', element: <BookingCompletePage /> },
        ],
      },
      { path: '/sign-up', element: <SignUpPage /> },
      { path: '/login', element: <LoginPage /> },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
      {
        // スタッフだけが見られる画面
        element: <RequireRole role="staff" />,
        children: [
          {
            path: '/admin',
            element: <AdminLayout />,
            children: [
              { index: true, element: <Navigate to="reservations" replace /> },
              { path: 'reservations', element: <ReservationsPage admin /> },
              { path: 'booking/menus', element: <BookingMenusPage /> },
              { path: 'booking/staffs', element: <BookingStaffsPage /> },
              { path: 'booking/date', element: <BookingDatePage /> },
              { path: 'booking/confirm', element: <BookingConfirmPage /> },
              {
                path: 'menus',
                lazy: async () => ({
                  Component: (await import('@/pages/admin/menus')).AdminMenusPage,
                }),
              },
              {
                path: 'business-hours',
                lazy: async () => ({
                  Component: (await import('@/pages/admin/business-hours')).AdminBusinessHoursPage,
                }),
              },
              {
                path: 'staffs',
                lazy: async () => ({
                  Component: (await import('@/pages/admin/staffs')).AdminStaffsPage,
                }),
              },
              {
                path: 'staffs/:id',
                lazy: async () => ({
                  Component: (await import('@/pages/admin/staff-detail')).AdminStaffDetailPage,
                }),
              },
            ],
          },
        ],
      },
    ],
  },
])
