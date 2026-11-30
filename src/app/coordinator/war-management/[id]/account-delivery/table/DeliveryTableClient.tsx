'use client';

import { useState } from 'react';
import { useActionState } from 'react';
import { saveWarAccountDelivery } from '@/app/actions/account-delivery';
import { Castle, CASTLE_RANKS, CASTLE_TYPES } from '@/types/castle';
import { Copy, Edit, Save } from 'lucide-react';
import Modal from '@/components/ui/Modal';

interface DeliveryRecord {
  castleId: string;
  recipient?: string;
  voiceNote?: string;
  palaceMode?: string;
  hidePalace?: boolean;
  delivered?: boolean;
}

function buildCopyText(c: Castle, d?: DeliveryRecord) {
  const lines = [
    `اسم القلعه: ${c.name}`,
    `صاحب القلعه: ${c.ownerName || ''}`,
    `عدد مدرع الرماه: ${c.archersArmor || 0}`,
    `عدد مدرع الثكنه: ${c.barracksArmor || 0}`,
    `حساب القلعه: ${c.accountEmail || ''}`,
    `باسورد القلعه: ${c.accountPassword || ''}`,
  ];
  if (d?.recipient) lines.push(`المستلم: ${d.recipient}`);
  if (!d?.hidePalace && d?.palaceMode && d.palaceMode !== 'none') {
    const palaceLabel = d.palaceMode === 'attack' ? 'قصر هجوم' : d.palaceMode === 'defense' ? 'قصر دفاع' : d.palaceMode;
    lines.push(`قصر: ${palaceLabel}`);
  }
  if (d?.voiceNote) lines.push(`صوتيه/رابط: ${d.voiceNote}`);
  return lines.join('\n');
}

