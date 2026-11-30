import { getWarById } from '@/app/actions/wars';
import { getAllCastles } from '@/app/actions/castles';
import { getWarAccountDeliveries } from '@/app/actions/account-delivery';
import DeliveryTableClient from '../table/DeliveryTableClient';
import { getCoordinatorPermissionContext } from '@/lib/permissions';
import { Lock } from 'lucide-react';

interface PageProps {
  params: Promise<{ id: string }>;
}

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function UndeliveredTablePage({ params }: PageProps) {
  const { id } = await params;
  const { permissions } = await getCoordinatorPermissionContext();

  if (permissions.accounts === 'none') {
    return (
      <div className="p-8 rounded-3xl bg-secondary/30 border border-border">
        <div className="flex items-center gap-3 mb-3">
          <Lock className="w-6 h-6 text-muted-foreground" />
          <h1 className="text-2xl font-bold">القلاع غير المسلمة</h1>
        </div>
        <p className="text-muted-foreground">ليس لديك صلاحية الوصول إلى قسم الحسابات.</p>
      </div>
    );
  }

  const warRes = await getWarById(id);
  const war = (warRes as any).war;
  if (!war) return <div className="p-6 text-red-400">الحرب غير موجودة</div>;
  const castlesRes = await getAllCastles();
  const castles = (castlesRes as any).castles || [];
  const delRes = await getWarAccountDeliveries(id);
  const deliveries = (delRes as any).records || {};
  return (
    <DeliveryTableClient
      key={id}
      warId={id}
      warName={war.name}
      castles={castles}
      initialDeliveries={deliveries}
      mode="undelivered"
      readOnly={permissions.accounts !== 'edit'}
    />
  );
}
