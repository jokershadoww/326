import { getEnemyTables } from '@/app/actions/enemy-tables';
import EnemyTablesClient from './EnemyTablesClient';
import { getCoordinatorPermissionContext } from '@/lib/permissions';
import { Lock } from 'lucide-react';

export default async function EnemyTablesPage() {
  const { permissions } = await getCoordinatorPermissionContext();

  if (permissions.wars === 'none') {
    return (
      <div className="p-8 rounded-3xl bg-secondary/30 border border-border">
        <div className="flex items-center gap-3 mb-3">
          <Lock className="w-6 h-6 text-muted-foreground" />
          <h1 className="text-2xl font-bold">جداول الخصوم</h1>
        </div>
        <p className="text-muted-foreground">ليس لديك صلاحية الوصول إلى جداول الخصوم.</p>
      </div>
    );
  }

  const tablesRes = await getEnemyTables();
  const tables = (tablesRes as any).items || [];
  return <EnemyTablesClient tables={tables} readOnly={permissions.wars !== 'edit'} />;
}
