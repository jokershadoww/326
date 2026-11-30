import { adminDb } from '@/lib/firebase';
import { hasPermission } from '@/lib/permissions';
import { parseSafeImageUrl } from '@/lib/safe-image-url';
import {
  fetchRemoteImage,
  fileNameForReport,
  sanitizeFileName,
  uniqueFileName,
} from '@/lib/war-report-download';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type SavedReportDoc = {
  name?: string;
  imageUrl?: string;
  createdAt?: number;
};

type ZipEntry = {
  name: string;
  data: Buffer;
};

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index += 1) {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    table[index] = value >>> 0;
  }
  return table;
})();

function crc32(data: Buffer) {
  let crc = 0xffffffff;
  for (let index = 0; index < data.length; index += 1) {
    crc = CRC_TABLE[(crc ^ data[index]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZip(entries: ZipEntry[]) {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    (Math.floor(now.getSeconds() / 2) & 0x1f);
  const dosDate =
    (((now.getFullYear() - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8');
    const data = entry.data;
    const crc = crc32(data);

    const localHeader = Buffer.alloc(30 + name.length);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(0, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(data.length, 18);
    localHeader.writeUInt32LE(data.length, 22);
    localHeader.writeUInt16LE(name.length, 26);
    localHeader.writeUInt16LE(0, 28);
    name.copy(localHeader, 30);

    localParts.push(localHeader, data);

    const centralHeader = Buffer.alloc(46 + name.length);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(data.length, 20);
    centralHeader.writeUInt32LE(data.length, 24);
    centralHeader.writeUInt16LE(name.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);
    name.copy(centralHeader, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + data.length;
  }

  const centralDirectoryOffset = offset;
  const centralDirectorySize = centralParts.reduce((sum, part) => sum + part.length, 0);

  const endOfCentralDirectory = Buffer.alloc(22);
  endOfCentralDirectory.writeUInt32LE(0x06054b50, 0);
  endOfCentralDirectory.writeUInt16LE(0, 4);
  endOfCentralDirectory.writeUInt16LE(0, 6);
  endOfCentralDirectory.writeUInt16LE(entries.length, 8);
  endOfCentralDirectory.writeUInt16LE(entries.length, 10);
  endOfCentralDirectory.writeUInt32LE(centralDirectorySize, 12);
  endOfCentralDirectory.writeUInt32LE(centralDirectoryOffset, 16);
  endOfCentralDirectory.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, ...centralParts, endOfCentralDirectory]);
}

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
  { params }: { params: Promise<{ warId: string }> }
) {
  const { warId } = await params;

  if (!(await hasPermission('wars'))) {
    return textResponse('غير مصرح', 401);
  }

  try {
    const warDoc = await adminDb.collection('wars').doc(warId).get();
    if (!warDoc.exists) {
      return textResponse('الحرب غير موجودة', 404);
    }

    const warName = sanitizeFileName(String(warDoc.data()?.name || 'war'), 'war');
    const snapshot = await adminDb
      .collection('wars')
      .doc(warId)
      .collection('savedReports')
      .get();

    if (snapshot.empty) {
      return textResponse('لا توجد تقارير محفوظة لهذه الحرب', 404);
    }

    const reports = snapshot.docs
      .map((doc: FirebaseFirestore.QueryDocumentSnapshot<FirebaseFirestore.DocumentData>) => {
        const data = doc.data() as SavedReportDoc;
        return {
          id: doc.id,
          name: String(data.name || 'تقرير'),
          imageUrl: String(data.imageUrl || ''),
          createdAt: Number(data.createdAt) || 0,
        };
      })
      .filter((report: { id: string; name: string; imageUrl: string; createdAt: number }) =>
        Boolean(report.imageUrl)
      )
      .sort(
        (
          a: { id: string; name: string; imageUrl: string; createdAt: number },
          b: { id: string; name: string; imageUrl: string; createdAt: number }
        ) => b.createdAt - a.createdAt
      );

    if (reports.length === 0) {
      return textResponse('لا توجد صور صالحة للتحميل', 404);
    }

    const entries: ZipEntry[] = [];
    const usedNames = new Set<string>();
    const failedReports: string[] = [];

    for (const report of reports) {
      const safeUrl = parseSafeImageUrl(report.imageUrl);
      if (!safeUrl) {
        failedReports.push(`${report.name}: رابط غير مسموح`);
        continue;
      }

      try {
        const image = await fetchRemoteImage(safeUrl);
        const fileName = uniqueFileName(
          fileNameForReport(report.name, image.contentType, report.imageUrl),
          usedNames
        );
        entries.push({
          name: fileName,
          data: image.buffer,
        });
      } catch (error) {
        const reason = error instanceof Error ? error.message : 'تعذر تحميل الصورة';
        failedReports.push(`${report.name}: ${reason}`);
      }
    }

    if (entries.length === 0) {
      return textResponse(
        `تعذر تحميل الصور:\n${failedReports.join('\n')}`,
        502
      );
    }

    if (failedReports.length > 0) {
      entries.push({
        name: uniqueFileName('_failed.txt', usedNames),
        data: Buffer.from(
          `تعذر تحميل التقارير التالية:\n\n${failedReports.join('\n')}`,
          'utf8'
        ),
      });
    }

    const zipBuffer = buildZip(entries);
    const zipName = `تقارير ${warName}.zip`;

    return new Response(new Uint8Array(zipBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="war-reports.zip"; filename*=UTF-8''${encodeURIComponent(
          zipName
        )}`,
        'Content-Length': String(zipBuffer.length),
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    console.error('Error downloading saved war reports:', error);
    return textResponse('حدث خطأ أثناء تحميل التقارير', 500);
  }
}
