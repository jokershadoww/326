import { getWarById } from '@/app/actions/wars';
import { getAllCastles } from '@/app/actions/castles';
import { getWarAccountDeliveries } from '@/app/actions/account-delivery';
import DeliveryTableClient from '../table/DeliveryTableClient';

interface PageProps {
  params: Promise<{ id: string }>;
}

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function UndeliveredTablePage({ params }: PageProps) {
  const { id } = await params;
  const warRes = await getWarById(id);
  const war = (warRes as any).war;
  if (!war) return <div className="p-6 text-red-400">الحرب غير موجودة</div>;
  const castlesRes = await getAllCastles();
  const castles = (castlesRes as any).castles || [];
  const delRes = await getWarAccountDeliveries(id);
  const deliveries = (delRes as any).records || {};
  return <DeliveryTableClient key={id} warId={id} warName={war.name} castles={castles} initialDeliveries={deliveries} mode="undelivered" />;
}