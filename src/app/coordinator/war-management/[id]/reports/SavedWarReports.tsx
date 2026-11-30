'use client';

import { useActionState, useEffect, useRef } from 'react';
import {
  addSavedWarReport,
  type SavedReportActionResult,
  type SavedWarReport,
} from '@/app/actions/war-reports';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ImagePlus,
  Link2,
  Loader2,
  Plus,
  Save,
} from 'lucide-react';
import SavedReportCard from './SavedReportCard';

export default function SavedWarReports({
  warId,
  initialReports,
  canEdit,
}: {
  warId: string;
  initialReports: SavedWarReport[];
  canEdit: boolean;
}) {
  const [state, formAction, pending] = useActionState<SavedReportActionResult | null, FormData>(
    addSavedWarReport,
    null
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.success) formRef.current?.reset();
  }, [state]);

  return (
    <section className="rounded-3xl bg-slate-900/50 border border-white/10 backdrop-blur-xl p-6">
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-5">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-300 text-xs font-medium mb-2">
            <Save className="w-3.5 h-3.5" />
            أرشيف التقارير
          </div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <ImagePlus className="w-5 h-5 text-blue-400" />
            تقارير للحفظ
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            احفظ صور تقارير الحرب بروابط مباشرة، ثم حمّل كل الصور مرة واحدة.
          </p>
        </div>

        {initialReports.length > 0 && (
          <a
            href={`/api/war-reports/${encodeURIComponent(warId)}/download-all`}
            download
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-200 hover:text-white text-sm font-medium transition-all hover:scale-[1.02] active:scale-95 print:hidden"
          >
            <Download className="w-4 h-4" />
            تحميل كل الصور
          </a>
        )}
      </div>

      {canEdit && (
        <form
          ref={formRef}
          action={formAction}
          className="rounded-2xl border border-white/10 bg-slate-950/35 p-4 mb-5 print:hidden"
        >
          <input type="hidden" name="warId" value={warId} />

          <div className="grid grid-cols-1 md:grid-cols-[1fr_1.6fr_auto] gap-3 md:items-end">
            <div className="space-y-1.5">
              <label htmlFor="saved-report-name" className="text-xs text-slate-400">
                اسم الصورة
              </label>
              <input
                id="saved-report-name"
                name="name"
                type="text"
                required
                maxLength={120}
                placeholder="مثال: تقرير الجولة الأولى"
                className="w-full rounded-xl bg-slate-900/80 border border-white/10 px-3 py-2.5 text-sm text-slate-200 placeholder:text-slate-600 outline-none focus:border-blue-500/50 focus:ring-2 focus:ring-blue-500/10"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="saved-report-image-url" className="text-xs text-slate-400">
                رابط الصورة
              </label>
              <div className="relative">
                <Link2 className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  id="saved-report-image-url"
                  name="imageUrl"
                  type="url"
                  required
                  dir="ltr"
                  placeholder="https://example.com/report.jpg"
                  className="w-full rounded-xl bg-slate-900/80 border border-white/10 pr-9 pl-3 py-2.5 text-sm text-slate-200 placeholder:text-slate-600 outline-none focus:border-blue-500/50 focus:ring-2 focus:ring-blue-500/10"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={pending}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 disabled:cursor-not-allowed px-5 py-2.5 text-sm font-medium text-white transition-all hover:scale-[1.02] active:scale-95"
            >
              {pending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              {pending ? 'جاري الحفظ...' : 'إضافة تقرير'}
            </button>
          </div>

          {state?.error && (
            <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-rose-300">
              <AlertCircle className="w-3.5 h-3.5" />
              {state.error}
            </p>
          )}
          {state?.success && (
            <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {state.success}
            </p>
          )}
        </form>
      )}

      {initialReports.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-8 text-center">
          <ImagePlus className="w-10 h-10 text-slate-600 mx-auto mb-3" />
          <p className="text-sm text-slate-400">لم تتم إضافة أي تقرير محفوظ بعد.</p>
          {canEdit && (
            <p className="text-xs text-slate-600 mt-1">
              أضف اسم الصورة ورابطها من النموذج أعلاه لتظهر هنا.
            </p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {initialReports.map((report) => (
            <SavedReportCard
              key={report.id}
              report={report}
              warId={warId}
              canEdit={canEdit}
            />
          ))}
        </div>
      )}
    </section>
  );
}
