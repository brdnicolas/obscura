import { readUploadResponse, uploadForm, type UploadResult } from '@obscura/immich-adapter';
import { UploadError } from './queue';

/** Files larger than this are sent without a duplicate check: hashing them would load them whole. */
const MAX_HASHED_BYTES = 512 * 1024 * 1024;

/** SHA-1 of a file, hex, as Immich stores it. */
export async function sha1(file: File): Promise<string> {
  if (file.size > MAX_HASHED_BYTES) throw new Error('Too large to hash');
  const digest = await crypto.subtle.digest('SHA-1', await file.arrayBuffer());
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** POSTs one file with XMLHttpRequest, which reports upload progress (fetch does not). */
export function sendWithProgress(
  url: string,
  file: File,
  onProgress: (fraction: number) => void,
  signal: AbortSignal,
): Promise<UploadResult> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.responseType = 'json';
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(readUploadResponse(xhr.response));
        } catch (error) {
          reject(new UploadError(String(error), false));
        }
      } else {
        const retryable = xhr.status >= 500 || xhr.status === 408 || xhr.status === 429;
        reject(new UploadError(`HTTP ${xhr.status}`, retryable));
      }
    };
    xhr.onerror = () => reject(new UploadError('Network error', true));
    xhr.onabort = () => reject(new UploadError('Cancelled', false));
    signal.addEventListener('abort', () => xhr.abort(), { once: true });
    xhr.send(uploadForm(file));
  });
}
