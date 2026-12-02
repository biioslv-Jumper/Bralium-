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

// O Safari (iPhone) às vezes recusa gravar Blob/File no IndexedDB ("Error preparing Blob/File data…").
// Por isso arquivos são gravados como bytes (ArrayBuffer) + tipo, e viram Blob de novo na leitura.
type Wrapped = { __rafaBlob: 1; type: string; data: ArrayBuffer };
const isWrapped = (v: unknown): v is Wrapped => !!v && typeof v === 'object' && (v as Wrapped).__rafaBlob === 1;

// Reserva em memória: se o navegador bloquear o armazenamento (ex.: aba privada), o app continua funcionando
// nesta sessão e avisa que os dados não ficarão salvos.
const memory = new Map<string, unknown>();
let memoryOnly = false;
export function isMemoryOnly() { return memoryOnly; }
const mk = (store: string, key: string) => store + '\u0000' + key;

export async function put(store: string, key: string, value: unknown) {
  const v = value instanceof Blob ? { __rafaBlob: 1, type: value.type, data: await value.arrayBuffer() } as Wrapped : value;
  memory.set(mk(store, key), v);
  if (memoryOnly) return key;
  try {
    const d = await db();
    return await req(d.transaction(store, 'readwrite').objectStore(store).put(v, key));
  } catch (e) {
    memoryOnly = true;
    console.warn('IndexedDB indisponível; usando memória nesta sessão:', e);
    window.dispatchEvent(new CustomEvent('rafa-storage-fallback', { detail: String((e as Error)?.message || e) }));
    return key;
  }
}
export async function get<T = unknown>(store: string, key: string): Promise<T | undefined> {
  let v: unknown = memory.get(mk(store, key));
  if (v === undefined && !memoryOnly) {
    try { const d = await db(); v = await req(d.transaction(store, 'readonly').objectStore(store).get(key)); } catch { v = undefined; }
  }
  if (isWrapped(v)) return new Blob([v.data], { type: v.type }) as unknown as T;
  return v as T | undefined;
}
export async function del(store: string, key: string) {
  memory.delete(mk(store, key));
  if (memoryOnly) return;
  try { const d = await db(); await req(d.transaction(store, 'readwrite').objectStore(store).delete(key)); } catch { /* memória já atualizada */ }
}
export async function keys(store: string, prefix = ''): Promise<string[]> {
  const out = new Set<string>();
  for (const k of memory.keys()) { const [s, key] = k.split('\u0000'); if (s === store && key.startsWith(prefix)) out.add(key); }
  if (!memoryOnly) {
    try { const d = await db(); for (const k of (await req(d.transaction(store, 'readonly').objectStore(store).getAllKeys())) as string[]) if (String(k).startsWith(prefix)) out.add(String(k)); } catch { /* só memória */ }
  }
  return [...out];
}

/** Pede ao navegador para não apagar os dados do app quando faltar espaço. */
export async function persist() { try { return await navigator.storage?.persist?.(); } catch { return false; } }
export async function storageEstimate() { try { return await navigator.storage?.estimate?.(); } catch { return undefined; } }
