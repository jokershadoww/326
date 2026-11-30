'use client';

import { Printer } from 'lucide-react';

export default function PrintReportButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-slate-200 hover:text-white text-sm font-medium transition-all hover:scale-[1.02] active:scale-95 print:hidden"
    >
      <Printer className="w-4 h-4" />
      طباعة التقرير
    </button>
  );
}
