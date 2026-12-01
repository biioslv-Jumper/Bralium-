// Armazenamento no próprio navegador (IndexedDB): arquivos (Blobs), projetos e chave/valor.
const DB = 'rafa-studio';
const VERSION = 1;
let dbp: Promise<IDBDatabase> | null = null;

function db(): Promise<IDBDatabase> {
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      const r = indexedDB.open(DB, VERSION);
      r.onupgradeneeded = () => {
        const d = r.result;
        for (const s of ['files', 'projects', 'kv']) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s);
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  }
  return dbp;
}

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
}

export async function put(store: string, key: string, value: unknown) {
  const d = await db();
  return req(d.transaction(store, 'readwrite').objectStore(store).put(value, key));
}
export async function get<T = unknown>(store: string, key: string): Promise<T | undefined> {
  const d = await db();
  return req(d.transaction(store, 'readonly').objectStore(store).get(key)) as Promise<T | undefined>;
}
export async function del(store: string, key: string) {
  const d = await db();
  return req(d.transaction(store, 'readwrite').objectStore(store).delete(key));
}
export async function keys(store: string, prefix = ''): Promise<string[]> {
  const d = await db();
  const all = (await req(d.transaction(store, 'readonly').objectStore(store).getAllKeys())) as string[];
  return all.filter((k) => String(k).startsWith(prefix)).map(String);
}

/** Pede ao navegador para não apagar os dados do app quando faltar espaço. */
export async function persist() { try { return await navigator.storage?.persist?.(); } catch { return false; } }
export async function storageEstimate() { try { return await navigator.storage?.estimate?.(); } catch { return undefined; } }
