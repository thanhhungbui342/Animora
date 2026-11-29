import { NextResponse } from 'next/server'
import { createClient } from '@/lib/superbase/server'
import { prisma } from '@/lib/prisma'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const next = searchParams.get('next') ?? '/'

  if (code) {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error && data.user) {
      // Đồng bộ Google user vào Prisma
      await prisma.user.upsert({
        where: { id: data.user.id },
        update: {
          email: data.user.email!,
          fullName: data.user.user_metadata?.full_name,
          avatarUrl: data.user.user_metadata?.avatar_url,
        },
        create: {
          id: data.user.id,
          email: data.user.email!,
          fullName: data.user.user_metadata?.full_name ?? 'Người dùng Google',
          avatarUrl: data.user.user_metadata?.avatar_url,
        },
      })

      return NextResponse.redirect(`${origin}${next}`)
    }
  }

  return NextResponse.redirect(`${origin}/dang-nhap?error=oauth-failed`)
}