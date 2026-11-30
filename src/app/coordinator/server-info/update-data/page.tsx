import { getUpdateLinks } from '@/app/actions/update-links';
import UpdateDataDashboard from '@/components/server/UpdateDataDashboard';
import { canView } from '@/lib/permissions';
import { Lock } from 'lucide-react';

export default async function UpdateDataPage() {
  const allowed = await canView('updateData');
  if (!allowed) {
    return (
      <div className="p-8 rounded-3xl bg-secondary/30 border border-border">
        <div className="flex items-center gap-3 mb-3">
          <Lock className="w-6 h-6 text-muted-foreground" />
          <h1 className="text-2xl font-bold">تحديث البيانات</h1>
        </div>
        <p className="text-muted-foreground">
          ليس لديك صلاحية الوصول إلى تحديث البيانات.
        </p>
      </div>
    );
  }

  const res = await getUpdateLinks();
  const links = (res as any).links || [];
  return (
    <div className="space-y-6">
      <div className="p-6 rounded-2xl bg-secondary/30 border border-border">
        <h1 className="text-2xl font-bold">تحديث البيانات</h1>
        <p className="text-muted-foreground text-sm">
          إدارة وإنشاء روابط لتحديث بيانات القلاع.
        </p>
      </div>
      <UpdateDataDashboard links={links} />
      <div className="p-6 rounded-xl bg-secondary/30 border border-border">
        <h2 className="text-lg font-bold mb-2">طلبات التحديث</h2>
        <p className="text-muted-foreground text-sm">سيتم إنشاؤها لاحقاً.</p>
      </div>
    </div>
  );
}
