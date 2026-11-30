import { createHmac, timingSafeEqual } from 'crypto';
import { cookies } from 'next/headers';

export const SUPER_ADMIN_SESSION_COOKIE = 'super_admin_session';
export const SUPER_ADMIN_SESSION_MAX_AGE = 60 * 60 * 4; // 4 hours

type SuperAdminTokenPayload = {
  username: string;
  expires: number;
};

function getSecret(): string {
  return (
    process.env.SUPER_ADMIN_SESSION_SECRET ||
    process.env.FIREBASE_PRIVATE_KEY ||
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON ||
    process.env.FIREBASE_SERVICE_ACCOUNT_BASE64 ||
    'sultans-super-admin-session-fallback'
  );
}

function sign(payload: string): string {
  return createHmac('sha256', getSecret()).update(payload).digest('base64url');
}

export function createSuperAdminSessionToken(username: string): string {
  const payload: SuperAdminTokenPayload = {
    username,
    expires: Date.now() + SUPER_ADMIN_SESSION_MAX_AGE * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  return `${encoded}.${sign(encoded)}`;
}

export function verifySuperAdminSessionToken(
  token: string | undefined | null
): SuperAdminTokenPayload | null {
  if (!token) return null;

  const [encoded, signature] = token.split('.');
  if (!encoded || !signature) return null;

  const expected = sign(encoded);
  const actualBuffer = Buffer.from(signature, 'base64url');
  const expectedBuffer = Buffer.from(expected, 'base64url');

  if (
    actualBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(actualBuffer, expectedBuffer)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as
      | SuperAdminTokenPayload
      | null;
    if (
      !parsed ||
      typeof parsed.username !== 'string' ||
      typeof parsed.expires !== 'number' ||
      parsed.expires <= Date.now()
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function getSuperAdminSession(): Promise<SuperAdminTokenPayload | null> {
  const cookieStore = await cookies();
  return verifySuperAdminSessionToken(cookieStore.get(SUPER_ADMIN_SESSION_COOKIE)?.value);
}

export async function isSuperAdmin(): Promise<boolean> {
  return (await getSuperAdminSession()) !== null;
}
