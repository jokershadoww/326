import { getAllCastles } from '@/app/actions/castles';
import AccountDeliveryClient from './AccountDeliveryClient';
import { getCoordinatorPermissionContext } from '@/lib/permissions';
import { Lock } from 'lucide-react';

export default async function AccountDeliveryPage() {
  const { permissions } = await getCoordinatorPermissionContext();

  if (permissions.accounts === 'none') {
    return (
      <div className="p-8 rounded-3xl bg-secondary/30 border border-border">
        <div className="flex items-center gap-3 mb-3">
          <Lock className="w-6 h-6 text-muted-foreground" />
          <h1 className="text-2xl font-bold">تسليم الحسابات</h1>
        </div>
        <p className="text-muted-foreground">ليس لديك صلاحية الوصول إلى قسم الحسابات.</p>
      </div>
    );
  }

  const res = await getAllCastles();
  const castles = (res as any).castles || [];
  return <AccountDeliveryClient castles={castles} readOnly={permissions.accounts !== 'edit'} />;
}
