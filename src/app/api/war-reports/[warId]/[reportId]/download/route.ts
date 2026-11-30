import { adminDb } from '@/lib/firebase';
import { hasPermission } from '@/lib/permissions';
import { parseSafeImageUrl } from '@/lib/safe-image-url';
import { fetchRemoteImage, fileNameForReport } from '@/lib/war-report-download';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type SavedReportDoc = {
  name?: string;
  imageUrl?: string;
};

function textResponse(message: string, status: number) {
  return new Response(message, {
    status,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ warId: string; reportId: string }> }
) {
  const { warId, reportId } = await params;

  if (!(await hasPermission('wars'))) {
    return textResponse('غير مصرح', 401);
  }

  try {
    const doc = await adminDb
      .collection('wars')
      .doc(warId)
      .collection('savedReports')
      .doc(reportId)
      .get();

    if (!doc.exists) {
      return textResponse('التقرير غير موجود', 404);
    }

    const data = doc.data() as SavedReportDoc;
    const name = String(data.name || 'تقرير');
    const imageUrl = String(data.imageUrl || '');

    const safeUrl = parseSafeImageUrl(imageUrl);
    if (!safeUrl) {
      return textResponse('رابط الصورة غير مسموح', 400);
    }

    const image = await fetchRemoteImage(safeUrl);
    const fileName = fileNameForReport(name, image.contentType, imageUrl);

    return new Response(new Uint8Array(image.buffer), {
      status: 200,
      headers: {
        'Content-Type': image.contentType || 'application/octet-stream',
        'Content-Disposition': `attachment; filename="report-image"; filename*=UTF-8''${encodeURIComponent(
          fileName
        )}`,
        'Content-Length': String(image.buffer.length),
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    console.error('Error downloading saved war report:', error);
    return textResponse('حدث خطأ أثناء تحميل الصورة', 500);
  }
}
