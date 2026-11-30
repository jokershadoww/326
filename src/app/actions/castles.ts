'use server';

import { adminDb } from '@/lib/firebase';
import { Castle, CastleRank, CastleType } from '@/types/castle';
import { revalidatePath, updateTag, unstable_cache } from 'next/cache';
import { canEdit } from '@/lib/permissions';

const COLLECTION_NAME = 'castles';

export async function getCastles(page: number = 1, limit: number = 10) {
  try {
    const allRes = await getAllCastles();
    if ((allRes as any).error) {
      return allRes;
    }
    const all = (allRes as any).castles || [];
    const total = all.length;
    const offset = (page - 1) * limit;
    const pageCastles = all.slice(offset, offset + limit);

    let barracksArmorSum = 0;
    let archersArmorSum = 0;
    let barracksGoldSum = 0;
    let archersGoldSum = 0;
    let warReadyCount = 0;
    all.forEach((d: any) => {
      barracksArmorSum += Number(d.barracksArmor) || 0;
      archersArmorSum += Number(d.archersArmor) || 0;
      barracksGoldSum += Number(d.barracksGold) || 0;
      archersGoldSum += Number(d.archersGold) || 0;
      if ((Number(d.drops) || 0) >= 193) warReadyCount += 1;
    });

    return {
      castles: JSON.parse(JSON.stringify(pageCastles)),
      total,
      totalPages: Math.ceil(total / limit),
      totals: {
        barracksArmorSum,
        archersArmorSum,
        barracksGoldSum,
        archersGoldSum,
        castlesCount: total,
        warReadyCount,
      }
    };
  } catch (error: any) {
    console.error('Error fetching castles:', error);
    return { error: `حدث خطأ أثناء جلب القلاع: ${error.message || 'خطأ غير معروف'}` };
  }
}

const _getAllCastlesCached = unstable_cache(
  async () => {
    try {
      const snapshot = await adminDb.collection(COLLECTION_NAME)
        .orderBy('rank', 'asc')
        .get();

      const castles: Castle[] = snapshot.docs.map((doc: FirebaseFirestore.QueryDocumentSnapshot<FirebaseFirestore.DocumentData>) => ({
        id: doc.id,
        ...doc.data()
      } as Castle));

      return { castles: JSON.parse(JSON.stringify(castles)) };
    } catch (error) {
      console.error('Error fetching all castles:', error);
      return { error: 'حدث خطأ أثناء جلب القائمة الكاملة للقلاع' };
    }
  },
  ['all-castles'],
  { tags: ['castles'], revalidate: 60 }
);

export async function getAllCastles() {
  return _getAllCastlesCached();
}

export async function createCastle(prevState: any, formData: FormData) {
  if (!(await canEdit('info')) || !(await canEdit('serverInfo'))) {
    return { error: 'ليس لديك صلاحية إضافة القلاع' };
  }
  try {
    const data: Omit<Castle, 'id' | 'createdAt'> = {
      name: formData.get('name') as string,
      rank: formData.get('rank') as CastleRank,
      type: formData.get('type') as CastleType,
      giant: Number(formData.get('giant')),
      barracksArmor: Number(formData.get('barracksArmor')),
      archersArmor: Number(formData.get('archersArmor')),
      barracksGold: Number(formData.get('barracksGold')),
      archersGold: Number(formData.get('archersGold')),
      barracksPiercing: Number(formData.get('barracksPiercing')),
      archersPiercing: Number(formData.get('archersPiercing')),
      normalRally: Number(formData.get('normalRally')),
      superRally: Number(formData.get('superRally')),
      drops: Number(formData.get('drops')),
      accountEmail: formData.get('accountEmail') as string,
      accountPassword: formData.get('accountPassword') as string,
      readiness: {
        speedups50: Number(formData.get('speedups50')),
        speedups25: Number(formData.get('speedups25')),
        freeHours: Number(formData.get('freeHours')),
        healingHours: Number(formData.get('healingHours')),
        goldHeroFragments: Number(formData.get('goldHeroFragments')),
        redHeroFragments: Number(formData.get('redHeroFragments')),
      }
    };

    // Basic Validation
    if (!data.name || !data.rank || !data.type) {
      return { error: 'يرجى ملء جميع الحقول الأساسية' };
    }

    await adminDb.collection(COLLECTION_NAME).add({
      ...data,
      createdAt: Date.now(),
    });

    revalidatePath('/coordinator/server-info');
    revalidatePath('/admin/server');
    updateTag('castles');
    return { success: 'تم إضافة القلعة بنجاح' };
  } catch (error) {
    console.error('Error creating castle:', error);
    return { error: 'حدث خطأ أثناء إضافة القلعة' };
  }
}

export async function updateCastle(prevState: any, formData: FormData) {
  if (!(await canEdit('info')) || !(await canEdit('serverInfo'))) {
    return { error: 'ليس لديك صلاحية تعديل القلاع' };
  }
  try {
    const id = formData.get('id') as string;
    if (!id) return { error: 'معرف القلعة مفقود' };

    const data: Partial<Castle> = {
      name: formData.get('name') as string,
      rank: formData.get('rank') as CastleRank,
      type: formData.get('type') as CastleType,
      giant: Number(formData.get('giant')),
      barracksArmor: Number(formData.get('barracksArmor')),
      archersArmor: Number(formData.get('archersArmor')),
      barracksGold: Number(formData.get('barracksGold')),
      archersGold: Number(formData.get('archersGold')),
      barracksPiercing: Number(formData.get('barracksPiercing')),
      archersPiercing: Number(formData.get('archersPiercing')),
      normalRally: Number(formData.get('normalRally')),
      superRally: Number(formData.get('superRally')),
      drops: Number(formData.get('drops')),
      accountEmail: formData.get('accountEmail') as string,
      accountPassword: formData.get('accountPassword') as string,
      readiness: {
        speedups50: Number(formData.get('speedups50')),
        speedups25: Number(formData.get('speedups25')),
        freeHours: Number(formData.get('freeHours')),
        healingHours: Number(formData.get('healingHours')),
        goldHeroFragments: Number(formData.get('goldHeroFragments')),
        redHeroFragments: Number(formData.get('redHeroFragments')),
      }
    };

    await adminDb.collection(COLLECTION_NAME).doc(id).update(data);

    revalidatePath('/coordinator/server-info');
    revalidatePath('/admin/server');
    updateTag('castles');
    return { success: 'تم تحديث القلعة بنجاح' };
  } catch (error) {
    console.error('Error updating castle:', error);
    return { error: 'حدث خطأ أثناء تحديث القلعة' };
  }
}

export async function deleteCastle(id: string) {
  if (!(await canEdit('info')) || !(await canEdit('serverInfo'))) {
    return { error: 'ليس لديك صلاحية حذف القلاع' };
  }
  try {
    await adminDb.collection(COLLECTION_NAME).doc(id).delete();
    revalidatePath('/coordinator/server-info');
    revalidatePath('/admin/server');
    updateTag('castles');
    return { success: true };
  } catch (error) {
    console.error('Error deleting castle:', error);
    return { error: 'حدث خطأ أثناء حذف القلعة' };
  }
}
