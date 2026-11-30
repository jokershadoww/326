import { parseSafeImageUrl } from '@/lib/safe-image-url';

export type FetchedImage = {
  buffer: Buffer;
  contentType: string | null;
};

export async function validateRemoteImage(url: URL): Promise<void> {
  const response = await fetch(url.toString(), {
    cache: 'no-store',
    redirect: 'follow',
    signal: AbortSignal.timeout(10000),
    headers: {
      Accept: 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
    },
  });

  if (!response.ok) {
    throw new Error(`تعذر الوصول إلى الصورة (HTTP ${response.status})`);
  }

  const contentType = (response.headers.get('content-type') || '')
    .split(';')[0]
    .trim()
    .toLowerCase();

  if (
    contentType &&
    !contentType.startsWith('image/') &&
    contentType !== 'application/octet-stream'
  ) {
    throw new Error('الرابط لا يشير إلى صورة');
  }

  const contentLength = Number(response.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength === 0) {
    throw new Error('الصورة فارغة');
  }

  const finalUrl = parseSafeImageUrl(response.url || url.toString());
  if (!finalUrl) {
    throw new Error('تم تحويل الرابط إلى عنوان غير مسموح');
  }

  await response.body?.cancel();
}

export async function fetchRemoteImage(url: URL): Promise<FetchedImage> {
  const response = await fetch(url.toString(), {
    cache: 'no-store',
    signal: AbortSignal.timeout(20000),
    headers: {
      Accept: 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
    },
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const contentType = response.headers.get('content-type');
  if (
    contentType &&
    !contentType.startsWith('image/') &&
    !contentType.startsWith('application/octet-stream')
  ) {
    throw new Error('الرابط لا يشير إلى صورة');
  }

  const finalUrl = parseSafeImageUrl(response.url || url.toString());
  if (!finalUrl) {
    throw new Error('تم تحويل الرابط إلى عنوان غير مسموح');
  }

  const arrayBuffer = await response.arrayBuffer();
  if (arrayBuffer.byteLength === 0) {
    throw new Error('الصورة فارغة');
  }

  return {
    buffer: Buffer.from(arrayBuffer),
    contentType,
  };
}

export function sanitizeFileName(value: string, fallback: string) {
  const withoutInvalidChars = value
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+$/, '');

  return (withoutInvalidChars || fallback).slice(0, 120);
}

export function uniqueFileName(name: string, usedNames: Set<string>) {
  const lowerName = name.toLowerCase();
  if (!usedNames.has(lowerName)) {
    usedNames.add(lowerName);
    return name;
  }

  const dotIndex = name.lastIndexOf('.');
  const stem = dotIndex > 0 ? name.slice(0, dotIndex) : name;
  const extension = dotIndex > 0 ? name.slice(dotIndex) : '';

  let counter = 2;
  let candidate = `${stem} (${counter})${extension}`;
  while (usedNames.has(candidate.toLowerCase())) {
    counter += 1;
    candidate = `${stem} (${counter})${extension}`;
  }

  usedNames.add(candidate.toLowerCase());
  return candidate;
}

const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.svg', '.avif'];

export function extensionFor(contentType: string | null, imageUrl: string) {
  const normalizedType = (contentType || '').split(';')[0].trim().toLowerCase();
  const typeMap: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/bmp': 'bmp',
    'image/svg+xml': 'svg',
    'image/avif': 'avif',
  };

  if (typeMap[normalizedType]) return typeMap[normalizedType];

  try {
    const pathname = new URL(imageUrl).pathname.toLowerCase();
    const match = pathname.match(/\.(jpe?g|png|webp|gif|bmp|svg|avif)$/);
    if (match) return match[1] === 'jpeg' ? 'jpg' : match[1];
  } catch {}

  return 'jpg';
}

export function fileNameForReport(name: string, contentType: string | null, imageUrl: string) {
  const safeName = sanitizeFileName(name, 'report');
  const lowerName = safeName.toLowerCase();
  if (IMAGE_EXTENSIONS.some((extension) => lowerName.endsWith(extension))) {
    return safeName;
  }
  return `${safeName}.${extensionFor(contentType, imageUrl)}`;
}
