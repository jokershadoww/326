'use server';

import { randomInt, randomUUID } from 'crypto';
import { adminAuth } from '@/lib/firebase';
import { revalidatePath, updateTag, unstable_cache } from 'next/cache';
import type { UserRecord } from 'firebase-admin/auth';
import { isSuperAdmin } from '@/lib/super-admin-session';

const ADMINS_TAG = 'admins';
const UNAUTHORIZED = 'غير مصرح: هذه العملية للسوبر أدمن فقط';

type AdminActionResult = {
  error?: string;
  success?: string;
  tempPassword?: string;
};

function roleOf(user: UserRecord): string | undefined {
  return ((user.customClaims || {}) as Record<string, unknown>).role as string | undefined;
}

function isAdminUser(user: UserRecord): boolean {
  return roleOf(user) === 'admin';
}

async function getAdminTarget(uid: string): Promise<UserRecord | null> {
  try {
    const user = await adminAuth.getUser(uid);
    return isAdminUser(user) ? user : null;
  } catch {
    return null;
  }
}

async function forEachOwnedNonAdmin(
  adminUid: string,
  adminEmail: string | undefined,
  callback: (user: UserRecord, claims: Record<string, unknown>) => Promise<void>
): Promise<void> {
  const email = adminEmail?.toLowerCase();
  let pageToken: string | undefined;

  do {
    const result = await adminAuth.listUsers(1000, pageToken);
    for (const user of result.users) {
      if (isAdminUser(user)) continue;

      const claims = (user.customClaims || {}) as Record<string, unknown>;
      const ownerUid = claims.ownerAdminUid as string | undefined;
      const ownerEmail = (claims.ownerAdminEmail as string | undefined)?.toLowerCase();
      const isOwned =
        ownerUid === adminUid || (!!email && !!ownerEmail && ownerEmail === email);

      if (isOwned) {
        await callback(user, claims);
      }
    }
    pageToken = result.pageToken;
  } while (pageToken);
}

async function setOwnedUsersDisabled(
  adminUid: string,
  adminEmail: string | undefined,
  disabled: boolean
): Promise<void> {
  await forEachOwnedNonAdmin(adminUid, adminEmail, async (user) => {
    if (user.disabled !== disabled) {
      await adminAuth.updateUser(user.uid, { disabled });
    }
  });
}

async function updateOwnedUsersEmail(
  adminUid: string,
  oldEmail: string | undefined,
  newEmail: string
): Promise<void> {
  await forEachOwnedNonAdmin(adminUid, oldEmail, async (user, claims) => {
    await adminAuth.setCustomUserClaims(user.uid, {
      ...claims,
      ownerAdminUid: adminUid,
      ownerAdminEmail: newEmail,
    });
  });
}

async function invalidateAdminSessions(uid: string): Promise<void> {
  const user = await adminAuth.getUser(uid);
  const claims = { ...(user.customClaims || {}) };
  claims.sessionId = randomUUID();
  await adminAuth.setCustomUserClaims(uid, claims);
}

const _listAdminsCached = unstable_cache(
  async () => {
    try {
      const result = await adminAuth.listUsers(1000);
      const admins = result.users
        .filter(isAdminUser)
        .map((user: UserRecord) => ({
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          createdAt: user.metadata.creationTime,
          disabled: !!user.disabled,
        }));
      return { users: JSON.parse(JSON.stringify(admins)) };
    } catch (e: any) {
      console.error('[listAdmins] Firebase error:', e?.code, e?.message);
      return { error: `تعذّر جلب قائمة الأدمن: ${e?.code || e?.message || 'خطأ غير معروف'}` };
    }
  },
  ['admins-list'],
  { tags: [ADMINS_TAG], revalidate: 60 }
);

export async function listAdmins() {
  if (!(await isSuperAdmin())) {
    return { error: UNAUTHORIZED };
  }
  return _listAdminsCached();
}

export async function setAdminRoleByEmail(
  prevState: AdminActionResult | null,
  formData: FormData
): Promise<AdminActionResult> {
  if (!(await isSuperAdmin())) {
    return { error: UNAUTHORIZED };
  }

  const emailInput = (formData.get('email') as string)?.trim()?.toLowerCase();
  if (!emailInput) {
    return { error: 'يرجى إدخال البريد الإلكتروني' };
  }

  try {
    const user = await adminAuth.getUserByEmail(emailInput);
    if (user.disabled) {
      return { error: 'هذا الحساب معطّل. فعّله قبل ترقيته إلى أدمن.' };
    }
    if (isAdminUser(user)) {
      return { success: 'هذا الحساب أدمن بالفعل.' };
    }

    const claims = (user.customClaims || {}) as Record<string, unknown>;
    await adminAuth.setCustomUserClaims(user.uid, { ...claims, role: 'admin' });

    revalidatePath('/super-admin');
    updateTag(ADMINS_TAG);
    return { success: `تم ترقية ${emailInput} إلى أدمن.` };
  } catch (error: any) {
    console.error('Failed to promote user to admin:', error);
    if (error?.code === 'auth/user-not-found') {
      return { error: 'لا يوجد حساب بهذا البريد الإلكتروني.' };
    }
    return { error: 'فشل ترقية الحساب إلى أدمن. تأكد من البريد الإلكتروني.' };
  }
}

