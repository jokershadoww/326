'use server';

import { adminDb } from '@/lib/firebase';
import { revalidatePath, updateTag, unstable_cache } from 'next/cache';
import { canEdit } from '@/lib/permissions';

export async function updateCastleDeliveryFields(prevState: any, formData: FormData) {
  if (!(await canEdit('accounts'))) {
    return { error: 'ليس لديك صلاحية تعديل بيانات التسليم' };
  }
  try {
    const id = (formData.get('id') as string)?.trim();
    if (!id) return { error: 'معرف القلعة مفقود' };

    const patch: Record<string, any> = {};
    const ownerName = (formData.get('ownerName') as string)?.trim();
    const securityCode = (formData.get('securityCode') as string)?.trim();
    const accountEmail = (formData.get('accountEmail') as string)?.trim();
    const accountPassword = (formData.get('accountPassword') as string)?.trim();

    if (ownerName !== undefined) patch.ownerName = ownerName;
    if (securityCode !== undefined) patch.securityCode = securityCode;
    if (accountEmail !== undefined) patch.accountEmail = accountEmail;
    if (accountPassword !== undefined) patch.accountPassword = accountPassword;

    await adminDb.collection('castles').doc(id).update(patch);
    revalidatePath('/coordinator/account-delivery');
    updateTag('castles');
    return { success: 'تم حفظ بيانات التسليم' };
  } catch (e) {
    console.error(e);
    return { error: 'فشل حفظ بيانات التسليم' };
  }
}

export async function getWarAccountDeliveries(warId: string) {
  const cached = unstable_cache(
    async () => {
      try {
        const snapshot = await adminDb.collection('wars').doc(warId).collection('accountDeliveries').get();
        const records: Record<string, any> = {};
        snapshot.docs.forEach((d: any) => {
          records[d.id] = { id: d.id, ...d.data() };
        });
        return { records: JSON.parse(JSON.stringify(records)) };
      } catch (e) {
        console.error(e);
        return { records: {} };
      }
    },
    ['war-deliveries', warId],
    { tags: ['war-deliveries', `war-deliveries-${warId}`], revalidate: 30 }
  );
  return cached();
}

export async function saveWarDeliverySettings(prevState: any, formData: FormData) {
  if (!(await canEdit('accounts'))) {
    return { error: 'ليس لديك صلاحية تعديل إعدادات التسليم' };
  }
  try {
    const warId = (formData.get('warId') as string)?.trim();
    if (!warId) return { error: 'معرف الحرب مفقود' };

    const attackVoiceNote = (formData.get('attackVoiceNote') as string)?.trim() || '';
    const defenseVoiceNote = (formData.get('defenseVoiceNote') as string)?.trim() || '';
    const applyToAll = formData.get('applyToAll') === 'on' || formData.get('applyToAll') === 'true';

    await adminDb.collection('wars').doc(warId).collection('accountDeliverySettings').doc('main').set({
      attackVoiceNote,
      defenseVoiceNote,
      applyToAll,
      updatedAt: Date.now(),
    }, { merge: true });

    // Apply to all castles in this war
    const castlesSnap = await adminDb.collection('castles').get();
    const deliveriesSnap = await adminDb.collection('wars').doc(warId).collection('accountDeliveries').get();
    const deliveryMap: Record<string, any> = {};
    deliveriesSnap.docs.forEach((d: any) => { deliveryMap[d.id] = d.data(); });

    const batch = adminDb.batch();
    for (const cDoc of castlesSnap.docs) {
      const castleId = cDoc.id;
      const existing = deliveryMap[castleId] || {};
      const mode = existing.palaceMode || 'none';

      let newVoice = existing.voiceNote || '';
      if (applyToAll) {
        const parts = [attackVoiceNote, defenseVoiceNote].filter(Boolean);
        newVoice = parts.join('\n');
      } else {
        if (mode === 'attack' && attackVoiceNote) newVoice = attackVoiceNote;
        if (mode === 'defense' && defenseVoiceNote) newVoice = defenseVoiceNote;
      }

      const ref = adminDb.collection('wars').doc(warId).collection('accountDeliveries').doc(castleId);
      batch.set(ref, {
        castleId,
        recipient: existing.recipient || '',
        voiceNote: newVoice,
        palaceMode: mode,
        hidePalace: existing.hidePalace || false,
        delivered: !!(existing.recipient),
        updatedAt: Date.now(),
      }, { merge: true });
    }
    await batch.commit();

    revalidatePath(`/coordinator/war-management/${warId}/account-delivery`);
    updateTag(`war-deliveries-${warId}`);
    updateTag('war-deliveries');
    return { success: 'تم حفظ الضبط وتطبيقه' };
  } catch (e) {
    console.error(e);
    return { error: 'فشل حفظ الضبط' };
  }
}

export async function saveWarAccountDelivery(prevState: any, formData: FormData) {
  if (!(await canEdit('accounts'))) {
    return { error: 'ليس لديك صلاحية تعديل التسليم' };
  }
  try {
    const warId = (formData.get('warId') as string)?.trim();
    const castleId = (formData.get('castleId') as string)?.trim();
    if (!warId || !castleId) return { error: 'بيانات غير مكتملة' };

    const recipient = (formData.get('recipient') as string)?.trim() || '';
    const voiceNote = (formData.get('voiceNote') as string)?.trim() || '';
    const palaceMode = (formData.get('palaceMode') as string)?.trim() || 'none';
    const hidePalace = formData.get('hidePalace') === 'on' || formData.get('hidePalace') === 'true';

    await adminDb.collection('wars').doc(warId).collection('accountDeliveries').doc(castleId).set({
      castleId,
      recipient,
      voiceNote,
      palaceMode,
      hidePalace,
      delivered: !!recipient,
      updatedAt: Date.now(),
    }, { merge: true });

    revalidatePath(`/coordinator/war-management/${warId}/account-delivery`);
    updateTag(`war-deliveries-${warId}`);
    updateTag('war-deliveries');
    return { success: 'تم حفظ التسليم' };
  } catch (e) {
    console.error(e);
    return { error: 'فشل حفظ التسليم' };
  }
}
