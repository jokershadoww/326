'use server';

import { createHash, timingSafeEqual } from 'crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  createSuperAdminSessionToken,
  SUPER_ADMIN_SESSION_COOKIE,
  SUPER_ADMIN_SESSION_MAX_AGE,
} from '@/lib/super-admin-session';

const SUPER_ADMIN_USERNAME = process.env.SUPER_ADMIN_USERNAME || 'omar46';
const SUPER_ADMIN_PASSWORD = process.env.SUPER_ADMIN_PASSWORD || '123456omarA';

function safeEqual(a: string, b: string): boolean {
  const aHash = createHash('sha256').update(a).digest();
  const bHash = createHash('sha256').update(b).digest();
  return timingSafeEqual(aHash, bHash);
}

export async function loginSuperAdmin(prevState: any, formData: FormData) {
  const username = (formData.get('username') as string)?.trim();
  const password = formData.get('password') as string;
  if (!username || !password) {
    return { error: 'يرجى إدخال اسم المستخدم وكلمة المرور' };
  }

  if (!safeEqual(username, SUPER_ADMIN_USERNAME) || !safeEqual(password, SUPER_ADMIN_PASSWORD)) {
    return { error: 'بيانات الدخول غير صحيحة' };
  }

  const cookieStore = await cookies();
  cookieStore.set(SUPER_ADMIN_SESSION_COOKIE, createSuperAdminSessionToken(username), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: SUPER_ADMIN_SESSION_MAX_AGE,
    path: '/',
  });
  // Clean up the old cookie from previous versions if it still exists.
  cookieStore.delete('super_admin_username');

  redirect('/super-admin');
}

export async function logoutSuperAdmin() {
  const cookieStore = await cookies();
  cookieStore.delete(SUPER_ADMIN_SESSION_COOKIE);
  cookieStore.delete('super_admin_username');
  redirect('/super-admin/login');
}
