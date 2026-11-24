import { getStorage, ref, uploadBytes, getBlob } from 'firebase/storage';
import { app, auth } from '../firebaseConfig.js';

const STORAGE_LIMIT = 25_000_000;
export const REVIEW_LIMIT = 2_000_000;

export async function storeDmsFile(collection, recordId, file, access = {}) {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in again before uploading the file.');
  if (!file.size || file.size > STORAGE_LIMIT) throw new Error('Choose a file between 1 byte and 25 MB.');
  const storagePath = `dms-files/${collection}/${recordId}/${user.uid}/${crypto.randomUUID()}`;
  const mimeType = file.type || 'application/octet-stream';
  try {
    const customMetadata = collection === 'requests'
      ? { departmentId: access.departmentId || '', requestorUid: access.requestorUid || '' }
      : { scope: access.sharingTarget || 'LEGAL_ONLY', departments: (access.targetDept || []).join(',') };
    await uploadBytes(ref(getStorage(app), storagePath), file, { contentType: mimeType, customMetadata });
  } catch (error) {
    if (error.code === 'storage/unauthorized') throw new Error('Your account cannot upload to DMS file storage. Contact your DMS administrator.');
    throw new Error('The file could not be saved. Please try again.');
  }
  return { storagePath, mimeType, byteLength: file.size };
}

export async function getDmsFile(file, limit = STORAGE_LIMIT) {
  if (file?.byteLength > limit) {
    throw new Error(`This file exceeds the ${limit / 1_000_000} MB limit for this action.`);
  }
  if (file?.storagePath) {
    try {
      return await getBlob(ref(getStorage(app), file.storagePath), limit);
    } catch (error) {
      if (error.code === 'storage/unauthorized') throw new Error('You do not have access to this stored file.');
      if (error.code === 'storage/object-not-found') throw new Error('The stored file could not be found. Attach a copy to continue.');
      throw new Error('The stored file could not be read. Try again or attach a copy.');
    }
  }
  if (typeof file?.dataUrl === 'string' && /^data:[^,]*;base64,[\w+/]+={0,2}$/.test(file.dataUrl)) {
    const blob = await (await fetch(file.dataUrl)).blob();
    if (blob.size <= limit) return blob;
  }
  throw new Error('This record has no readable file. Attach a copy to continue.');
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
