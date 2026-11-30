'use client';

import { useState, useTransition, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useActionState } from 'react';
import { saveWarAccountDelivery, saveWarDeliverySettings } from '@/app/actions/account-delivery';
import { Castle, CASTLE_RANKS, CASTLE_TYPES } from '@/types/castle';
import { Copy, Save, ShieldCheck, Settings } from 'lucide-react';
import Modal from '@/components/ui/Modal';

interface DeliveryRecord {
  castleId: string;
  recipient?: string;
  voiceNote?: string;
  palaceMode?: string;
  hidePalace?: boolean;
  delivered?: boolean;
}

export default function WarAccountDeliveryClient({
  warId,
  warName,
  castles,
  initialDeliveries,
  readOnly = false,
}: {
  warId: string;
  warName: string;
  castles: Castle[];
  initialDeliveries: Record<string, DeliveryRecord>;
  readOnly?: boolean;
}) {
  const router = useRouter();
  const [deliveries, setDeliveries] = useState<Record<string, DeliveryRecord>>(initialDeliveries || {});
  const [msg, setMsg] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [rankFilter, setRankFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>('');

  const visibleCastles = castles.filter((c) => {
    if (deliveries[c.id]?.recipient) return false; // hide saved/delivered
    if (rankFilter !== 'all' && c.rank !== rankFilter) return false;
    if (typeFilter !== 'all' && c.type !== typeFilter) return false;
    if (search.trim() && !c.name.toLowerCase().includes(search.trim().toLowerCase())) return false;
    return true;
  });

  function handleSaved(castleId: string, payload: { recipient: string; voiceNote: string; palaceMode: string; hidePalace: boolean }) {
    setDeliveries((prev) => ({
      ...prev,
      [castleId]: { castleId, ...payload, delivered: !!payload.recipient },
    }));
    setMsg('تم حفظ التسليم');
    setTimeout(() => setMsg(null), 2000);
  }

  return (
    <div className="space-y-6">
      <div className="p-6 rounded-2xl bg-secondary/30 border border-border flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">تسليم حسابات — {warName}</h1>
            {readOnly && (
              <span className="px-2 py-1 rounded text-xs bg-amber-500/10 text-amber-400 border border-amber-500/20">
                عرض فقط
              </span>
            )}
          </div>
          <p className="text-muted-foreground text-sm mt-1">تسلیم حسابات القلاع لهذه الحرب.</p>
        </div>
        {!readOnly && (
          <button
            onClick={() => setSettingsOpen(true)}
            className="p-3 rounded-xl bg-secondary/40 hover:bg-secondary/60 text-muted-foreground transition-colors"
            title="الضبط"
          >
            <Settings className="w-5 h-5" />
          </button>
        )}
      </div>

      {msg && <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm">{msg}</div>}

      {/* Sidebar icons */}
      <div className="flex flex-wrap items-center justify-center gap-4 p-4 rounded-2xl bg-secondary/20 border border-border">
        <a
          href={`/coordinator/war-management/${warId}/account-delivery/table`}
          target="_blank"
          rel="noopener noreferrer"
          className="p-3 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary transition-colors"
          title="فتح جدول التسليم في صفحة جديدة"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M3 6h18M3 14h18M3 18h18" />
          </svg>
        </a>
        <span className="text-xs text-muted-foreground">فتح جدول التسليم</span>

        <a
          href={`/coordinator/war-management/${warId}/account-delivery/undelivered`}
          target="_blank"
          rel="noopener noreferrer"
          className="p-3 rounded-xl bg-secondary/40 hover:bg-secondary/60 text-muted-foreground transition-colors"
          title="فتح جدول القلاع غير المسلمة في صفحة جديدة"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M3 6h18M3 14h18M3 18h18" />
          </svg>
        </a>
        <span className="text-xs text-muted-foreground">فتح جدول غير المسلمة</span>

        <div className="w-full border-t border-border pt-3 mt-1 space-y-1 text-sm max-w-xs">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">المسلمة</span>
            <span className="font-bold text-emerald-400">{Object.values(deliveries).filter((d) => d?.recipient).length}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">غير المسلمة</span>
            <span className="font-bold text-amber-400">{castles.length - Object.values(deliveries).filter((d) => d?.recipient).length}</span>
          </div>
        </div>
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

      {/* Main cards */}
      { (search.trim() || rankFilter !== 'all' || typeFilter !== 'all') ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleCastles.length === 0 && (
            <div className="col-span-full text-center text-muted-foreground py-8">تم تسليم جميع القلاع (أو لا توجد نتائج)</div>
          )}
          {visibleCastles.map((c) => (
            <DeliveryCard
              key={c.id}
              warId={warId}
              castle={c}
              initial={deliveries[c.id]}
              readOnly={readOnly}
              onSaved={(payload) => handleSaved(c.id, payload)}
            />
          ))}
        </div>
      ) : (
        <div className="text-center text-muted-foreground py-8">استخدم البحث أو الفلاتر لعرض القلاع</div>
      ) }

    {settingsOpen && (
      <SettingsModal
        warId={warId}
        onClose={() => setSettingsOpen(false)}
        onSaved={() => {
          setSettingsOpen(false);
          router.refresh();
        }}
      />
    )}
    </div>
  );
}

