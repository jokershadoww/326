'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useActionState } from 'react';
import { addEnemyTable, updateEnemyTable, deleteEnemyTable } from '@/app/actions/enemy-tables';
import Modal from '@/components/ui/Modal';
import { Edit, Trash2, LogIn, Plus } from 'lucide-react';

export default function EnemyTablesClient({ tables: initialTables, readOnly = false }: { tables: any[]; readOnly?: boolean }) {
  const router = useRouter();
  const [tables, setTables] = useState<any[]>(initialTables || []);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<any | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function refresh() {
    startTransition(() => router.refresh());
  }

  return (
    <div className="p-6 space-y-6">
      <div className="p-6 rounded-2xl bg-secondary/30 border border-border space-y-3">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold">جداول الخصوم</h1>
          {readOnly && (
            <span className="px-2 py-1 rounded text-xs bg-amber-500/10 text-amber-400 border border-amber-500/20">
              عرض فقط
            </span>
          )}
        </div>
        <input
          type="text"
          placeholder="بحث"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm"
        />
      </div>

      {!readOnly && (
        <div className="flex justify-end">
          <button
            onClick={() => setAddOpen(true)}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm flex items-center gap-2"
          >
            <Plus className="w-4 h-4" /> إضافة مملكة
          </button>
        </div>
      )}

      {msg && <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm">{msg}</div>}

      <div className="space-y-3">
        {tables.filter((t) => !search || String(t.name).includes(search)).map((t) => (
          <div key={t.id} className="p-4 rounded-2xl bg-secondary/30 border border-border flex items-center justify-between gap-3">
            <div className="font-bold text-lg">مملكة / {t.name}</div>
            <div className="flex items-center gap-2">
              <a
                href={`/coordinator/enemy-tables/${t.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-400"
                title="دخول"
              >
                <LogIn className="w-4 h-4" />
              </a>
              {!readOnly && (
                <>
                  <button
                    onClick={() => setEditing(t)}
                    className="p-2 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-400"
                    title="تعديل"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  <form
                    action={async (fd) => {
                      await deleteEnemyTable(null as any, fd);
                      setTables((prev) => prev.filter((x) => x.id !== t.id));
                      setMsg('تم الحذف من جداول الخصوم');
                    }}
                  >
                    <input type="hidden" name="id" value={t.id} />
                    <button
                      type="submit"
                      className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400"
                      title="حذف"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        ))}
        {tables.length === 0 && (
          <div className="text-center text-muted-foreground py-8">لا توجد جداول خصوم</div>
        )}
      </div>

      {!readOnly && editing && (
        <EditModal
          table={editing}
          onClose={() => setEditing(null)}
          onSaved={(name) => {
            setTables((prev) => prev.map((t) => (t.id === editing.id ? { ...t, name } : t)));
            setEditing(null);
            setMsg('تم تعديل الاسم');
          }}
        />
      )}

      {!readOnly && addOpen && (
        <AddModal
          onClose={() => setAddOpen(false)}
          onSaved={(name, newId) => {
            setTables((prev) => [{ id: newId, name, warId: null, createdAt: Date.now() }, ...prev]);
            setAddOpen(false);
            setMsg('تم الإضافة');
          }}
        />
      )}
    </div>
  );
}

function EditModal({ table, onClose, onSaved }: { table: any; onClose: () => void; onSaved: (name: string) => void }) {
  const [name, setName] = useState(table.name);
  const [state, formAction, isPending] = useActionState(updateEnemyTable, null);

  return (
    <Modal isOpen={true} onClose={onClose} title="تعديل الاسم">
      <form
        action={async (fd) => {
          fd.set('id', table.id);
          fd.set('name', name);
          await formAction(fd);
          if (!state?.error) onSaved(name);
        }}
        className="space-y-4"
      >
        <input type="hidden" name="id" value={table.id} />
        <div>
          <label className="block text-sm mb-1">الاسم</label>
          <input
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full bg-background border border-border rounded-lg px-3 py-2"
          />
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


function AddModal({ onClose, onSaved }: { onClose: () => void; onSaved: (name: string, id: string) => void }) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const fd = new FormData(e.currentTarget);
    fd.set('name', name);
    const res: any = await addEnemyTable(null, fd);
    setBusy(false);
    if (res?.error) {
      setError(res.error);
      return;
    }
    onSaved(name, res.id);
  };

  return (
    <Modal isOpen={true} onClose={onClose} title="إضافة مملكة">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="block text-sm mb-1">الرقم/الاسم</label>
          <input
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full bg-background border border-border rounded-lg px-3 py-2"
          />
        </div>
        {error && <div className="text-red-400 text-sm">{error}</div>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-muted-foreground">إلغاء</button>
          <button type="submit" disabled={busy || !name} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm">
            {busy ? 'جاري الإضافة...' : 'إضافة'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
