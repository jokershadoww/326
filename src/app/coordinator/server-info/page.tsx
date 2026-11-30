import { getCastles } from '@/app/actions/castles';
import CastleManagement from '@/components/castles/CastleManagement';
import { getCoordinatorPermissionContext } from '@/lib/permissions';
import { Lock } from 'lucide-react';

export const dynamic = 'force-dynamic';

interface PageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function ServerInfoPage({ searchParams }: PageProps) {
  const { permissions } = await getCoordinatorPermissionContext();

  if (permissions.serverInfo === 'none' || permissions.info === 'none') {
    return (
      <div className="p-8 rounded-3xl bg-secondary/30 border border-border">
        <div className="flex items-center gap-3 mb-3">
          <Lock className="w-6 h-6 text-muted-foreground" />
          <h1 className="text-2xl font-bold">معلومات السيرفر</h1>
        </div>
        <p className="text-muted-foreground">
          ليس لديك صلاحية الوصول إلى قسم معلومات السيرفر.
        </p>
      </div>
    );
  }

  const resolvedSearchParams = await searchParams;
  const page = Number(resolvedSearchParams.page) || 1;
  const limit = 10;
  
  const { castles, totalPages, error, totals } = await getCastles(page, limit) as any;

  const canEditData = permissions.info === 'edit' && permissions.serverInfo === 'edit';

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-white mb-2">معلومات السيرفر</h1>
        <p className="text-slate-400">إدارة ومتابعة قلاع السيرفر</p>
      </div>

      {error ? (
        <div className="bg-red-500/10 border border-red-500 text-red-500 p-4 rounded-lg">
          {error}
        </div>
      ) : (
        <CastleManagement 
          castles={castles} 
          totalPages={totalPages ?? 1} 
          currentPage={page}
          totals={totals}
          readOnly={!canEditData}
          canUpdateData={permissions.updateData}
        />
      )}
    </div>
  );
}
