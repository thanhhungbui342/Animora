import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/superbase/server";
import {
  ROLE_META,
  SESSION_COOKIE_NAME,
  SessionPayload,
  UserRole,
  signSessionToken,
  verifySessionToken,
} from "@/lib/session-token";

export {
  ROLE_META,
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifySessionToken,
  type SessionPayload,
  type UserRole,
};

export async function getSession(): Promise<SessionPayload | null> {
  try {
    // 1. Kiểm tra phiên đăng nhập từ Supabase Auth trước
    const supabase = await createClient();
    const {
      data: { user: sbUser },
    } = await supabase.auth.getUser();

    if (sbUser) {
      // Tìm user trong SQLite theo id hoặc email
      const dbUser = await prisma.user.findFirst({
        where: {
          OR: [{ id: sbUser.id }, { email: sbUser.email! }],
        },
        select: {
          id: true,
          email: true,
          fullName: true,
          role: true,
          isActive: true,
        },
      });

      // Nếu đã có trong SQLite: áp dụng Rule 12 kiểm tra isActive
      if (dbUser) {
        if (!dbUser.isActive) return null;
        return {
          userId: dbUser.id,
          email: dbUser.email,
          fullName: dbUser.fullName,
          role: dbUser.role as UserRole,
        };
      }

      // Fallback nếu user mới đăng nhập Supabase nhưng chưa kịp lưu vào SQLite
      return {
        userId: sbUser.id,
        email: sbUser.email!,
        fullName:
          sbUser.user_metadata?.full_name ??
          sbUser.user_metadata?.name ??
          sbUser.email!.split("@")[0],
        role: "CUSTOMER" as UserRole, // Đổi thành role mặc định cho khách trong UserRole nếu khác
      };
    }

    // 2. Fallback: giữ nguyên luồng đọc cookie cũ cho tài khoản nội bộ (Bác sĩ/Admin) nếu cần
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;
    const payload = await verifySessionToken(token);
    if (!payload) return null;

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
      },
    });
    if (!user || !user.isActive) return null;

    return {
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role as UserRole,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(payload: SessionPayload): Promise<void> {
  const token = await signSessionToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: Boolean(process.env.APP_URL?.startsWith("https://")),
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}