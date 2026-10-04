/**
 * Elegant, lightweight IndexedDB wrapper for storing certificate projects.
 * This bypasses the 5MB localStorage limit, letting users store large template images
 * and unlimited batch generations.
 */

export interface SignatureSlot {
  id: string;
  label: string;
  x: number; // 0 to 100
  y: number; // 0 to 100
  width: number; // in pixels or relative
  image: string | null; // transparent base64 signature image
}

export interface CertificateProject {
  id: string;
  name: string; // Batch name
  createdAt: number;
  templateImage: string; // Original base64 template
  templateMimeType: string;
  names: string[]; // List of participant names
  typography: {
    fontFamily: string;
    fontSize: number; // percentage of image height, e.g. 5.0
    color: string;
    fontWeight: 'normal' | 'bold';
    isItalic: boolean;
    x: number; // 0 to 100
    y: number; // 0 to 100
  };
  signatures: SignatureSlot[];
}

const DB_NAME = 'CG_CertificateGeneratorDB';
const DB_VERSION = 1;
const STORE_NAME = 'projects';

let dbInstance: IDBDatabase | null = null;

export function openDatabase(): Promise<IDBDatabase> {
  if (dbInstance) {
    return Promise.resolve(dbInstance);
  }
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    
    request.onsuccess = () => {
      dbInstance = request.result;
      resolve(dbInstance);
    };
    
    request.onerror = () => {
      reject(request.error);
    };
  });
}

export async function saveProject(project: CertificateProject): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.put(project);
    
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

export async function getAllProjects(): Promise<CertificateProject[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.getAll();
    
    request.onsuccess = () => {
      const projects = request.result as CertificateProject[];
      // Sort newest first
      projects.sort((a, b) => b.createdAt - a.createdAt);
      resolve(projects);
    };
    request.onerror = () => reject(request.error);
  });
}

export async function getProject(id: string): Promise<CertificateProject | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(id);
    
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
}

export async function deleteProject(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.delete(id);
    
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}
