'use server';

import { adminDb } from '@/lib/firebase';
import { revalidatePath, updateTag, unstable_cache } from 'next/cache';
import { canEdit, canView, getCoordinatorPermissionContext } from '@/lib/permissions';
import { parseSafeImageUrl } from '@/lib/safe-image-url';
import { validateRemoteImage } from '@/lib/war-report-download';

export type SavedWarReport = {
  id: string;
  name: string;
  imageUrl: string;
  createdAt: number;
  updatedAt?: number | null;
  createdBy?: string | null;
};

export type SavedReportActionResult = {
  error?: string;
  success?: string;
};

const REPORTS_TAG = 'war-saved-reports';
const REPORTS_SUBCOLLECTION = 'savedReports';

function reportsCollection(warId: string) {
  return adminDb.collection('wars').doc(warId).collection(REPORTS_SUBCOLLECTION);
}

const _getSavedWarReportsCached = unstable_cache(
  async (warId: string) => {
    try {
      const snapshot = await reportsCollection(warId).get();
      const reports = snapshot.docs
        .map(
          (
            doc: FirebaseFirestore.QueryDocumentSnapshot<FirebaseFirestore.DocumentData>
          ) => ({
            id: doc.id,
            ...doc.data(),
          })
        )
        .sort(
          (a: { createdAt?: unknown }, b: { createdAt?: unknown }) =>
            (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0)
        ) as SavedWarReport[];

      return { reports: JSON.parse(JSON.stringify(reports)) as SavedWarReport[] };
    } catch (error) {
      console.error('Error fetching saved war reports:', error);
      return {
        reports: [] as SavedWarReport[],
        error: 'حدث خطأ أثناء جلب التقارير المحفوظة',
      };
    }
  },
  ['war-saved-reports'],
  { tags: [REPORTS_TAG], revalidate: 60 }
);

export async function getSavedWarReports(warId: string) {
  if (!(await canView('wars'))) {
    return {
      reports: [] as SavedWarReport[],
      error: 'ليس لديك صلاحية الوصول إلى تقارير الحرب',
    };
  }

  return _getSavedWarReportsCached(warId);
}

export async function addSavedWarReport(
  _prevState: SavedReportActionResult | null,
  formData: FormData
): Promise<SavedReportActionResult> {
  if (!(await canEdit('wars'))) {
    return { error: 'ليس لديك صلاحية إضافة تقارير محفوظة' };
  }

  const warId = (formData.get('warId') as string)?.trim();
  const name = (formData.get('name') as string)?.trim();
  const rawImageUrl = (formData.get('imageUrl') as string)?.trim();

  if (!warId || !name || !rawImageUrl) {
    return { error: 'يرجى إدخال اسم الصورة ورابطها' };
  }

  if (name.length > 120) {
    return { error: 'اسم الصورة يجب أن يكون أقل من 120 حرفاً' };
  }

  const imageUrl = parseSafeImageUrl(rawImageUrl);
  if (!imageUrl) {
    return { error: 'رابط الصورة غير صالح. استخدم رابطاً مباشراً يبدأ بـ http أو https' };
  }

  try {
    await validateRemoteImage(imageUrl);
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : 'تعذر التحقق من صورة التقرير',
    };
  }

  try {
    const warDoc = await adminDb.collection('wars').doc(warId).get();
    if (!warDoc.exists) {
      return { error: 'الحرب غير موجودة' };
    }

    const { email } = await getCoordinatorPermissionContext();

    await reportsCollection(warId).add({
      name,
      imageUrl: imageUrl.toString(),
      createdAt: Date.now(),
      createdBy: email || null,
    });

    revalidatePath(`/coordinator/war-management/${warId}/reports`);
    updateTag(REPORTS_TAG);

    return { success: 'تم حفظ التقرير بنجاح' };
  } catch (error) {
    console.error('Error adding saved war report:', error);
    return { error: 'حدث خطأ أثناء حفظ التقرير' };
  }
}

export async function updateSavedWarReport(
  _prevState: SavedReportActionResult | null,
  formData: FormData
): Promise<SavedReportActionResult> {
  if (!(await canEdit('wars'))) {
    return { error: 'ليس لديك صلاحية تعديل التقارير المحفوظة' };
  }

  const warId = (formData.get('warId') as string)?.trim();
  const reportId = (formData.get('reportId') as string)?.trim();
  const name = (formData.get('name') as string)?.trim();
  const rawImageUrl = (formData.get('imageUrl') as string)?.trim();

  if (!warId || !reportId || !name || !rawImageUrl) {
    return { error: 'يرجى إدخال اسم الصورة ورابطها' };
  }

  if (name.length > 120) {
    return { error: 'اسم الصورة يجب أن يكون أقل من 120 حرفاً' };
  }

  const imageUrl = parseSafeImageUrl(rawImageUrl);
  if (!imageUrl) {
    return { error: 'رابط الصورة غير صالح. استخدم رابطاً مباشراً يبدأ بـ http أو https' };
  }

  try {
    await validateRemoteImage(imageUrl);
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : 'تعذر التحقق من صورة التقرير',
    };
  }

  try {
    const reportRef = adminDb
      .collection('wars')
      .doc(warId)
      .collection('savedReports')
      .doc(reportId);
    const reportDoc = await reportRef.get();
    if (!reportDoc.exists) {
      return { error: 'التقرير غير موجود' };
    }

    await reportRef.update({
      name,
      imageUrl: imageUrl.toString(),
      updatedAt: Date.now(),
    });

    revalidatePath(`/coordinator/war-management/${warId}/reports`);
    updateTag(REPORTS_TAG);

    return { success: 'تم تحديث التقرير بنجاح' };
  } catch (error) {
    console.error('Error updating saved war report:', error);
    return { error: 'حدث خطأ أثناء تحديث التقرير' };
  }
}

export async function deleteSavedWarReport(
  _prevState: SavedReportActionResult | null,
  formData: FormData
): Promise<SavedReportActionResult> {
  if (!(await canEdit('wars'))) {
    return { error: 'ليس لديك صلاحية حذف التقارير المحفوظة' };
  }

  const warId = (formData.get('warId') as string)?.trim();
  const reportId = (formData.get('reportId') as string)?.trim();

  if (!warId || !reportId) {
    return { error: 'بيانات التقرير غير مكتملة' };
  }

  try {
    const reportRef = adminDb
      .collection('wars')
      .doc(warId)
      .collection('savedReports')
      .doc(reportId);
    const reportDoc = await reportRef.get();
    if (!reportDoc.exists) {
      return { error: 'التقرير غير موجود' };
    }

    await reportRef.delete();

    revalidatePath(`/coordinator/war-management/${warId}/reports`);
    updateTag(REPORTS_TAG);

    return { success: 'تم حذف التقرير بنجاح' };
  } catch (error) {
    console.error('Error deleting saved war report:', error);
    return { error: 'حدث خطأ أثناء حذف التقرير' };
  }
}