export default function DeliveryTableClient({
  warId,
  warName,
  castles,
  initialDeliveries,
  mode = 'delivered',
  readOnly = false,
}: {
  warId: string;
  warName: string;
  castles: Castle[];
  initialDeliveries: Record<string, DeliveryRecord>;
  mode?: 'delivered' | 'undelivered';
  readOnly?: boolean;
}) {
  const [deliveries, setDeliveries] = useState<Record<string, DeliveryRecord>>(initialDeliveries || {});

  const [editingId, setEditingId] = useState<string | null>(null);
  const [rankFilter, setRankFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const filtered = castles.filter((c) => {
    if (rankFilter !== 'all' && c.rank !== rankFilter) return false;
    if (typeFilter !== 'all' && c.type !== typeFilter) return false;
    if (search.trim() && !c.name.toLowerCase().includes(search.trim().toLowerCase())) return false;
    return true;
  });

  const delivered = filtered.filter((c) => deliveries[c.id]?.recipient);
  const undelivered = filtered.filter((c) => !deliveries[c.id]?.recipient);
  const list = mode === 'delivered' ? delivered : undelivered;

  async function handleCopy(c: Castle) {
    const text = buildCopyText(c, deliveries[c.id]);
    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch {}
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {}
    }
    if (!ok) alert('تعذر النسخ تلقائياً.\n' + text);
  }

  const editingCastle = castles.find((c) => c.id === editingId) || null;
  const editingDelivery = editingId ? deliveries[editingId] : undefined;

  const title = mode === 'delivered' ? 'جدول التسليم' : 'القلاع غير المسلمة';

  return (
    <div className="p-6 space-y-6">
      <div className="p-6 rounded-2xl bg-secondary/30 border border-border">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold">{title} — {warName}</h1>
          {readOnly && (
            <span className="px-2 py-1 rounded text-xs bg-amber-500/10 text-amber-400 border border-amber-500/20">
              عرض فقط
            </span>
          )}
        </div>
        <p className="text-muted-foreground text-sm mt-1">
          {readOnly ? 'عرض ونسخ بيانات التسليم.' : 'نسخ/تعديل بيانات التسليم.'}
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 p-4 rounded-2xl bg-secondary/20 border border-border">
        <select value={rankFilter} onChange={(e) => setRankFilter(e.target.value)} className="bg-background border border-border rounded-lg px-3 py-2 text-sm">
          <option value="all">كل الصفوف</option>
          <option value="row1">صف أول</option>
          <option value="row2">صف ثاني</option>
          <option value="row3">صف ثالث</option>
        </select>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="bg-background border border-border rounded-lg px-3 py-2 text-sm">
          <option value="all">كل الأنواع</option>
          <option value="mixed">خطين</option>
          <option value="archers">رماة</option>
          <option value="barracks">ثكنة</option>
        </select>
        <input
          type="text"
          placeholder="بحث باسم القلعه..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 min-w-[200px] bg-background border border-border rounded-lg px-3 py-2 text-sm"
        />
      </div>

      {/* Single table */}
      <div className="rounded-2xl bg-secondary/30 border border-border overflow-hidden">
        <div className="px-4 py-3 border-b border-border font-bold">{title}</div>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-secondary/50 text-muted-foreground text-xs uppercase">
              <tr>
                <th className="px-4 py-3">اسم القلعه</th>
                <th className="px-4 py-3">المستلم</th>
                <th className="px-4 py-3 text-center">نسخ</th>
                <th className="px-4 py-3 text-center">تعديل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {list.map((c) => {
                const d = deliveries[c.id];
                return (
                  <tr key={c.id} className="hover:bg-white/5">
                    <td className="px-4 py-3 font-medium">{c.name}</td>
                    <td className="px-4 py-3">{d?.recipient || '—'}</td>
                    <td className="px-4 py-3 text-center">
                      <button onClick={() => handleCopy(c)} className="p-2 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary">
                        <Copy className="w-4 h-4" />
                      </button>
                    </td>
                    <td className="px-4 py-3 text-center">
                      {!readOnly ? (
                        <button onClick={() => setEditingId(c.id)} className="p-2 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-400">
                          <Edit className="w-4 h-4" />
                        </button>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {list.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">
                    {mode === 'delivered' ? 'لا توجد تسليمات' : 'تم تسليم الكل'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {mode === 'delivered' && (
        <div className="flex justify-center">
          <a
            href={`/coordinator/war-management/${warId}/account-delivery/undelivered`}
            target="_blank"
            rel="noopener noreferrer"
            className="p-3 rounded-xl bg-secondary/30 border border-border hover:bg-secondary/50 text-muted-foreground transition-colors"
            title="فتح جدول القلاع غير المسلمة"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M3 6h18M3 14h18M3 18h18" />
            </svg>
          </a>
        </div>
      )}

      {!readOnly && editingCastle && (
        <EditDeliveryModal
          warId={warId}
          castle={editingCastle}
          initial={editingDelivery}
          onClose={() => setEditingId(null)}
          onSaved={(payload) => {
            setDeliveries((prev) => ({
              ...prev,
              [editingCastle.id]: { castleId: editingCastle.id, ...payload, delivered: !!payload.recipient },
            }));
            setEditingId(null);
          }}
        />
      )}
    </div>
  );
}

function EditDeliveryModal({
  warId,
  castle,
  initial,
  onClose,
  onSaved,
}: {
  warId: string;
  castle: Castle;
  initial?: DeliveryRecord;
  onClose: () => void;
  onSaved: (p: { recipient: string; voiceNote: string; palaceMode: string; hidePalace: boolean }) => void;
}) {
  const [recipient, setRecipient] = useState(initial?.recipient || '');
  const [voiceNote, setVoiceNote] = useState(initial?.voiceNote || '');
  const [palaceMode, setPalaceMode] = useState(initial?.palaceMode || 'none');
  const [hidePalace, setHidePalace] = useState(initial?.hidePalace || false);
  const [state, formAction, isPending] = useActionState(saveWarAccountDelivery, null);

  return (
    <Modal isOpen={true} onClose={onClose} title={`تعديل تسليم: ${castle.name}`}>
      <form
        action={async (fd) => {
          fd.set('warId', warId);
          fd.set('castleId', castle.id);
          fd.set('hidePalace', hidePalace ? 'true' : 'false');
          await formAction(fd);
          onSaved({ recipient, voiceNote, palaceMode, hidePalace });
        }}
        className="space-y-4"
      >
        <input type="hidden" name="warId" value={warId} />
        <input type="hidden" name="castleId" value={castle.id} />
        <div>
          <label className="block text-sm mb-1">المستلم</label>
          <input name="recipient" value={recipient} onChange={(e) => setRecipient(e.target.value)} className="w-full bg-background border border-border rounded-lg px-3 py-2" />
        </div>
        <div>
          <label className="block text-sm mb-1">صوتيه/رابط</label>
          <input name="voiceNote" value={voiceNote} onChange={(e) => setVoiceNote(e.target.value)} className="w-full bg-background border border-border rounded-lg px-3 py-2" />
        </div>
        <div>
          <label className="block text-sm mb-1">قصر</label>
          <select name="palaceMode" value={palaceMode} onChange={(e) => setPalaceMode(e.target.value)} className="w-full bg-background border border-border rounded-lg px-3 py-2">
            <option value="none">عرض الكل</option>
            <option value="attack">قصر هجوم</option>
            <option value="defense">قصر دفاع</option>
          </select>
          <label className="flex items-center gap-2 text-sm mt-2">
            <input type="checkbox" checked={hidePalace} onChange={(e) => setHidePalace(e.target.checked)} />
            إخفاء القصر (إلغاء الخانة بالكامل)
          </label>
        </div>
        {state?.error && <div className="text-red-400 text-sm">{state.error}</div>}
        {state?.success && <div className="text-emerald-400 text-sm">{state.success}</div>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-muted-foreground">إلغاء</button>
          <button type="submit" disabled={isPending} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm flex items-center gap-2">
            <Save className="w-4 h-4" /> {isPending ? 'جاري الحفظ...' : 'حفظ'}
          </button>
        </div>
      </form>
    </Modal>
  );
}