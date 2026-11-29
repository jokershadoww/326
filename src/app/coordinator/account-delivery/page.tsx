import { getAllCastles } from '@/app/actions/castles';
import AccountDeliveryClient from './AccountDeliveryClient';

export default async function AccountDeliveryPage() {
  const res = await getAllCastles();
  const castles = (res as any).castles || [];
  return <AccountDeliveryClient castles={castles} />;
}