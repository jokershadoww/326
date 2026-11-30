'use client';

import { useActionState, useState } from 'react';
import {
  deleteSavedWarReport,
  updateSavedWarReport,
  type SavedReportActionResult,
  type SavedWarReport,
} from '@/app/actions/war-reports';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  ImageOff,
  Loader2,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';

function SavedReportImage({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="h-44 w-full flex flex-col items-center justify-center gap-2 bg-slate-950/70 text-slate-500">
        <ImageOff className="w-7 h-7" />
        <span className="text-xs">تعذر تحميل الصورة</span>
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-44 w-full object-contain bg-slate-950/70"
    />
  );
}

export default function SavedReportCard({
  report,
  warId,
  canEdit,
}: {
  report: SavedWarReport;
  warId: string;
  canEdit: boolean;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleted, setIsDeleted] = useState(false);

  const [deleteState, deleteAction, isDeleting] = useActionState<
    SavedReportActionResult | null,
    FormData
  >(deleteSavedWarReport, null);

  const [updateState, updateAction, isUpdating] = useActionState<
    SavedReportActionResult | null,
    FormData
  >(updateSavedWarReport, null);

  const [previousUpdateState, setPreviousUpdateState] = useState(updateState);
  const [previousDeleteState, setPreviousDeleteState] = useState(deleteState);

  if (updateState !== previousUpdateState) {
    setPreviousUpdateState(updateState);
    if (updateState?.success) setIsEditing(false);
  }

  if (deleteState !== previousDeleteState) {
    setPreviousDeleteState(deleteState);
    if (deleteState?.success) setIsDeleted(true);
  }

  if (isDeleted) return null;

  return (
    <article className="group overflow-hidden rounded-2xl border border-white/10 bg-slate-950/40 hover:border-blue-500/30 transition-colors">
      <div className="flex items-start justify-between gap-3 border-b border-white/5 px-4 py-3">
        <div className="min-w-0 flex-1">
          {isEditing ? (
            <p className="text-xs text-slate-400 mb-1">تعديل التقرير</p>
          ) : (
            <>
              <h3 className="text-sm font-bold text-slate-100 truncate" title={report.name}>
                {report.name}
              </h3>
              <p className="text-[10px] text-slate-500 mt-0.5">
                {new Date(report.updatedAt || report.createdAt).toLocaleDateString('ar-EG')}
              </p>
            </>
          )}
        </div>

        {!isEditing && (
          <div className="flex items-center gap-1 shrink-0">
            <a
              href={`/api/war-reports/${encodeURIComponent(warId)}/${encodeURIComponent(
                report.id
              )}/download`}
              download
              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-300 hover:bg-emerald-500/10 transition-colors"
              aria-label={`تحميل صورة ${report.name}`}
              title="تحميل الصورة"
            >
              <Download className="w-4 h-4" />
            </a>
            <a
              href={report.imageUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1.5 rounded-lg text-slate-500 hover:text-blue-300 hover:bg-blue-500/10 transition-colors"
              aria-label={`فتح صورة ${report.name}`}
              title="فتح الصورة"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
            {canEdit && (
              <>
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-amber-300 hover:bg-amber-500/10 transition-colors"
                  aria-label={`تعديل تقرير ${report.name}`}
                  title="تعديل"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <form
                  action={deleteAction}
                  onSubmit={(event) => {
                    if (!window.confirm('هل أنت متأكد من حذف هذا التقرير؟')) {
                      event.preventDefault();
                    }
                  }}
                >
                  <input type="hidden" name="warId" value={warId} />
                  <input type="hidden" name="reportId" value={report.id} />
                  <button
                    type="submit"
                    disabled={isDeleting}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-300 hover:bg-rose-500/10 transition-colors disabled:opacity-50"
                    aria-label={`حذف تقرير ${report.name}`}
                    title="حذف"
                  >
                    {isDeleting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                  </button>
                </form>
              </>
            )}
          </div>
        )}
      </div>

      {isEditing ? (
        <form action={updateAction} className="p-4 space-y-3">
          <input type="hidden" name="warId" value={warId} />
          <input type="hidden" name="reportId" value={report.id} />

          <div className="space-y-1.5">
            <label className="text-xs text-slate-400">اسم الصورة</label>
            <input
              name="name"
              type="text"
              required
              maxLength={120}
              defaultValue={report.name}
              className="w-full rounded-xl bg-slate-900/80 border border-white/10 px-3 py-2.5 text-sm text-slate-200 outline-none focus:border-amber-500/50 focus:ring-2 focus:ring-amber-500/10"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-slate-400">رابط الصورة</label>
            <input
              name="imageUrl"
              type="url"
              required
              dir="ltr"
              defaultValue={report.imageUrl}
              className="w-full rounded-xl bg-slate-900/80 border border-white/10 px-3 py-2.5 text-sm text-slate-200 outline-none focus:border-amber-500/50 focus:ring-2 focus:ring-amber-500/10"
            />
          </div>

          {updateState?.error && (
            <p className="inline-flex items-center gap-1.5 text-xs text-rose-300">
              <X className="w-3.5 h-3.5" />
              {updateState.error}
            </p>
          )}
          {updateState?.success && (
            <p className="inline-flex items-center gap-1.5 text-xs text-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {updateState.success}
            </p>
          )}

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={isUpdating}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-60 disabled:cursor-not-allowed px-4 py-2 text-sm font-medium text-white transition-all"
            >
              {isUpdating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              {isUpdating ? 'جاري الحفظ...' : 'حفظ التعديل'}
            </button>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 px-4 py-2 text-sm font-medium text-slate-200 transition-all"
            >
              <X className="w-4 h-4" />
              إلغاء
            </button>
          </div>
        </form>
      ) : (
        <a
          href={report.imageUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="block"
          title={report.name}
        >
          <SavedReportImage src={report.imageUrl} alt={report.name} />
        </a>
      )}

      {deleteState?.error && (
        <p className="px-4 py-2 text-xs text-rose-300 border-t border-white/5">
          {deleteState.error}
        </p>
      )}
    </article>
  );
}
