import { config } from "../config.ts";
import type { Attachment } from "../types.ts";
import { containsSecret } from "../../shared/privacy.ts";
import { ArchiveError, directory, unpack } from "../../shared/zip-reader.ts";
import { readAttachment, textual, attachmentError } from "./files.ts";

const MB = 1024 * 1024;
const maxSource = MB;
const maxDocuments = 50;
const maxCharacters = config.pageLimit * 2500;
const pictures: Record<string, string> = {
  png: "image/png",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  webp: "image/webp",
};
const ignored =
  /^(?:\.|__MACOSX$|__pycache__$|node_modules$|vendor$|coverage$|dist$|build$|target$|venv$|~\$)/i;
const privateFile =
  /^(?:id_(?:rsa|ed25519|ecdsa)|credentials?|service[-_]?account|client[-_]?secret|secrets?|passwords?|private[-_]?key|auth\.json|tokens?|google-services\.json|cookies?)(?:[._-]|$)/i;
const secretValue =
  /-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:^|[\s"'])(?:access[_-]?token|client[_-]?secret|db_password|app_key|secret[_-]?key|authorization)\s*["']?\s*[:=]\s*["']?[^\s"']{5,}/i;
const codeExtras =
  /^(?:Dockerfile|Makefile|README|LICENSE|Gemfile|Procfile|CMakeLists\.txt)$/i;
export type ZipItem = {
  path: string;
  bytes: number;
  kind: "text" | "document" | "image";
};
export type ZipIndex = { name: string; items: ZipItem[]; skipped: number };
export type OpenZip = Awaited<ReturnType<typeof openZip>>;

function describe(raw: string, bytes: number): ZipItem | undefined {
  const path = raw.normalize("NFC").replaceAll("\\", "/");
  if (
    !path ||
    path.length > 240 ||
    /[\p{Cc}\p{Cf}<>:]/u.test(path) ||
    !bytes ||
    !Number.isSafeInteger(bytes) ||
    bytes < 0
  )
    return;
  const parts = path.split("/");
  if (
    parts.some(
      (name) =>
        !name.trim() || ignored.test(name) || privateFile.test(name.trim()),
    ) ||
    containsSecret(path)
  )
    return;
  const last = parts.at(-1)!;
  const ext = last.split(".").at(-1)?.toLowerCase() || "";
  if (Object.hasOwn(pictures, ext) && bytes <= 5 * MB)
    return { path, bytes, kind: "image" };
  if (["pdf", "docx"].includes(ext) && bytes <= 10 * MB)
    return { path, bytes, kind: "document" };
  if (
    (textual.includes(ext) || codeExtras.test(last)) &&
    bytes <= maxSource &&
    !/\.(?:min\.(?:js|css)|lock)$/i.test(last)
  )
    return { path, bytes, kind: "text" };
}

export function selectionError(picked: ZipItem[], room: number) {
  const photos = picked.filter((f) => f.kind === "image").length;
  const docs = picked.length - photos;
  if (!picked.length) return "Pilih setidaknya satu berkas.";
  if (photos + Number(!!docs) > room)
    return "Kurangi pilihan foto. Dokumen dan kode digabung menjadi satu lampiran.";
  if (docs > maxDocuments)
    return (
      "Pilih maksimal " + maxDocuments + " berkas teks atau dokumen sekaligus."
    );
  if (picked.reduce((sum, f) => sum + f.bytes, 0) > config.byteLimit)
    return "Pilihan terlalu besar. Pilih lebih sedikit berkas.";
  return "";
}

function compact(
  parts: { path: string; value: string; partial: boolean }[],
  name: string,
  bytes: number,
  budget: number,
): Attachment {
  // Give every chosen file a place, even if a large source file comes first.
  const titles = parts.map(
    (f) => "\n\n── Berkas " + JSON.stringify(f.path) + " ──\n",
  );
  let free = budget - titles.reduce((sum, s) => sum + s.length, 0);
  if (free < parts.length * 80)
    throw new ArchiveError(
      "Ruang untuk teks sudah penuh. Lepas dokumen lain atau pilih lebih sedikit berkas.",
    );
  const sizes = new Map<string, number>();
  const sorted = parts.slice().sort((a, b) => a.value.length - b.value.length);
  sorted.forEach((p, i) => {
    const n = Math.min(p.value.length, Math.floor(free / (parts.length - i)));
    sizes.set(p.path, n);
    free -= n;
  });
  let clipped = false;
  const data = parts
    .map((p, i) => {
      const n = sizes.get(p.path)!;
      if (n === p.value.length && !p.partial) return titles[i] + p.value;
      clipped = true;
      const end = "\n[…cuplikan…]";
      return (
        titles[i] +
        p.value
          .slice(0, Math.max(0, n - end.length))
          .replace(/[\uD800-\uDBFF]$/, "") +
        end
      );
    })
    .join("");
  const text = data.match(/[\s\S]{1,2500}/g) ?? [];
  return {
    kind: "document",
    name,
    info: parts.length + " berkas" + (clipped ? " · cuplikan" : " · ZIP"),
    text,
    bytes,
    expires: Date.now() + 86400000,
  };
}

export async function openZip(file: File) {
  if (!file.size || file.size > config.byteLimit)
    throw new ArchiveError("ZIP kosong atau ukurannya melebihi 15 MB.");
  const name =
    file.name.length > 120 ? file.name.slice(0, 115) + "….zip" : file.name;
  const { files, close } = await directory(file);
  try {
    const entries = new Map<string, (typeof files)[number]>();
    const items: ZipItem[] = [];
    let encrypted = false;
    for (const entry of files) {
      if (entry.encrypted) {
        encrypted = true;
        continue;
      }
      if (
        entry.symlink ||
        entry.msdosAttributes?.hidden ||
        entry.msdosAttributes?.system ||
        ![0, 8].includes(entry.compressionMethod)
      )
        continue;
      const item = describe(entry.filename, entry.uncompressedSize);
      if (!item) continue;
      if (entries.has(item.path))
        throw new ArchiveError(
          "Nama berkas di ZIP berulang. Buat ulang ZIP dengan nama yang berbeda.",
        );
      entries.set(item.path, entry);
      items.push(item);
    }
    if (!items.length) {
      if (encrypted)
        throw new ArchiveError(
          "ZIP memakai kata sandi. Buka di perangkat Anda dan pilih berkas yang ingin dibagikan.",
        );
      throw new ArchiveError(
        "Tidak ada berkas yang bisa dibaca di ZIP ini. Pilih dokumen, teks, kode, atau foto.",
      );
    }
    items.sort((a, b) => a.path.localeCompare(b.path, "id", { numeric: true }));
    async function read(
      chosen: ReadonlySet<string>,
      prior: Attachment[],
      signal?: AbortSignal,
    ) {
      const picked = items.filter((item) => chosen.has(item.path));
      const issue = selectionError(
        picked,
        config.attachmentLimit - prior.length,
      );
      if (issue) throw new ArchiveError(issue);
      const budget =
        maxCharacters -
        prior.reduce((sum, f) => sum + (f.text?.length ?? 0) * 2500, 0);
      let bytes = 0;
      const parts: { path: string; value: string; partial: boolean }[] = [];
      const photos: Attachment[] = [];
      for (const item of picked) {
        signal?.throwIfAborted();
        const data = await unpack(entries.get(item.path)!, item.bytes, signal);
        const ext = item.path.split(".").at(-1)!.toLowerCase();
        const leaf = item.path.split("/").at(-1)!;
        const label = "“" + leaf + "”";
        if (item.kind === "image") {
          const picture = await readAttachment(
            new File([data], leaf, { type: pictures[ext] }),
          );
          photos.push(picture);
          continue;
        }
        let value = "",
          partial = false;
        if (item.kind === "text") {
          try {
            value = new TextDecoder("utf-8", { fatal: true }).decode(data);
          } catch {
            throw new ArchiveError(
              label +
                " bukan teks UTF-8. Lepas centangnya atau simpan ulang sebagai UTF-8.",
            );
          }
        } else {
          const doc = await readAttachment(new File([data], leaf));
          value = doc.text?.join(ext === "pdf" ? "\n\n" : "") ?? "";
          partial =
            doc.info.includes("bagian awal") || doc.info.includes(" dari ");
        }
        if (!value.trim() || value.includes("\0"))
          throw new ArchiveError(
            label + " tidak memuat teks yang bisa dibaca. Lepas centangnya.",
          );
        if (containsSecret(value) || secretValue.test(value))
          throw new ArchiveError(
            label +
              " tampaknya berisi data sensitif. Lepas centangnya atau bersihkan isinya.",
          );
        bytes += data.byteLength;
        parts.push({ path: item.path, value, partial });
      }
      const attachments = parts.length
        ? [compact(parts, name, bytes, budget), ...photos]
        : photos;
      const problem = attachmentError([...prior, ...attachments]);
      if (problem) throw new ArchiveError(problem);
      return attachments;
    }
    return { name, items, skipped: files.length - items.length, read, close };
  } catch (error) {
    await close();
    throw error;
  }
}
