import { adminDb } from '@/lib/firebase';
import { getWarSchedule } from '@/app/actions/war-schedule';
import EnemyTableDetailClient from './EnemyTableDetailClient';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function EnemyTableDetailPage({ params }: PageProps) {
  const { id } = await params;
  const doc = await adminDb.collection('enemyTables').doc(id).get();
  if (!doc.exists) {
    return <div className="p-6 text-red-400">الجدول غير موجود</div>;
  }
  const data = doc.data() as any;

  let schedule: any = null;
  if (data.warId) {
    const res = await getWarSchedule(data.warId);
    schedule = (res as any).schedule || null;
  }

  // Auto-import from war schedule if missing
  let platforms = data.platforms;
  let tiles = data.tiles;
  if ((!platforms || platforms.length === 0) && schedule?.enemyPlatforms) {
    platforms = schedule.enemyPlatforms.map((p: any) => ({
      id: p.id,
      uid: '',
      name: p.name,
      type: p.type,
      arenaCorpsPower: p.arenaCorpsPower,
      archerArmorCount: p.archerArmorCount || 0,
      barracksArmorCount: p.barracksArmorCount || 0,
      archersGold: p.archersGold || 0,
      barracksGold: p.barracksGold || 0,
      archerPiercingCount: p.archerPiercingCount || 0,
      barracksPiercingCount: p.barracksPiercingCount || 0,
    }));
  }
  if ((!tiles || tiles.length === 0) && schedule?.enemyTiles) {
    tiles = schedule.enemyTiles.map((t: any) => ({
      id: t.id,
      name: t.name,
      type: t.type,
      archerArmorCount: t.archerArmorCount,
      barracksArmorCount: t.barracksArmorCount,
      archerPiercingCount: t.archerPiercingCount,
      barracksPiercingCount: t.barracksPiercingCount,
    }));
  }

  return (
    <EnemyTableDetailClient
      id={id}
      name={data.name}
      initialPlatforms={platforms || []}
      initialTiles={tiles || []}
    />
  );
}