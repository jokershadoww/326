'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useActionState } from 'react';
import { updateCastleDeliveryFields } from '@/app/actions/account-delivery';
import { Castle, CASTLE_RANKS, CASTLE_TYPES } from '@/types/castle';
import { Copy, Edit, ShieldCheck } from 'lucide-react';
import Modal from '@/components/ui/Modal';

function buildCopyText(c: Castle) {
  return [
    `اسم القلعه: ${c.name}`,
    `صاحب القلعه: ${c.ownerName || ''}`,
    `عدد مدرع الرماه: ${c.archersArmor || 0}`,
    `عدد مدرع الثكنه: ${c.barracksArmor || 0}`,
    `حساب القلعه: ${c.accountEmail || ''}`,
    `باسورد القلعه: ${c.accountPassword || ''}`,
  ].join('\n');
}

export default function AccountDeliveryClient({ castles: initial, readOnly = false }: { castles: Castle[]; readOnly?: boolean }) {
  const router = useRouter();
  const [castles, setCastles] = useState<Castle[]>(initial);
  const [rankFilter, setRankFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Castle | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const filtered = castles.filter((c) => {
    if (rankFilter !== 'all' && c.rank !== rankFilter) return false;
    if (typeFilter !== 'all' && c.type !== typeFilter) return false;
    if (search.trim() && !c.name.toLowerCase().includes(search.trim().toLowerCase())) return false;
    return true;
  });

  async function handleCopy(c: Castle) {
    const text = buildCopyText(c);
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
    setMsg(ok ? 'تم نسخ بيانات القلعه' : 'فشل النسخ');
    setTimeout(() => setMsg(null), 2000);
  }

  function handleSaved(updated: Castle) {
    setCastles((prev) => prev.map((c) => (c.id === updated.id ? { ...c, ...updated } : c)));
    setEditing(null);
    startTransition(() => router.refresh());
  }

  return (
    <div className="space-y-6">
      <div className="p-6 rounded-2xl bg-secondary/30 border border-border">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold">تسليم الحسابات</h1>
          {readOnly && (
            <span className="px-2 py-1 rounded text-xs bg-amber-500/10 text-amber-400 border border-amber-500/20">
              عرض فقط
            </span>
          )}
        </div>
        <p className="text-muted-foreground text-sm mt-1">إدارة بيانات تسلیم حسابات القلاع.</p>
      </div>

      {msg && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm">{msg}</div>
      )}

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

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((c) => (
          <div key={c.id} className="p-4 rounded-2xl bg-secondary/30 border border-border space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-lg">{c.name}</h3>
                <p className="text-xs text-muted-foreground">{CASTLE_RANKS[c.rank]} — {CASTLE_TYPES[c.type]}</p>
              </div>
              {!readOnly && (
                <button onClick={() => setEditing(c)} className="p-2 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-400">
                  <Edit className="w-4 h-4" />
                </button>
              )}
            </div>
            <div className="text-sm space-y-1">
              <p>مدرع الرماه: <span className="font-mono">{c.archersArmor || 0}</span></p>
              <p>مدرع الثكنه: <span className="font-mono">{c.barracksArmor || 0}</span></p>
              <p>صاحب القلعه: <span className="font-mono">{c.ownerName || '—'}</span></p>
              <p>الحساب: <span className="font-mono">{c.accountEmail || '—'}</span></p>
              <p>الباسورد: <span className="font-mono">{c.accountPassword || '—'}</span></p>
              <p className="flex items-center gap-1">كود الأمان: <ShieldCheck className="w-4 h-4 text-amber-400" /> <span className="font-mono">{c.securityCode || '—'}</span></p>
            </div>
            <button
              onClick={() => handleCopy(c)}
              className="w-full mt-2 px-3 py-2 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary text-sm flex items-center justify-center gap-2"
            >
              <Copy className="w-4 h-4" /> نسخ
            </button>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="col-span-full text-center text-muted-foreground py-8">لا توجد قلاع</div>
        )}
      </div>

      {editing && (
        <EditCastleDeliveryModal
          castle={editing}
          onClose={() => setEditing(null)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}

function EditCastleDeliveryModal({ castle, onClose, onSaved }: { castle: Castle; onClose: () => void; onSaved: (c: Castle) => void }) {
  const [state, formAction, isPending] = useActionState(updateCastleDeliveryFields, null);

  return (
    <Modal isOpen={true} onClose={onClose} title={`تعديل تسليم: ${castle.name}`}>
      <form
        action={async (fd) => {
          fd.set('id', castle.id);
          await formAction(fd);
          // optimistic update
          onSaved({
            ...castle,
            ownerName: (fd.get('ownerName') as string) || castle.ownerName,
            securityCode: (fd.get('securityCode') as string) || castle.securityCode,
            accountEmail: (fd.get('accountEmail') as string) || castle.accountEmail,
            accountPassword: (fd.get('accountPassword') as string) || castle.accountPassword,
          });
        }}
        className="space-y-4"
      >
        <input type="hidden" name="id" value={castle.id} />
        <div>
          <label className="block text-sm mb-1">اسم صاحب القلعه</label>
          <input name="ownerName" defaultValue={castle.ownerName || ''} className="w-full bg-background border border-border rounded-lg px-3 py-2" />
        </div>
        <div>
          <label className="block text-sm mb-1">كود الأمان</label>
          <input name="securityCode" defaultValue={castle.securityCode || ''} className="w-full bg-background border border-border rounded-lg px-3 py-2" />
        </div>
        <div>
          <label className="block text-sm mb-1">حساب القلعه</label>
          <input name="accountEmail" defaultValue={castle.accountEmail || ''} className="w-full bg-background border border-border rounded-lg px-3 py-2" />
        </div>
        <div>
          <label className="block text-sm mb-1">باسورد القلعه</label>
          <input name="accountPassword" defaultValue={castle.accountPassword || ''} className="w-full bg-background border border-border rounded-lg px-3 py-2" />
        </div>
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