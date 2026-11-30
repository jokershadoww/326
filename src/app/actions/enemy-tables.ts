'use server';

import { adminDb } from '@/lib/firebase';
import { revalidatePath } from 'next/cache';
import { getWars } from '@/app/actions/wars';
import { canEdit, canView } from '@/lib/permissions';

export async function getEnemyTables() {
  if (!(await canView('wars'))) {
    return { items: [] };
  }
  try {
    const warsRes = await getWars();
    const wars = (warsRes as any).wars || [];

    // Auto-transfer all wars (create entry if missing)
    const existingSnap = await adminDb.collection('enemyTables').get();
    const byWarId = new Map<string, any>();
    existingSnap.docs.forEach((d: any) => {
      const data = d.data();
      if (data?.warId) byWarId.set(data.warId, { id: d.id, ...data });
    });

    for (const w of wars) {
      const ex = byWarId.get(w.id);
      if (!ex) {
        const ref = await adminDb.collection('enemyTables').add({
          warId: w.id,
          name: w.name,
          deleted: false,
          createdAt: Date.now(),
        });
        byWarId.set(w.id, { id: ref.id, warId: w.id, name: w.name, deleted: false, createdAt: Date.now() });
      }
    }

    // Include manually added kingdoms (warId = null) too
    const allSnap = await adminDb.collection('enemyTables').get();
    const items = allSnap.docs
      .map((d: any) => ({ id: d.id, ...d.data() }))
      .filter((x: any) => !x.deleted);
    const warMap = new Map(wars.map((w: any) => [w.id, w])) as Map<string, any>;
    items.sort((a: any, b: any) => {
      const wa = warMap.get(a.warId);
      const wb = warMap.get(b.warId);
      const da = wa?.date ? Number(wa.date) : (a.createdAt || 0);
      const db = wb?.date ? Number(wb.date) : (b.createdAt || 0);
      return db - da;
    });
    return { items: JSON.parse(JSON.stringify(items)) };
  } catch (e) {
    console.error(e);
    return { items: [] };
  }
}

export async function transferWarToEnemyTable(prevState: any, formData: FormData) {
  if (!(await canEdit('wars'))) {
    return { error: 'ليس لديك صلاحية تعديل جداول الخصوم' };
  }
  try {
    const warId = (formData.get('warId') as string)?.trim();
    if (!warId) return { error: 'يرجى اختيار حرب' };
    const warsRes = await getWars();
    const war = (warsRes as any).wars?.find((w: any) => w.id === warId);
    if (!war) return { error: 'الحرب غير موجودة' };
    await adminDb.collection('enemyTables').add({
      warId,
      name: war.name,
      createdAt: Date.now(),
    });
    revalidatePath('/coordinator/enemy-tables');
    return { success: 'تم نقل الحرب إلى جداول الخصوم' };
  } catch (e) {
    console.error(e);
    return { error: 'فشل نقل الحرب' };
  }
}

export async function addEnemyTable(prevState: any, formData: FormData) {
  if (!(await canEdit('wars'))) {
    return { error: 'ليس لديك صلاحية تعديل جداول الخصوم' };
  }
  try {
    const name = (formData.get('name') as string)?.trim();
    if (!name) return { error: 'يرجى إدخال رقم/اسم' };
    const ref = await adminDb.collection('enemyTables').add({
      warId: null,
      name,
      deleted: false,
      createdAt: Date.now(),
    });
    revalidatePath('/coordinator/enemy-tables');
    return { success: 'تم الإضافة', id: ref.id };
  } catch (e) {
    console.error(e);
    return { error: 'فشل الإضافة' };
  }
}

export async function updateEnemyTable(prevState: any, formData: FormData) {
  if (!(await canEdit('wars'))) {
    return { error: 'ليس لديك صلاحية تعديل جداول الخصوم' };
  }
  try {
    const id = (formData.get('id') as string)?.trim();
    const name = (formData.get('name') as string)?.trim();
    if (!id || !name) return { error: 'بيانات غير مكتملة' };
    await adminDb.collection('enemyTables').doc(id).update({ name });
    revalidatePath('/coordinator/enemy-tables');
    return { success: 'تم تعديل الاسم' };
  } catch (e) {
    console.error(e);
    return { error: 'فشل تعديل الاسم' };
  }
}

export async function saveEnemyTable(id: string, data: any) {
  if (!(await canEdit('wars'))) {
    return { error: 'ليس لديك صلاحية تعديل جداول الخصوم' };
  }
  try {
    await adminDb.collection('enemyTables').doc(id).set(data, { merge: true });
    revalidatePath(`/coordinator/enemy-tables/${id}`);
    return { success: 'تم الحفظ' };
  } catch (e) {
    console.error(e);
    return { error: 'فشل الحفظ' };
  }
}

export async function deleteEnemyTable(prevState: any, formData: FormData) {
  if (!(await canEdit('wars'))) {
    return { error: 'ليس لديك صلاحية تعديل جداول الخصوم' };
  }
  try {
    const id = (formData.get('id') as string)?.trim();
    if (!id) return { error: 'معرف غير موجود' };
    await adminDb.collection('enemyTables').doc(id).update({ deleted: true });
    revalidatePath('/coordinator/enemy-tables');
    return { success: 'تم الحذف من جداول الخصوم' };
  } catch (e) {
    console.error(e);
    return { error: 'فشل الحذف' };
  }
}