function buildCopyText(c: Castle, d: DeliveryRecord | undefined) {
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

function DeliveryCard({ warId, castle, initial, readOnly = false, onSaved }: { warId: string; castle: Castle; initial?: DeliveryRecord; readOnly?: boolean; onSaved: (p: any) => void }) {
  const [state, formAction, isPending] = useActionState(saveWarAccountDelivery, null);
  const [recipient, setRecipient] = useState(initial?.recipient || '');
  const [voiceNote, setVoiceNote] = useState(initial?.voiceNote || '');
  const [palaceMode, setPalaceMode] = useState(initial?.palaceMode || 'none');
  const [hidePalace, setHidePalace] = useState(initial?.hidePalace || false);
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const text = buildCopyText(castle, { castleId: castle.id, recipient, voiceNote, palaceMode, hidePalace });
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
        ta.style.top = '0';
        ta.style.left = '0';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch (e) {
        console.error(e);
      }
    }
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } else {
      alert('تعذر النسخ تلقائياً. النص:\n' + text);
    }
  }

  return (
    <div className="p-4 rounded-2xl bg-secondary/30 border border-border space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-bold text-lg">{castle.name}</h3>
          <p className="text-xs text-muted-foreground">{CASTLE_RANKS[castle.rank]} — {CASTLE_TYPES[castle.type]}</p>
        </div>
        <div className="text-xs text-muted-foreground">
          مدرع رماه {castle.archersArmor || 0} / ثكنه {castle.barracksArmor || 0}
        </div>
      </div>

      <div className="text-sm space-y-1">
        <p>صاحب القلعه: <span className="font-mono">{castle.ownerName || '—'}</span></p>
        <p>الحساب: <span className="font-mono">{castle.accountEmail || '—'}</span></p>
        <p>الباسورد: <span className="font-mono">{castle.accountPassword || '—'}</span></p>
      </div>

      <form
        action={async (fd) => {
          fd.set('warId', warId);
          fd.set('castleId', castle.id);
          fd.set('hidePalace', hidePalace ? 'true' : 'false');
          await formAction(fd);
          onSaved({ recipient, voiceNote, palaceMode, hidePalace });
        }}
        className="space-y-3"
      >
        <input type="hidden" name="warId" value={warId} />
        <input type="hidden" name="castleId" value={castle.id} />
        <div>
          <label className="block text-sm mb-1">المستلم</label>
          <input name="recipient" value={recipient} onChange={(e) => setRecipient(e.target.value)} disabled={readOnly} className="w-full bg-background border border-border rounded-lg px-3 py-2 disabled:opacity-60" />
        </div>
        <div>
          <label className="block text-sm mb-1">صوتيه/رابط</label>
          <input name="voiceNote" value={voiceNote} onChange={(e) => setVoiceNote(e.target.value)} disabled={readOnly} className="w-full bg-background border border-border rounded-lg px-3 py-2 disabled:opacity-60" />
        </div>
        <div>
          <label className="block text-sm mb-1">قصر</label>
          <select name="palaceMode" value={palaceMode} onChange={(e) => setPalaceMode(e.target.value)} disabled={readOnly} className="w-full bg-background border border-border rounded-lg px-3 py-2 disabled:opacity-60">
            <option value="none">عرض الكل</option>
            <option value="attack">قصر هجوم</option>
            <option value="defense">قصر دفاع</option>
          </select>
          <label className="flex items-center gap-2 text-sm mt-2">
            <input type="checkbox" checked={hidePalace} onChange={(e) => setHidePalace(e.target.checked)} disabled={readOnly} />
            إخفاء القصر (إلغاء الخانة بالكامل)
          </label>
        </div>
        {state?.error && <div className="text-red-400 text-sm">{state.error}</div>}
        {state?.success && <div className="text-emerald-400 text-sm">{state.success}</div>}
        <div className="flex items-center gap-2">
          {!readOnly && (
            <button type="submit" disabled={isPending} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm flex items-center gap-2">
              <Save className="w-4 h-4" /> {isPending ? 'جاري الحفظ...' : 'حفظ'}
            </button>
          )}
          <button type="button" onClick={handleCopy} className="px-4 py-2 bg-secondary text-foreground rounded-lg text-sm flex items-center gap-2">
            <Copy className="w-4 h-4" /> {copied ? 'تم النسخ' : 'نسخ'}
          </button>
        </div>
      </form>
    </div>
  );
}