export async function createAdmin(
  prevState: AdminActionResult | null,
  formData: FormData
): Promise<AdminActionResult> {
  if (!(await isSuperAdmin())) {
    return { error: 'غير مصرح: دخول السوبر أدمن مطلوب' };
  }

  const displayName = (formData.get('displayName') as string)?.trim();
  const email = (formData.get('email') as string)?.trim().toLowerCase();
  const password = formData.get('password') as string;

  if (!displayName || !email || !password) {
    return { error: 'يرجى إدخال الاسم والبريد وكلمة المرور' };
  }
  if (password.length < 6) {
    return { error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' };
  }

  try {
    const userRecord = await adminAuth.createUser({
      email,
      password,
      displayName,
    });

    try {
      await adminAuth.setCustomUserClaims(userRecord.uid, { role: 'admin' });
    } catch (claimsError) {
      // Do not leave an account behind without the admin role.
      await adminAuth.deleteUser(userRecord.uid).catch(() => {});
      throw claimsError;
    }

    revalidatePath('/super-admin');
    updateTag(ADMINS_TAG);
    return { success: 'تم إنشاء حساب الأدمن بنجاح' };
  } catch (error: any) {
    console.error('[createAdmin] Firebase error:', error?.code, error?.message);
    if (error?.code === 'auth/email-already-exists') {
      return { error: 'هذا البريد مسجل بالفعل' };
    }
    if (error?.code === 'auth/configuration-not-found') {
      return { error: 'خدمة Firebase Auth غير مفعّلة في مشروع Firebase أو بيانات الاعتماد غير صحيحة.' };
    }
    if (error?.code === 'app/invalid-credential' || /credential/i.test(String(error?.message))) {
      return { error: 'بيانات اعتماد Firebase Admin غير صحيحة — تحقق من ملف .env' };
    }
    if (String(error?.message || '').includes('not initialized')) {
      return { error: 'Firebase Admin لم يُهيّأ — تأكد من وجود ملف .env ببيانات Service Account' };
    }
    return { error: `فشل إنشاء الحساب: ${error?.code || error?.message || 'خطأ غير معروف'}` };
  }
}

export async function updateAdmin(
  prevState: AdminActionResult | null,
  formData: FormData
): Promise<AdminActionResult> {
  if (!(await isSuperAdmin())) {
    return { error: UNAUTHORIZED };
  }

  const uid = formData.get('uid') as string;
  const displayName = (formData.get('displayName') as string)?.trim();
  const emailNew = (formData.get('email') as string)?.trim();
  const password = formData.get('password') as string | null;
  const emailOld = (formData.get('oldEmail') as string)?.trim()?.toLowerCase();

  if (!uid) {
    return { error: 'معرّف الحساب مفقود' };
  }
  if (password && password.length > 0 && password.length < 6) {
    return { error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' };
  }

  const target = await getAdminTarget(uid);
  if (!target) {
    return { error: 'الحساب المحدد ليس حساب أدمن' };
  }

  const oldEmail = emailOld || target.email?.toLowerCase();
  const newEmailLower = emailNew?.toLowerCase();
  const emailChanged = !!newEmailLower && newEmailLower !== oldEmail;

  const updates: { displayName?: string; email?: string; password?: string } = {};
  if (displayName && displayName !== target.displayName) updates.displayName = displayName;
  if (emailChanged && emailNew) updates.email = emailNew;
  if (password) updates.password = password;

  if (Object.keys(updates).length === 0) {
    return { success: 'لا توجد تغييرات للحفظ.' };
  }

  try {
    await adminAuth.updateUser(uid, updates);

    if (emailChanged && newEmailLower) {
      await updateOwnedUsersEmail(uid, oldEmail, newEmailLower);
    }
    if (updates.password) {
      await invalidateAdminSessions(uid);
    }

    revalidatePath('/super-admin');
    updateTag(ADMINS_TAG);
    return { success: 'تم تحديث بيانات الأدمن' };
  } catch (error: any) {
    if (error?.code === 'auth/email-already-exists') {
      return { error: 'هذا البريد مستخدم بالفعل' };
    }
    console.error('[updateAdmin] Firebase error:', error?.code, error?.message);
    return { error: 'فشل تحديث بيانات الأدمن' };
  }
}

export async function disableAdmin(
  prevState: AdminActionResult | null,
  formData: FormData
): Promise<AdminActionResult> {
  if (!(await isSuperAdmin())) {
    return { error: UNAUTHORIZED };
  }

  const uid = formData.get('uid') as string;
  const email = (formData.get('email') as string)?.toLowerCase();
  if (!uid) {
    return { error: 'معرّف الحساب مفقود' };
  }

  const target = await getAdminTarget(uid);
  if (!target) {
    return { error: 'الحساب المحدد ليس حساب أدمن' };
  }

  try {
    await adminAuth.updateUser(uid, { disabled: true });
    await setOwnedUsersDisabled(uid, email || target.email || undefined, true);

    revalidatePath('/super-admin');
    updateTag(ADMINS_TAG);
    return { success: 'تم تعطيل الأدمن' };
  } catch (error: any) {
    console.error('[disableAdmin] Firebase error:', error?.code, error?.message);
    return { error: 'فشل تعطيل الأدمن' };
  }
}

function genTempPassword(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%^&*';
  let out = '';
  for (let i = 0; i < 16; i++) out += alphabet[randomInt(0, alphabet.length)];
  return out;
}

export async function resetAdminPasswordAction(
  prevState: AdminActionResult | null,
  formData: FormData
): Promise<AdminActionResult> {
  if (!(await isSuperAdmin())) {
    return { error: UNAUTHORIZED };
  }

  const uid = formData.get('uid') as string;
  if (!uid) {
    return { error: 'معرف المستخدم مفقود' };
  }

  const target = await getAdminTarget(uid);
  if (!target) {
    return { error: 'الحساب المحدد ليس حساب أدمن' };
  }

  try {
    const temp = genTempPassword();
    await adminAuth.updateUser(uid, { password: temp });
    await invalidateAdminSessions(uid);
    return { success: 'تم توليد كلمة مرور مؤقتة', tempPassword: temp };
  } catch (error: any) {
    console.error('[resetAdminPassword] Firebase error:', error?.code, error?.message);
    return { error: 'فشل إعادة تعيين كلمة المرور' };
  }
}

export async function enableAdmin(
  prevState: AdminActionResult | null,
  formData: FormData
): Promise<AdminActionResult> {
  if (!(await isSuperAdmin())) {
    return { error: UNAUTHORIZED };
  }

  const uid = formData.get('uid') as string;
  const email = (formData.get('email') as string)?.toLowerCase();
  if (!uid) {
    return { error: 'معرّف الحساب مفقود' };
  }

  const target = await getAdminTarget(uid);
  if (!target) {
    return { error: 'الحساب المحدد ليس حساب أدمن' };
  }

  try {
    await adminAuth.updateUser(uid, { disabled: false });
    await setOwnedUsersDisabled(uid, email || target.email || undefined, false);

    revalidatePath('/super-admin');
    updateTag(ADMINS_TAG);
    return { success: 'تم تفعيل الأدمن' };
  } catch (error: any) {
    console.error('[enableAdmin] Firebase error:', error?.code, error?.message);
    return { error: 'فشل تفعيل الأدمن' };
  }
}

export async function deleteAdmin(
  prevState: AdminActionResult | null,
  formData: FormData
): Promise<AdminActionResult> {
  if (!(await isSuperAdmin())) {
    return { error: UNAUTHORIZED };
  }

  const uid = formData.get('uid') as string;
  const email = (formData.get('email') as string)?.toLowerCase();
  if (!uid) {
    return { error: 'معرّف الحساب مفقود' };
  }

  const target = await getAdminTarget(uid);
  if (!target) {
    return { error: 'الحساب المحدد ليس حساب أدمن' };
  }

  try {
    // Disable owned coordinators/players before removing their admin so they
    // do not remain active with an owner that no longer exists.
    await setOwnedUsersDisabled(uid, email || target.email || undefined, true);
    await adminAuth.deleteUser(uid);

    revalidatePath('/super-admin');
    updateTag(ADMINS_TAG);
    return { success: 'تم حذف حساب الأدمن' };
  } catch (error: any) {
    console.error('[deleteAdmin] Firebase error:', error?.code, error?.message);
    return { error: 'فشل حذف حساب الأدمن' };
  }
}
