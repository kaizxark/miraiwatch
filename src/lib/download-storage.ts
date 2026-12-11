export interface StoredDownload {
  id: string;
  animeTitle: string;
  episodeNumber: string;
  fileName: string;
  mimeType: string;
  size: number;
  createdAt: number;
  blob: Blob;
}

export type StoredDownloadMetadata = Omit<StoredDownload, "blob">;

const DATABASE_NAME = "miraiwatch-downloads";
const DATABASE_VERSION = 1;
const STORE_NAME = "episodes";
const UPDATED_EVENT = "miraiwatch:downloads-updated";

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("This browser does not support local download storage."));
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not open local download storage."));
    request.onblocked = () => reject(new Error("Local download storage is busy in another tab."));
  });
}

function notifyUpdated() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(UPDATED_EVENT));
  }
}

export function downloadStorageUpdatedEvent(): string {
  return UPDATED_EVENT;
}

export async function storeDownload(
  metadata: StoredDownloadMetadata,
  blob: Blob
): Promise<void> {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).put({ ...metadata, blob } satisfies StoredDownload);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error || new Error("Could not save this file in the Downloads library."));
      transaction.onabort = () => reject(transaction.error || new Error("Saving to the Downloads library was interrupted."));
    });
    notifyUpdated();
  } finally {
    database.close();
  }
}

export async function listStoredDownloads(): Promise<StoredDownloadMetadata[]> {
  const database = await openDatabase();
  try {
    const records = await new Promise<StoredDownload[]>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).getAll();
      request.onsuccess = () => resolve(request.result as StoredDownload[]);
      request.onerror = () => reject(request.error || new Error("Could not read the Downloads library."));
    });
    return records
      .map((record) => ({
        id: record.id,
        animeTitle: record.animeTitle,
        episodeNumber: record.episodeNumber,
        fileName: record.fileName,
        mimeType: record.mimeType,
        size: record.size,
        createdAt: record.createdAt,
      }))
      .sort((a, b) => b.createdAt - a.createdAt);
  } finally {
    database.close();
  }
}

export async function getStoredDownload(id: string): Promise<StoredDownload | null> {
  const database = await openDatabase();
  try {
    return await new Promise<StoredDownload | null>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).get(id);
      request.onsuccess = () => resolve((request.result as StoredDownload | undefined) || null);
      request.onerror = () => reject(request.error || new Error("Could not open the stored download."));
    });
  } finally {
    database.close();
  }
}

export async function removeStoredDownload(id: string): Promise<void> {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).delete(id);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error || new Error("Could not remove this download."));
      transaction.onabort = () => reject(transaction.error || new Error("Removing this download was interrupted."));
    });
    notifyUpdated();
  } finally {
    database.close();
  }
}
