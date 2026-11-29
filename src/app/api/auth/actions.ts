'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/superbase/server'
import { prisma } from '@/lib/prisma'

export type AuthState = {
  error?: string
}

// 1. ĐĂNG KÝ BẰNG EMAIL & PASSWORD (Nhận 2 tham số: prevState, formData)
export async function signup(
  prevState: AuthState,
  formData: FormData
): Promise<AuthState> {
  const supabase = await createClient()

  const email = (formData.get('email') as string)?.trim()
  const password = formData.get('password') as string
  const fullName = (formData.get('fullName') as string)?.trim()

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
    },
  })

  if (error) {
    return { error: error.message }
  }

  if (data.user) {
    try {
      await prisma.user.upsert({
        where: { id: data.user.id },
        update: { email, fullName },
        create: {
          id: data.user.id,
          email,
          fullName: fullName || email.split('@')[0],
        },
      })
    } catch {
      console.error('LỖI LƯU PRISMA SQLITE:')
      return { error: 'Tạo tài khoản xác thực thành công nhưng lỗi đồng bộ dữ liệu hệ thống.' }
    }
  }

  revalidatePath('/', 'layout')
  redirect('/')
}

// 2. ĐĂNG NHẬP BẰNG EMAIL & PASSWORD (Nhận 2 tham số: prevState, formData)
export async function login(
  prevState: AuthState,
  formData: FormData
): Promise<AuthState> {
  const supabase = await createClient()

  const email = (formData.get('email') as string)?.trim()
  const password = formData.get('password') as string

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })

  if (error) {
    return { error: 'Email hoặc mật khẩu không chính xác.' }
  }

  if (data.user) {
    try {
      await prisma.user.upsert({
        where: { id: data.user.id },
        update: { email: data.user.email! },
        create: {
          id: data.user.id,
          email: data.user.email!,
          fullName: data.user.user_metadata?.full_name ?? email.split('@')[0],
        },
      })
    } catch {
      // Bỏ qua nếu bản ghi đã tồn tại hoặc khác cấu trúc schema
    }
  }

  revalidatePath('/', 'layout')
  redirect('/')
}

// 3. ĐĂNG XUẤT
export async function logout() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  revalidatePath('/', 'layout')
  redirect('/')
}