// A generated picture is never inserted as HTML. Only a raster PNG reaches the UI and cache.
const day = 24 * 60 * 60 * 1000;
const name = "nurza:illustrations:v1";
const store = "previews";
// Kunci tamu lama tetap valid. ID entri yang sama pada akun lain tidak boleh berbagi PNG.
function pictureKey(id: string, owner = "") {
  if (id.includes(":")) throw new Error("ID gambar tidak valid");
  return owner ? owner + ":" + id : id;
}
type Cached = { id: string; expires: number; file: Blob };
const png = (file: unknown): file is Blob =>
  file instanceof Blob &&
  file.type === "image/png" &&
  file.size > 40 &&
  file.size <= 12500000;
function database() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(name, 1);
    req.onupgradeneeded = () =>
      req.result
        .createObjectStore(store, { keyPath: "id" })
        .createIndex("expires", "expires");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error("Database sedang dipakai"));
  });
}
async function withStore<T>(
  mode: IDBTransactionMode,
  run: (s: IDBObjectStore, end: (value: T) => void) => void,
) {
  const db = await database();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(store, mode);
      let result: T;
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(tx.error);
      run(tx.objectStore(store), (v) => {
        result = v;
      });
    });
  } finally {
    db.close();
  }
}
export async function purgePictures(ids: string[] = [], owner = "") {
  try {
    await withStore<void>("readwrite", (s) => {
      for (const id of ids) s.delete(pictureKey(id, owner));
      const expired = s
        .index("expires")
        .openKeyCursor(IDBKeyRange.upperBound(Date.now()));
      expired.onsuccess = () => {
        const cursor = expired.result;
        if (cursor) {
          s.delete(cursor.primaryKey);
          cursor.continue();
        }
      };
    });
  } catch {
    /* Private browsing may disable persistent storage. */
  }
}
// Saat sesi berubah, singkirkan gambar akun lain tanpa membaca isi PNG-nya.
export async function purgeOtherAccounts(owner = "") {
  try {
    await withStore<void>("readwrite", (s) => {
      const all = s.openKeyCursor();
      all.onsuccess = () => {
        const cursor = all.result;
        if (!cursor) return;
        const key = String(cursor.key);
        if (key.includes(":") && !key.startsWith(owner + ":"))
          s.delete(cursor.key);
        cursor.continue();
      };
    });
  } catch {
    /* Penyimpanan lokal mungkin dinonaktifkan. */
  }
}
export async function claimPictures(ids: string[], owner: string) {
  try {
    await withStore<void>("readwrite", (s) => {
      for (const id of ids) {
        if (id.includes(":")) continue;
        const saved = s.get(id);
        saved.onsuccess = () => {
          if (!saved.result) return;
          s.put({ ...(saved.result as Cached), id: pictureKey(id, owner) });
          s.delete(id);
        };
      }
    });
  } catch {
    /* Penyimpanan lokal mungkin dinonaktifkan. */
  }
}
export async function cachePicture(id: string, file: Blob, owner = "") {
  if (!png(file)) return false;
  try {
    await withStore<void>("readwrite", (s) =>
      s.put({ id: pictureKey(id, owner), file, expires: Date.now() + day }),
    );
    return true;
  } catch {
    return false;
  }
}
export async function readPicture(id: string, owner = "") {
  try {
    return await withStore<Blob | undefined>("readonly", (s, done) => {
      const rq = s.get(pictureKey(id, owner));
      rq.onsuccess = () => {
        const r = rq.result as Cached | undefined;
        done(r && r.expires > Date.now() && png(r.file) ? r.file : undefined);
      };
    });
  } catch {
    return undefined;
  }
}
export async function asPng(kind: unknown, data: unknown, signal: AbortSignal) {
  const native = kind === "png";
  if (
    (!native && kind !== "svg") ||
    typeof data !== "string" ||
    !data ||
    data.length > (native ? 12000000 : 500000) ||
    !/^[\w+/]+={0,2}$/.test(data)
  )
    throw Error("Format gambar salah");
  const bytes = Uint8Array.from(atob(data), (v) => v.charCodeAt(0));
  const file = new Blob([bytes], {
    type: native ? "image/png" : "image/svg+xml",
  });
  const src = URL.createObjectURL(file);
  try {
    signal.throwIfAborted();
    const image = new Image();
    image.src = src;
    await image.decode();
    const width = image.naturalWidth,
      height = image.naturalHeight;
    if (!width || !height || width > 4096 || height > 4096)
      throw Error("Ukuran gambar salah");
    signal.throwIfAborted();
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("Kanvas tidak tersedia");
    ctx.drawImage(image, 0, 0);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) =>
          png(blob)
            ? resolve(blob)
            : reject(new Error("Tidak bisa membuat PNG")),
        "image/png",
      );
    });
  } finally {
    URL.revokeObjectURL(src);
  }
}
