'use server';

import { adminDb } from '@/lib/firebase';
import { AttendanceRecord } from '@/types/attendance';
import { Castle } from '@/types/castle';
import { getAllCastles } from '@/app/actions/castles';
import { revalidatePath } from 'next/cache';
import { canEdit } from '@/lib/permissions';

const WARS_COLLECTION = 'wars';

export async function getWarAttendance(warId: string) {
  try {
    const snapshot = await adminDb
      .collection(WARS_COLLECTION)
      .doc(warId)
      .collection('attendance')
      .get();

    const attendance: AttendanceRecord[] = snapshot.docs.map(
      (doc: FirebaseFirestore.QueryDocumentSnapshot<FirebaseFirestore.DocumentData>) =>
        doc.data() as AttendanceRecord
    );
    return { attendance };
  } catch (error) {
    console.error('Error fetching attendance:', error);
    return { error: 'حدث خطأ أثناء جلب سجل الحضور' };
  }
}

export async function registerAttendance(warId: string, data: Omit<AttendanceRecord, 'timestamp'>) {
  try {
    const warRef = adminDb.collection(WARS_COLLECTION).doc(warId);
    const warDoc = await warRef.get();

    if (!warDoc.exists) {
      return { error: 'الحرب غير موجودة' };
    }

    // Check if castle already registered
    const attendanceRef = warRef.collection('attendance').doc(data.castleId);
    const attendanceDoc = await attendanceRef.get();

    if (attendanceDoc.exists) {
      return { error: 'هذه القلعة مسجلة بالفعل' };
    }

    await attendanceRef.set({
      ...data,
      timestamp: Date.now(),
    });

    revalidatePath(`/coordinator/war-management/${warId}/attendance`);
    return { success: 'تم تسجيل الحضور بنجاح' };
  } catch (error) {
    console.error('Error registering attendance:', error);
    return { error: 'حدث خطأ أثناء تسجيل الحضور' };
  }
}

export async function getAvailableCastles(warId: string) {
  try {
    // 1. Get all castles (cached)
    const allRes = await getAllCastles();
    const allCastles: Castle[] = ((allRes as any).castles || []) as Castle[];

    // 2. Get registered castle IDs
    const attendanceSnapshot = await adminDb
      .collection(WARS_COLLECTION)
      .doc(warId)
      .collection('attendance')
      .get();
    
    const registeredIds = new Set(
      attendanceSnapshot.docs.map(
        (doc: FirebaseFirestore.QueryDocumentSnapshot<FirebaseFirestore.DocumentData>) => doc.id
      )
    );

    // 3. Filter out registered castles
    const availableCastles = allCastles.filter((c: Castle) => !registeredIds.has(c.id));

    return { castles: JSON.parse(JSON.stringify(availableCastles)) };
  } catch (error) {
    console.error('Error fetching available castles:', error);
    return { error: 'حدث خطأ أثناء جلب القلاع المتاحة' };
  }
}


export async function resetAttendance(warId: string, castleId: string) {
  if (!(await canEdit('wars'))) {
    return { error: 'ليس لديك صلاحية إعادة تعيين الحضور' };
  }
  try {
    await adminDb.collection('wars').doc(warId).collection('attendance').doc(castleId).delete();
    revalidatePath(`/coordinator/war-management/${warId}/attendance`);
    return { success: 'تم إعادة التعيين' };
  } catch (error) {
    console.error('Error resetting attendance:', error);
    return { error: 'فشل إعادة التعيين' };
  }
}

export async function resetAttendanceAction(prevState: any, formData: FormData) {
  const warId = (formData.get('warId') as string)?.trim();
  const castleId = (formData.get('castleId') as string)?.trim();
  if (!warId || !castleId) return { error: 'بيانات غير مكتملة' };
  return resetAttendance(warId, castleId);
}

export async function resetAttendanceFormAction(formData: FormData) {
  const warId = (formData.get('warId') as string)?.trim();
  const castleId = (formData.get('castleId') as string)?.trim();
  if (!warId || !castleId) return;
  await resetAttendance(warId, castleId);
}
