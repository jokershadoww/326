'use server';

import { adminDb } from '@/lib/firebase';
import { revalidatePath, updateTag, unstable_cache } from 'next/cache';
import type { War, WarType } from '@/types/war';
import { canEdit, canView } from '@/lib/permissions';

const COLLECTION_NAME = 'wars';

const _getWarsCached = unstable_cache(
  async () => {
    try {
      const snapshot = await adminDb
        .collection(COLLECTION_NAME)
        .orderBy('date', 'desc')
        .get();

      const wars: War[] = snapshot.docs.map(
        (doc: FirebaseFirestore.QueryDocumentSnapshot<FirebaseFirestore.DocumentData>) =>
          ({
            id: doc.id,
            ...doc.data(),
          } as War)
      );

      return { wars: JSON.parse(JSON.stringify(wars)) };
    } catch (error: any) {
      console.error('Error fetching wars:', error);
      return { error: 'حدث خطأ أثناء جلب الحروب' };
    }
  },
  ['wars'],
  { tags: ['wars'], revalidate: 60 }
);

export async function getWars() {
  return _getWarsCached();
}

export async function createWar(prevState: any, formData: FormData) {
  if (!(await canEdit('wars'))) {
    return { error: 'ليس لديك صلاحية إنشاء الحروب' };
  }
  try {
    const type = formData.get('type') as WarType;
    const name = (formData.get('name') as string)?.trim();
    const dateStr = formData.get('date') as string;

    if (!type || !name || !dateStr) {
      return { error: 'يرجى إدخال جميع الحقول المطلوبة' };
    }

    const date = Date.parse(dateStr);
    if (Number.isNaN(date)) {
      return { error: 'تاريخ غير صالح' };
    }

    await adminDb.collection(COLLECTION_NAME).add({
      type,
      name,
      date,
      createdAt: Date.now(),
    });

    revalidatePath('/coordinator/war-management');
    updateTag('wars');
    return { success: 'تم إنشاء الحرب بنجاح' };
  } catch (error) {
    console.error('Error creating war:', error);
    return { error: 'حدث خطأ أثناء إنشاء الحرب' };
  }
}

export async function getWarById(id: string) {
  const cached = unstable_cache(
    async () => {
      try {
        const doc = await adminDb.collection(COLLECTION_NAME).doc(id).get();
        if (!doc.exists) return { error: 'الحرب غير موجودة' };
        return { war: { id: doc.id, ...doc.data() } as War };
      } catch (error) {
        console.error('Error fetching war:', error);
        return { error: 'حدث خطأ أثناء جلب بيانات الحرب' };
      }
    },
    ['war', id],
    { tags: ['wars', `war-${id}`], revalidate: 60 }
  );
  return cached();
}

export async function initializeWarDatabase(warId: string) {
  if (!(await canView('wars'))) {
    return { error: 'ليس لديك صلاحية الوصول إلى الحروب' };
  }
  try {
    const warRef = adminDb.collection(COLLECTION_NAME).doc(warId);
    const warDoc = await warRef.get();
    
    if (!warDoc.exists) {
      return { error: 'الحرب غير موجودة' };
    }

    // Check if "db_initialized" flag is set, if not, create the structure
    if (!warDoc.data()?.db_initialized) {
      // Create a default configuration in a subcollection
      await warRef.collection('config').doc('main').set({
        initializedAt: Date.now(),
        status: 'active',
        settings: {
          allowRegistration: true,
          maxParticipants: 100
        }
      });

      // Mark war as initialized
      await warRef.update({
        db_initialized: true,
        lastAccessed: Date.now()
      });
    }

    return { success: true };
  } catch (error) {
    console.error('Error initializing war DB:', error);
    return { error: 'فشل في تهيئة قاعدة بيانات الحرب' };
  }
}

export async function deleteWar(id: string) {
  if (!(await canEdit('wars'))) {
    return { error: 'ليس لديك صلاحية حذف الحروب' };
  }
  try {
    await adminDb.collection(COLLECTION_NAME).doc(id).delete();
    revalidatePath('/coordinator/war-management');
    updateTag('wars');
    return { success: 'تم حذف الحرب بنجاح' };
  } catch (error) {
    console.error('Error deleting war:', error);
    return { error: 'حدث خطأ أثناء حذف الحرب' };
  }
}

export async function updateWar(id: string, formData: FormData) {
  if (!(await canEdit('wars'))) {
    return { error: 'ليس لديك صلاحية تعديل الحروب' };
  }
  try {
    const type = formData.get('type') as WarType;
    const name = (formData.get('name') as string)?.trim();
    const dateStr = formData.get('date') as string;

    if (!type || !name || !dateStr) {
      return { error: 'يرجى إدخال جميع الحقول المطلوبة' };
    }

    const date = Date.parse(dateStr);
    if (Number.isNaN(date)) {
      return { error: 'تاريخ غير صالح' };
    }

    await adminDb.collection(COLLECTION_NAME).doc(id).update({
      type,
      name,
      date,
    });

    revalidatePath('/coordinator/war-management');
    updateTag('wars');
    return { success: 'تم تحديث الحرب بنجاح' };
  } catch (error) {
    console.error('Error updating war:', error);
    return { error: 'حدث خطأ أثناء تحديث الحرب' };
  }
}
