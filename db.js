// ========== CampusHub Database Layer (IndexedDB + Cloud Sync via Firebase RTDB REST) ==========
(function(global) {
  'use strict';

  const DB_NAME = 'CampusHubDB';
  const DB_VERSION = 4;
  const CLOUD_URL_KEY = 'campushub_cloud_url';
  const DEFAULT_CLOUD_URL = 'https://colledge-hub-default-rtdb.asia-southeast1.firebasedatabase.app';
  const KEY_FIELD = {
    users: 'username',
    userData: 'username',
    friendRequests: 'id',
    friendships: 'id',
    eatoutGroups: 'id',
    branchTimetables: 'branch',
    classResources: 'id',
    classFolders: 'id',
  };
  let dbInstance = null;

  function getCloudUrl() {
    const raw = localStorage.getItem(CLOUD_URL_KEY);
    if (raw === null) return DEFAULT_CLOUD_URL;
    const clean = raw.trim();
    return clean ? clean.replace(/\/+$/, '') : '';
  }

  function setCloudUrl(url) {
    const clean = (url || '').trim().replace(/\/+$/, '');
    localStorage.setItem(CLOUD_URL_KEY, clean);
  }

  function safeKey(key) {
    return encodeURIComponent(String(key).replace(/[.#$\[\]\/]/g, '_'));
  }

  async function cloudFetch(path, options = {}) {
    const base = getCloudUrl();
    if (!base) return null;
    const res = await fetch(`${base}/${path}.json`, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
    if (!res.ok) throw new Error(`Cloud HTTP ${res.status}`);
    return res.json();
  }

  function openDB() {
    if (dbInstance) return Promise.resolve(dbInstance);
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = e => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('users')) {
          db.createObjectStore('users', { keyPath: 'username' });
        }
        if (!db.objectStoreNames.contains('userData')) {
          db.createObjectStore('userData', { keyPath: 'username' });
        }
        if (!db.objectStoreNames.contains('friendRequests')) {
          db.createObjectStore('friendRequests', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('friendships')) {
          db.createObjectStore('friendships', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('eatoutGroups')) {
          db.createObjectStore('eatoutGroups', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('branchTimetables')) {
          db.createObjectStore('branchTimetables', { keyPath: 'branch' });
        }
        if (!db.objectStoreNames.contains('classResources')) {
          db.createObjectStore('classResources', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('classFolders')) {
          db.createObjectStore('classFolders', { keyPath: 'id' });
        }
      };
      req.onsuccess = e => {
        dbInstance = e.target.result;
        resolve(dbInstance);
      };
      req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
    });
  }

  async function txStore(storeName, mode, fn) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      const req = fn(store);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function getAll(storeName) {
    if (getCloudUrl()) {
      try {
        const data = await cloudFetch(storeName);
        const list = data ? Object.values(data).filter(Boolean) : [];
        for (const item of list) {
          await txStore(storeName, 'readwrite', s => s.put(item)).catch(() => {});
        }
        return list;
      } catch (err) {
        console.warn('Cloud getAll fallback to local:', err.message);
      }
    }
    return txStore(storeName, 'readonly', s => s.getAll());
  }

  async function getOne(storeName, key) {
    if (getCloudUrl()) {
      try {
        const item = await cloudFetch(`${storeName}/${safeKey(key)}`);
        if (item) {
          await txStore(storeName, 'readwrite', s => s.put(item)).catch(() => {});
          return item;
        }
        return null;
      } catch (err) {
        console.warn('Cloud getOne fallback to local:', err.message);
      }
    }
    return txStore(storeName, 'readonly', s => s.get(key));
  }

  async function putOne(storeName, value) {
    await txStore(storeName, 'readwrite', s => s.put(value));
    if (getCloudUrl()) {
      const keyField = KEY_FIELD[storeName] || 'id';
      const key = value[keyField];
      if (key !== undefined) {
        cloudFetch(`${storeName}/${safeKey(key)}`, {
          method: 'PUT',
          body: JSON.stringify(value),
        }).catch(err => console.warn('Cloud putOne error:', err.message));
      }
    }
  }

  async function deleteOne(storeName, key) {
    await txStore(storeName, 'readwrite', s => s.delete(key));
    if (getCloudUrl()) {
      cloudFetch(`${storeName}/${safeKey(key)}`, {
        method: 'DELETE',
      }).catch(err => console.warn('Cloud deleteOne error:', err.message));
    }
  }

  async function testCloudConnection(url) {
    const clean = (url || '').trim().replace(/\/+$/, '');
    if (!clean || !/^https?:\/\/.+/.test(clean)) {
      throw new Error('Enter a valid https:// database URL');
    }
    const res = await fetch(`${clean}/_ping.json`);
    if (!res.ok) throw new Error(`Connection failed (HTTP ${res.status})`);
    return clean;
  }

  async function syncAllLocalToCloud() {
    if (!getCloudUrl()) return;
    const stores = ['users', 'userData', 'friendRequests', 'friendships', 'eatoutGroups'];
    for (const storeName of stores) {
      const localItems = await txStore(storeName, 'readonly', s => s.getAll());
      const keyField = KEY_FIELD[storeName] || 'id';
      for (const item of localItems) {
        const key = item[keyField];
        if (key !== undefined) {
          await cloudFetch(`${storeName}/${safeKey(key)}`, {
            method: 'PUT',
            body: JSON.stringify(item),
          });
        }
      }
    }
  }

  async function hashPassword(password) {
    const str = String(password || '');
    if (global.crypto && global.crypto.subtle && global.TextEncoder) {
      const buf = await global.crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return 'h_' + (h >>> 0).toString(16);
  }

  function resizeImageToDataUrl(file, maxSize = 180) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        const canvas = document.createElement('canvas');
        canvas.width = maxSize;
        canvas.height = maxSize;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, sx, sy, side, side, 0, 0, maxSize, maxSize);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Invalid image')); };
      img.src = url;
    });
  }

  global.CampusDB = {
    openDB,
    getAll,
    getOne,
    putOne,
    deleteOne,
    getCloudUrl,
    setCloudUrl,
    testCloudConnection,
    syncAllLocalToCloud,
    hashPassword,
    resizeImageToDataUrl,
  };
})(window);
