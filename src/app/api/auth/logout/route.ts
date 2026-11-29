import { NextResponse } from 'next/server'
import { createClient } from '@/lib/superbase/server'
import { clearSessionCookie } from '@/lib/auth'

export async function POST(request: Request) {
  // 1. Đăng xuất khỏi Supabase Auth (xóa cookie Supabase)
  const supabase = await createClient()
  await supabase.auth.signOut()

  // 2. Xóa luôn cookie session cũ của hệ thống nội bộ (nếu có)
  await clearSessionCookie()

  // 3. Trả về JSON thành công hoặc redirect về trang chủ tùy cách frontend gọi
  const acceptHeader = request.headers.get('accept') || ''
  if (acceptHeader.includes('application/json')) {
    return NextResponse.json({ success: true })
  }

  const { origin } = new URL(request.url)
  return NextResponse.redirect(`${origin}/`, { status: 303 })
}