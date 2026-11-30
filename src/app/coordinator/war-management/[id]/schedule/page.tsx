import { getWarById } from '@/app/actions/wars';
import { getWarSchedule } from '@/app/actions/war-schedule';
import { getAllCastles } from '@/app/actions/castles';
import WarScheduleEditor from '@/components/war/WarScheduleEditor';
import { notFound } from 'next/navigation';
import type { WarSchedule } from '@/types/war-schedule';
import { getCoordinatorPermissionContext } from '@/lib/permissions';
import { Lock } from 'lucide-react';

export default async function WarSchedulePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { permissions } = await getCoordinatorPermissionContext();

  if (permissions.wars === 'none' || permissions.warTable === 'none') {
    return (
      <div className="p-8 rounded-3xl bg-secondary/30 border border-border">
        <div className="flex items-center gap-3 mb-3">
          <Lock className="w-6 h-6 text-muted-foreground" />
          <h1 className="text-2xl font-bold">جدول الحرب</h1>
        </div>
        <p className="text-muted-foreground">ليس لديك صلاحية الوصول إلى جدول الحرب.</p>
      </div>
    );
  }

  const [warRes, scheduleRes, castlesRes] = await Promise.all([
    getWarById(id),
    getWarSchedule(id),
    getAllCastles()
  ]);

  if (warRes.error || !warRes.war) {
    notFound();
  }

  const castles = castlesRes.castles || [];
  const schedule: WarSchedule = scheduleRes.schedule || {
    warId: id,
    enemyPlatforms: [],
    enemyTiles: [],
    supers: []
  };
  
  return (
    <div className="container mx-auto py-6">
      <WarScheduleEditor 
        war={warRes.war}
        initialSchedule={schedule} 
        castles={castles} 
        readOnly={permissions.warTable !== 'edit'}
      />
    </div>
  );
}