function SettingsModal({
  warId,
  onClose,
  onSaved,
}: {
  warId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [attackVoiceNote, setAttackVoiceNote] = useState('');
  const [defenseVoiceNote, setDefenseVoiceNote] = useState('');
  const [applyToAll, setApplyToAll] = useState(false);
  const [state, formAction, isPending] = useActionState(saveWarDeliverySettings, null);

  useEffect(() => {
    if (state?.success) onSaved();
  }, [state, onSaved]);

  return (
    <Modal isOpen={true} onClose={onClose} title="الضبط">
      <form
        action={async (fd) => {
          fd.set('warId', warId);
          fd.set('applyToAll', applyToAll ? 'true' : 'false');
          await formAction(fd);
        }}
        className="space-y-4"
      >
        <input type="hidden" name="warId" value={warId} />
        <div>
          <label className="block text-sm mb-1">صوتيه قصر الهجوم</label>
          <input
            name="attackVoiceNote"
            value={attackVoiceNote}
            onChange={(e) => setAttackVoiceNote(e.target.value)}
            placeholder="رابط أو نص"
            className="w-full bg-background border border-border rounded-lg px-3 py-2"
          />
        </div>
        <div>
          <label className="block text-sm mb-1">صوتيه قصر الدفاع</label>
          <input
            name="defenseVoiceNote"
            value={defenseVoiceNote}
            onChange={(e) => setDefenseVoiceNote(e.target.value)}
            placeholder="رابط أو نص"
            className="w-full bg-background border border-border rounded-lg px-3 py-2"
          />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={applyToAll} onChange={(e) => setApplyToAll(e.target.checked)} />
          للجميع (لصق الرابطين معاً في كل القلاع)
        </label>
        {state?.error && <div className="text-red-400 text-sm">{state.error}</div>}
        {state?.success && <div className="text-emerald-400 text-sm">{state.success}</div>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-muted-foreground">إلغاء</button>
          <button type="submit" disabled={isPending} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm">
            {isPending ? 'جاري الحفظ...' : 'حفظ'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
