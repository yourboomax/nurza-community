import {
  BlobReader,
  ZipReader,
  type FileEntry,
} from "@zip.js/zip.js/lib/zip-core-native.js";

const options = {
  useWebWorkers: false,
  checkSignature: true,
  checkOverlappingEntry: true,
  filenameValidation: "balanced" as const,
};
const MAX_ENTRIES = 5000;
const corrupt =
  "ZIP rusak atau format kompresinya tidak didukung. Buat ulang sebagai ZIP biasa.";
const locked =
  "ZIP memakai kata sandi. Buka di perangkat Anda dan pilih berkas yang ingin dibagikan.";

export class ArchiveError extends Error {}

export async function directory(file: File) {
  const reader = new ZipReader(new BlobReader(file), options);
  const files: FileEntry[] = [];
  let count = 0;
  try {
    for await (const entry of reader.getEntriesGenerator()) {
      if (++count > MAX_ENTRIES)
        throw new ArchiveError(
          "Terlalu banyak berkas di ZIP. Pilih satu folder dan buat ZIP yang lebih kecil.",
        );
      if (!entry.directory) files.push(entry);
    }
    return { files, close: () => reader.close() };
  } catch (error) {
    await reader.close().catch(() => {});
    if (error instanceof ArchiveError) throw error;
    throw new ArchiveError(corrupt);
  }
}

// No writes to disk. Enforce the actual byte count even if directory metadata is wrong.
export async function unpack(
  entry: FileEntry,
  limit: number,
  signal?: AbortSignal,
) {
  const size = entry.uncompressedSize;
  if (entry.encrypted) throw new ArchiveError(locked);
  if (!Number.isSafeInteger(size) || size < 0 || size > limit)
    throw new ArchiveError("Berkas di dalam ZIP terlalu besar.");
  const data = new Uint8Array(size);
  let offset = 0;
  try {
    const writer = new WritableStream<Uint8Array>({
      write(chunk) {
        signal?.throwIfAborted();
        if (chunk.byteLength > size - offset) throw new ArchiveError(corrupt);
        data.set(chunk, offset);
        offset += chunk.byteLength;
      },
    });
    await entry.getData(writer, {
      signal,
      checkSignature: true,
      useWebWorkers: false,
    });
    if (offset !== size) throw new ArchiveError(corrupt);
    return data;
  } catch {
    signal?.throwIfAborted();
    throw new ArchiveError(corrupt);
  }
}

export async function documentXml(file: File) {
  const { files, close } = await directory(file);
  try {
    const docs = files.filter(
      (f) => f.filename === "word/document.xml" && !f.symlink,
    );
    if (docs.length !== 1) throw new ArchiveError(corrupt);
    return new TextDecoder().decode(await unpack(docs[0], 5_000_000));
  } finally {
    await close();
  }
}
