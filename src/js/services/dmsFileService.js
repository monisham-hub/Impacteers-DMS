import { dmsApi } from '../dmsApi.js';

const STORAGE_LIMIT = 25_000_000;
export const REVIEW_LIMIT = 2_000_000;

export async function storeDmsFile(collection, recordId, file) {
  if (!file.size || file.size > STORAGE_LIMIT) throw new Error('Choose a file between 1 byte and 25 MB.');
  const query = new URLSearchParams({ collection, recordId });
  const response = await dmsApi('files?' + query, {
    method: 'POST',
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
    body: file,
    signal: AbortSignal.timeout(30_000)
  });
  return response.json();
}

export async function getDmsFile(file, limit = STORAGE_LIMIT) {
  if (file?.byteLength > limit) throw new Error(`This file exceeds the ${limit / 1_000_000} MB limit for this action.`);
  if (/^[a-f0-9-]{36}$/.test(file?.storagePath || '')) {
    const response = await dmsApi('files/' + encodeURIComponent(file.storagePath) + '?limit=' + limit, {
      signal: AbortSignal.timeout(30_000)
    });
    return response.blob();
  }
  if (typeof file?.dataUrl === 'string' && /^data:[^,]*;base64,[\w+/]+={0,2}$/.test(file.dataUrl)) {
    const blob = await (await fetch(file.dataUrl)).blob();
    if (blob.size <= limit) return blob;
  }
  throw new Error('This record has no readable file. Attach an original copy.');
}

export function saveDmsFile(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name || 'document';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
