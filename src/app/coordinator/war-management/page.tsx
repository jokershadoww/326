import { getCoordinatorPermissionContext } from '@/lib/permissions';
import { Lock } from 'lucide-react';
import WarManagementClient from './WarManagementClient';

export default async function WarManagementPage() {
  const { permissions } = await getCoordinatorPermissionContext();

  if (permissions.wars === 'none') {
    return (
      <div className="p-8 rounded-3xl bg-secondary/30 border border-border">
        <div className="flex items-center gap-3 mb-3">
          <Lock className="w-6 h-6 text-muted-foreground" />
          <h1 className="text-2xl font-bold">إدارة الحروب</h1>
        </div>
        <p className="text-muted-foreground">
          ليس لديك صلاحية الوصول إلى قسم الحروب.
        </p>
      </div>
    );
  }

  return (
    <WarManagementClient
      canEdit={permissions.wars === 'edit'}
      canUseAccounts={permissions.accounts !== 'none'}
    />
  );
}
