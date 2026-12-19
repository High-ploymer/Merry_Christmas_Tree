import { WishItem } from '../types';

const DB_NAME = 'merry_christmas_tree_db';
const STORE_NAME = 'wishes_store';
const KV_KEY = 'all_wishes_v2';
const LEGACY_LS_KEY = 'merry_christmas_tree_wishes_v1';

/**
 * Compresses an uploaded image file on the client using Canvas so it loads fast in WebGL
 * and fits comfortably in IndexedDB / cloud upload (~120-200KB crisp HD JPEG).
 */
export function compressImageFile(file: File, maxDimension = 1080, quality = 0.84): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('请选择图片文件'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('图片格式不支持'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }

        // Fill subtle dark background in case of transparent PNG
        ctx.fillStyle = '#141414';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(compressedDataUrl);
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

function openWishDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadLocalWishes(defaultWishes: WishItem[]): Promise<WishItem[]> {
  try {
    const db = await openWishDB();
    const stored = await new Promise<WishItem[] | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(KV_KEY);
      getReq.onsuccess = () => resolve(getReq.result);
      getReq.onerror = () => reject(getReq.error);
    });
    db.close();

    if (Array.isArray(stored) && stored.length > 0) {
      return stored;
    }
  } catch {
    // Fallback to localStorage if IndexedDB fails
  }

  try {
    const legacy = localStorage.getItem(LEGACY_LS_KEY);
    if (legacy) {
      const parsed = JSON.parse(legacy);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {}

  return defaultWishes;
}

export async function saveLocalWishes(wishes: WishItem[]): Promise<void> {
  try {
    const db = await openWishDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(wishes, KV_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Fallback to localStorage for text-only or small payloads
    try {
      localStorage.setItem(LEGACY_LS_KEY, JSON.stringify(wishes));
    } catch {}
  }
}

/**
 * Optional Cloud Sync: If deployed on Vercel with Cloudflare KV & R2 configured,
 * fetches shared wishes from /api/wishes; silently falls back to local wishes otherwise.
 */
export async function fetchRemoteWishes(): Promise<WishItem[] | null> {
  try {
    const res = await fetch('/api/wishes', { method: 'GET' });
    if (!res.ok || !res.headers.get('content-type')?.includes('application/json')) return null;
    const data = await res.json();
    if (data?.success && Array.isArray(data.wishes)) {
      return data.wishes;
    }
  } catch {}
  return null;
}

export async function pushRemoteWish(wish: WishItem): Promise<WishItem | null> {
  try {
    const res = await fetch('/api/wishes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ wish }),
    });
    if (!res.ok || !res.headers.get('content-type')?.includes('application/json')) return null;
    const data = await res.json();
    if (data?.success && data.wish) {
      return data.wish;
    }
  } catch {}
  return null;
}

export async function deleteRemoteWish(id: string): Promise<boolean> {
  try {
    const response = await fetch(`/api/wishes?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    return response.ok;
  } catch {
    return false;
  }
}
