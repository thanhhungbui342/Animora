'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import { login, type AuthState } from '@/app/api/auth/actions'
import { GoogleLoginButton } from '@/components/auth/google-login-button'

const initialState: AuthState = {}

export default function LoginPage() {
  const [state, formAction, isPending] = useActionState(login, initialState)

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md space-y-6 rounded-xl bg-white p-8 shadow-sm border border-gray-100">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900">Đăng nhập Animora</h1>
          <p className="mt-1 text-sm text-gray-500">
            Chào mừng bạn quay lại hệ thống phòng khám
          </p>
        </div>

        {/* Hiển thị thông báo lỗi nếu có */}
        {state.error && (
          <div className="rounded-lg bg-red-50 p-3 text-sm text-red-600 border border-red-200">
            {state.error}
          </div>
        )}

        <form action={formAction} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Email</label>
            <input
              name="email"
              type="email"
              required
              placeholder="you@example.com"
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Mật khẩu</label>
            <input
              name="password"
              type="password"
              required
              placeholder="••••••••"
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="w-full rounded-lg bg-blue-600 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
          >
            {isPending ? 'Đang xử lý...' : 'Đăng nhập'}
          </button>
        </form>

        <div className="relative flex items-center justify-center">
          <div className="w-full border-t border-gray-200" />
          <span className="bg-white px-3 text-xs text-gray-400 uppercase">Hoặc</span>
          <div className="w-full border-t border-gray-200" />
        </div>

        <GoogleLoginButton />

        <p className="text-center text-sm text-gray-600">
          Chưa có tài khoản?{' '}
          <Link href="/dang-ki" className="font-medium text-blue-600 hover:underline">
            Đăng ký ngay
          </Link>
        </p>
      </div>
    </div>
  )
}