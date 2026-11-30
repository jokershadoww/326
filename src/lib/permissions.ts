import { cache } from 'react';
import { cookies } from 'next/headers';
import { adminAuth } from '@/lib/firebase';
import {
  CoordinatorPermissionKey,
  CoordinatorPermissions,
  FULL_COORDINATOR_PERMISSIONS,
  NO_COORDINATOR_PERMISSIONS,
  normalizePermissions,
} from '@/types/permissions';

export type CoordinatorPermissionContext = {
  role: string | null;
  email: string | null;
  permissions: CoordinatorPermissions;
};

/**
 * Reads the current user's permissions from their Firebase custom claims.
 * The result is cached per request to avoid repeated auth lookups.
 */
export const getCoordinatorPermissionContext = cache(
  async (): Promise<CoordinatorPermissionContext> => {
    const cookieStore = await cookies();
    const role = cookieStore.get('user_role')?.value || null;
    const email = cookieStore.get('user_email')?.value || null;
    const sessionId = cookieStore.get('session_id')?.value || null;

    if (role === 'admin' || role === 'super_admin') {
      // Never trust the role cookie alone for admin bypass. Verify the
      // Firebase claim and session as well so a coordinator cannot forge it.
      if (!email || !sessionId) {
        return { role: null, email, permissions: NO_COORDINATOR_PERMISSIONS };
      }
      try {
        const user = await adminAuth.getUserByEmail(email);
        const claims = (user.customClaims || {}) as Record<string, unknown>;
        const claimRole = claims.role;
        if (
          !user.disabled &&
          claims.sessionId === sessionId &&
          (claimRole === 'admin' || claimRole === 'super_admin')
        ) {
          return { role: claimRole, email, permissions: FULL_COORDINATOR_PERMISSIONS };
        }
      } catch {}
      return { role: null, email, permissions: NO_COORDINATOR_PERMISSIONS };
    }

    if (role !== 'coordinator' || !email || !sessionId) {
      return { role, email, permissions: NO_COORDINATOR_PERMISSIONS };
    }

    try {
      const user = await adminAuth.getUserByEmail(email);
      const claims = (user.customClaims || {}) as Record<string, unknown>;
      if (user.disabled || claims.sessionId !== sessionId) {
        return { role, email, permissions: NO_COORDINATOR_PERMISSIONS };
      }
      return {
        role,
        email,
        permissions: normalizePermissions(claims.permissions),
      };
    } catch {
      return { role, email, permissions: NO_COORDINATOR_PERMISSIONS };
    }
  }
);

export async function hasPermission(
  section: CoordinatorPermissionKey,
  level: 'view' | 'edit' = 'view'
): Promise<boolean> {
  const { role, permissions } = await getCoordinatorPermissionContext();
  if (role === 'admin' || role === 'super_admin') return true;
  if (role !== 'coordinator') return false;

  const value = permissions[section];
  if (typeof value === 'boolean') return value;
  if (level === 'view') return value !== 'none';
  return value === 'edit';
}

export async function canView(section: CoordinatorPermissionKey) {
  return hasPermission(section, 'view');
}

export async function canEdit(section: CoordinatorPermissionKey) {
  return hasPermission(section, 'edit');
}

export async function isAdminAccount() {
  const { role } = await getCoordinatorPermissionContext();
  return role === 'admin' || role === 'super_admin';
}
