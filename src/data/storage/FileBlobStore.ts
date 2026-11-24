import { ProcessFileRecord } from '../../types/exportProcess';

const DB_NAME = 'EXPORT_FLOW_FILES_DB';
const STORE_NAME = 'file_blobs';
const DB_VERSION = 1;

// In-memory fallback when IndexedDB is blocked or unavailable
const memoryBlobMap = new Map<string, string>();

function openFilesDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveFileBlob(blobId: string, dataUrl: string): Promise<void> {
  memoryBlobMap.set(blobId, dataUrl);
  const db = await openFilesDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(dataUrl, blobId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getFileBlob(blobId: string): Promise<string | null> {
  if (memoryBlobMap.has(blobId)) {
    return memoryBlobMap.get(blobId) || null;
  }
  const db = await openFilesDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(blobId);
      req.onsuccess = () => {
        const res = typeof req.result === 'string' ? req.result : null;
        if (res) memoryBlobMap.set(blobId, res);
        resolve(res);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function deleteFileBlob(blobId: string): Promise<void> {
  memoryBlobMap.delete(blobId);
  const db = await openFilesDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(blobId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function formatBytesLabel(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Não foi possível ler o arquivo selecionado.'));
      }
    };
    reader.onerror = () => reject(new Error('Falha ao ler arquivo local.'));
    reader.readAsDataURL(file);
  });
}

export async function resolveFileDataUrl(record: ProcessFileRecord): Promise<string | null> {
  if (record.dataUrl) return record.dataUrl;
  if (record.blobId) {
    return getFileBlob(record.blobId);
  }
  return null;
}

export async function downloadProcessFile(record: ProcessFileRecord): Promise<boolean> {
  const dataUrl = await resolveFileDataUrl(record);
  if (!dataUrl) {
    return false;
  }
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = record.name;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return true;
}
