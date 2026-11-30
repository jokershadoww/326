'use client';

import { useActionState, useState } from 'react';
import {
  disableAdmin,
  enableAdmin,
  deleteAdmin,
  updateAdmin,
  resetAdminPasswordAction,
} from '@/app/actions/admins';
import { Pencil, Eye } from 'lucide-react';

export default function AdminActions({
  uid,
  email,
  displayName,
  isSuper,
}: {
  uid: string;
  email: string;
  displayName: string;
  isSuper: boolean;
}) {
  const [disableState, disableAction, disablePending] = useActionState(disableAdmin, null);
  const [enableState, enableAction, enablePending] = useActionState(enableAdmin, null);
  const [deleteState, deleteAction, deletePending] = useActionState(deleteAdmin, null);
  const [updateState, updateAction, updatePending] = useActionState(updateAdmin, null);
  const [resetState, resetAction, resetPending] = useActionState(
    resetAdminPasswordAction,
    null
  );
  const [openEdit, setOpenEdit] = useState(false);
  const [openView, setOpenView] = useState(false);

  const states = [disableState, enableState, deleteState, updateState, resetState];
  const feedback =
    states.find((state) => state?.error) || states.find((state) => state?.success) || null;
  const isError = !!feedback?.error;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-center gap-2">
        <form
          action={disableAction}
          onSubmit={(event) => {
            if (!confirm('تعطيل الأدمن سيعطّل أيضاً الحسابات التابعة له. هل تريد المتابعة؟')) {
              event.preventDefault();
            }
          }}
        >
          <input type="hidden" name="uid" value={uid} />
          <input type="hidden" name="email" value={email} />
          <button
            type="submit"
            disabled={disablePending || isSuper}
            className="px-3 py-1 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 hover:bg-amber-500/20 disabled:opacity-50"
            title={isSuper ? 'لا يمكن تعطيل السوبر أدمن' : 'تعطيل'}
          >
            تعطيل
          </button>
        </form>
        <form action={enableAction}>
          <input type="hidden" name="uid" value={uid} />
          <input type="hidden" name="email" value={email} />
          <button
            type="submit"
            disabled={enablePending || isSuper}
            className="px-3 py-1 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 disabled:opacity-50"
            title={isSuper ? 'لا يمكن تعديل حالة السوبر أدمن' : 'تفعيل'}
          >
            تفعيل
          </button>
        </form>
        <form
          action={deleteAction}
          onSubmit={(event) => {
            if (!confirm('حذف الأدمن سيعطّل حساباته التابعة. هل تريد المتابعة؟')) {
              event.preventDefault();
            }
          }}
        >
          <input type="hidden" name="uid" value={uid} />
          <input type="hidden" name="email" value={email} />
          <button
            type="submit"
            disabled={deletePending || isSuper}
            className="px-3 py-1 rounded bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 disabled:opacity-50"
            title={isSuper ? 'لا يمكن حذف السوبر أدمن' : 'حذف'}
          >
            حذف
          </button>
        </form>
        <button
          type="button"
          onClick={() => setOpenEdit((value) => !value)}
          disabled={isSuper}
          className="p-2 rounded bg-blue-500/15 text-blue-400 border border-blue-500/25 hover:bg-blue-500/25 disabled:opacity-50"
          title="تعديل"
        >
          <Pencil className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => setOpenView((value) => !value)}
          className="p-2 rounded bg-slate-500/15 text-slate-200 border border-slate-500/25 hover:bg-slate-500/25"
          title="عرض"
        >
          <Eye className="w-5 h-5" />
        </button>
      </div>

      {feedback && (
        <div
          className={`p-2 rounded-lg border text-xs text-center ${
            isError
              ? 'bg-red-500/10 border-red-500/20 text-red-400'
              : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
          }`}
        >
          {feedback.error || feedback.success}
        </div>
      )}

      {openEdit && (
        <form
          action={updateAction}
          className="grid grid-cols-1 md:grid-cols-4 gap-2 items-center bg-background/30 p-3 rounded-lg border border-border"
        >
          <input type="hidden" name="uid" value={uid} />
          <input type="hidden" name="oldEmail" value={email} />
          <input
            name="displayName"
            defaultValue={displayName}
            placeholder="الاسم الجديد"
            className="px-2 py-1 rounded border border-border bg-background/50"
          />
          <input
            name="email"
            defaultValue={email}
            placeholder="البريد الجديد"
            type="email"
            className="px-2 py-1 rounded border border-border bg-background/50"
          />
          <input
            name="password"
            placeholder="كلمة مرور جديدة (اختياري)"
            type="password"
            autoComplete="new-password"
            className="px-2 py-1 rounded border border-border bg-background/50"
          />
          <button
            type="submit"
            disabled={updatePending}
            className="px-3 py-1 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20 hover:bg-blue-500/20 disabled:opacity-50"
          >
            {updatePending ? 'جاري الحفظ...' : 'حفظ'}
          </button>
        </form>
      )}

      {openView && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2 items-center bg-background/30 p-3 rounded-lg border border-border">
          <input
            readOnly
            value={email}
            className="px-2 py-1 rounded border border-border bg-background/50"
          />
          <input
            readOnly
            value={resetState?.tempPassword ? resetState.tempPassword : 'كلمة المرور غير قابلة للعرض'}
            className="px-2 py-1 rounded border border-border bg-background/50"
          />
          <form action={resetAction} className="contents">
            <input type="hidden" name="uid" value={uid} />
            <button
              type="submit"
              disabled={resetPending || isSuper}
              className="px-3 py-1 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 hover:bg-amber-500/20 disabled:opacity-50"
            >
              {resetPending ? 'جاري التوليد...' : 'توليد كلمة مرور مؤقتة'}
            </button>
          </form>
          <button
            type="button"
            onClick={() => {
              const value = resetState?.tempPassword;
              if (value) {
                void navigator.clipboard.writeText(value).catch(() => {});
              }
            }}
            disabled={!resetState?.tempPassword}
            className="px-3 py-1 rounded bg-zinc-500/10 text-zinc-300 border border-zinc-500/20 hover:bg-zinc-500/20 disabled:opacity-50"
          >
            نسخ كلمة المرور
          </button>
        </div>
      )}
    </div>
  );
}
