// 导入的词库存在 IndexedDB（雅思 + 例句约 2 MB，localStorage 放不下）。
// 每条：{ id, name, chapters, examples, phrases, importedAt }；同 id 再导入即替换。
const DB_NAME = 'type-english-library';
const DB_STORE = 'books';

function db() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(DB_STORE, { keyPath: 'id' });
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

export const loadLibrary = () => idb('readonly', store => store.getAll());
export const saveBook = book => idb('readwrite', store => store.put({ ...book, importedAt: Date.now() }));
export const deleteBook = id => idb('readwrite', store => store.delete(id));
