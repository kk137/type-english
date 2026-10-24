// 自动备份到本地文件夹（Chrome 桌面版的 File System Access API）。
// 文件夹授权句柄存在 IndexedDB；学习记录变化后防抖写入：
//   敲英语-最新.json         每次覆盖
//   敲英语-YYYY-MM-DD.json   每天一份，保留最近 KEEP_DAYS 天
// 学习记录条数变少时不覆盖已有备份（防止数据被清空后把好备份也冲掉）。
import { localDay } from './learning.js';

export const LATEST_FILE = '敲英语-最新.json';
const DAILY_FILE = /^敲英语-(\d{4}-\d{2}-\d{2})\.json$/;
const KEEP_DAYS = 30;
const DB_NAME = 'type-english-backup';
const DB_STORE = 'handles';
const HANDLE_KEY = 'folder';

export const backupSupported = () => typeof window !== 'undefined' && 'showDirectoryPicker' in window && 'indexedDB' in window;

function db() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(DB_STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function idb(mode, action) {
  const database = await db();
  try {
    return await new Promise((resolve, reject) => {
      const request = action(database.transaction(DB_STORE, mode).objectStore(DB_STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally { database.close(); }
}

export const loadFolder = () => idb('readonly', store => store.get(HANDLE_KEY)).catch(() => null);
const saveFolder = handle => idb('readwrite', store => store.put(handle, HANDLE_KEY));
export const forgetFolder = () => idb('readwrite', store => store.delete(HANDLE_KEY)).catch(() => {});

/** 让用户选文件夹（必须在点击事件里调用）。用户取消时返回 null。 */
export async function pickFolder() {
  try {
    const handle = await window.showDirectoryPicker({ id: 'type-english-backup', mode: 'readwrite', startIn: 'documents' });
    await saveFolder(handle);
    return handle;
  } catch (error) {
    if (error?.name === 'AbortError') return null;
    throw error;
  }
}

/** 'granted' | 'prompt' | 'denied'；request=true 时会弹授权（必须在点击事件里）。 */
export async function folderPermission(handle, request = false) {
  const options = { mode: 'readwrite' };
  try {
    const state = await handle.queryPermission(options);
    if (state === 'granted' || !request) return state;
    return await handle.requestPermission(options);
  } catch { return 'denied'; }
}

async function readCount(handle, name) {
  try {
    const file = await (await handle.getFileHandle(name)).getFile();
    return Object.keys(JSON.parse(await file.text())?.data?.learning || {}).length;
  } catch { return -1; }   // 文件不存在或损坏
}

async function writeFile(handle, name, text) {
  const writable = await (await handle.getFileHandle(name, { create: true })).createWritable();
  await writable.write(text);
  await writable.close();
}

/**
 * 写一次备份。返回 { ok: true } 或 { ok: false, shrunk: true, had, now }（记录变少，未覆盖）。
 * allowShrink：用户刚导入备份等主动操作，允许记录变少。
 */
export async function writeBackup(handle, payload, { allowShrink = false, now = Date.now() } = {}) {
  const count = Object.keys(payload?.data?.learning || {}).length;
  const daily = `敲英语-${localDay(now)}.json`;
  if (!allowShrink) {
    const had = Math.max(await readCount(handle, LATEST_FILE), await readCount(handle, daily));
    if (count < had) return { ok: false, shrunk: true, had, now: count };
  }
  const text = JSON.stringify(payload, null, 1);
  await writeFile(handle, daily, text);
  await writeFile(handle, LATEST_FILE, text);
  await pruneDaily(handle, now);
  return { ok: true };
}

async function pruneDaily(handle, now) {
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - KEEP_DAYS);
  const oldest = localDay(cutoff);
  for await (const [name, entry] of handle.entries()) {
    const day = entry.kind === 'file' && name.match(DAILY_FILE)?.[1];
    if (day && day < oldest) await handle.removeEntry(name).catch(() => {});
  }
}

/** 读文件夹里的最新备份文本（用于「从备份恢复」）。 */
export async function readLatest(handle) {
  const file = await (await handle.getFileHandle(LATEST_FILE)).getFile();
  return file.text();
}
