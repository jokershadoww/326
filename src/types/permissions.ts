export type PermissionLevel = 'none' | 'view' | 'edit';

export type CoordinatorPermissionKey =
  | 'stats'
  | 'info'
  | 'updateData'
  | 'wars'
  | 'serverInfo'
  | 'accounts'
  | 'warTable';

export interface CoordinatorPermissions {
  stats: boolean;
  info: PermissionLevel;
  updateData: boolean;
  wars: PermissionLevel;
  serverInfo: PermissionLevel;
  accounts: PermissionLevel;
  warTable: PermissionLevel;
}

export const FULL_COORDINATOR_PERMISSIONS: CoordinatorPermissions = {
  stats: true,
  info: 'edit',
  updateData: true,
  wars: 'edit',
  serverInfo: 'edit',
  accounts: 'edit',
  warTable: 'edit',
};

export const NO_COORDINATOR_PERMISSIONS: CoordinatorPermissions = {
  stats: false,
  info: 'none',
  updateData: false,
  wars: 'none',
  serverInfo: 'none',
  accounts: 'none',
  warTable: 'none',
};

function normalizeLevel(value: unknown, fallback: PermissionLevel): PermissionLevel {
  return value === 'none' || value === 'view' || value === 'edit' ? value : fallback;
}

/**
 * Existing coordinators (before this feature) have no permissions claim.
 * They keep full access so the feature does not break current accounts.
 */
export function normalizePermissions(raw: unknown): CoordinatorPermissions {
  const value = (raw && typeof raw === 'object' ? raw : {}) as Partial<CoordinatorPermissions>;
  return {
    stats: typeof value.stats === 'boolean' ? value.stats : FULL_COORDINATOR_PERMISSIONS.stats,
    info: normalizeLevel(value.info, FULL_COORDINATOR_PERMISSIONS.info),
    updateData:
      typeof value.updateData === 'boolean'
        ? value.updateData
        : FULL_COORDINATOR_PERMISSIONS.updateData,
    wars: normalizeLevel(value.wars, FULL_COORDINATOR_PERMISSIONS.wars),
    serverInfo: normalizeLevel(value.serverInfo, FULL_COORDINATOR_PERMISSIONS.serverInfo),
    accounts: normalizeLevel(value.accounts, FULL_COORDINATOR_PERMISSIONS.accounts),
    warTable: normalizeLevel(value.warTable, FULL_COORDINATOR_PERMISSIONS.warTable),
  };
}

export function permissionLabel(
  key: CoordinatorPermissionKey,
  permissions: CoordinatorPermissions
): string {
  const value = permissions[key];
  if (typeof value === 'boolean') return value ? 'مسموح' : 'ممنوع';
  if (value === 'edit') return 'عرض وتعديل';
  if (value === 'view') return 'عرض فقط';
  return 'لا وصول';
}
