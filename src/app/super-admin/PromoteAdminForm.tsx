'use client';

import { useActionState } from 'react';
import { setAdminRoleByEmail } from '@/app/actions/admins';

export default function PromoteAdminForm() {
  const [state, formAction, isPending] = useActionState(setAdminRoleByEmail, null);

  return (
    <form action={formAction} className="space-y-3">
      {state?.error && (
        <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm text-center">
          {state.error}
        </div>
      )}
      {state?.success && (
        <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm text-center">
          {state.success}
        </div>
      )}
      <input
        name="email"
        type="email"
        required
        placeholder="example@domain.com"
        className="w-full bg-secondary/50 border border-border rounded-lg py-2.5 px-3 outline-none"
      />
      <button
        type="submit"
        disabled={isPending}
        className="px-4 py-2 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 hover:bg-emerald-500/25 disabled:opacity-50"
      >
        {isPending ? 'جاري الترقية...' : 'ترقية'}
      </button>
    </form>
  );
}
