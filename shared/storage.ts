export const textual =
  "txt md csv json jsonl mjs cjs js jsx ts tsx vue svelte astro mdx toml ini conf properties py ipynb php java kt c h cpp cs go rs rb swift kotlin lua pl ps1 bash zsh gradle scala tex hpp cc sql dart r sh html css scss xml yml yaml".split(
    " ",
  );

// The account quota is decimal MB. Existing per-message limits use 1024² bytes.
export const accountBytes = 200_000_000;
export const documentBytes = 10 * 1024 * 1024;
export const photoBytes = 5 * 1024 * 1024;
export const filePageSize = 50;
const types: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};
export const storageAccept = [...Object.keys(types), ...textual]
  .map((ext) => "." + ext)
  .join(",");
export type StoredFile = {
  id: string;
  name: string;
  bytes: number;
  createdAt: string;
};
export type Library = {
  used: number;
  limit: number;
  remaining: number;
  count: number;
  page: number;
  files: StoredFile[];
};
export type Stored = { file: StoredFile; duplicate: boolean };

export function storageType(name: string) {
  const dot = name.lastIndexOf(".");
  if (dot < 1) return "";
  const ext = name.slice(dot + 1).toLowerCase();
  if (Object.hasOwn(types, ext)) return types[ext];
  return textual.includes(ext) ? "text/plain" : "";
}
export function storageProblem(name: string, bytes: number) {
  if (
    !name ||
    name.length > 120 ||
    name !== name.trim() ||
    name.startsWith(".") ||
    /[\p{Cc}\p{Cf}\\/<>:"|?*]/u.test(name) ||
    /^(?:id_(?:rsa|ed25519|ecdsa)|credentials?|service[-_]?account|client[-_]?secret|secrets?|passwords?|private[-_]?key|auth\.json|tokens?|google-services\.json|cookies?|con|prn|aux|nul|com\d|lpt\d)(?:[._-]|$)/i.test(
      name,
    )
  )
    return "Pilih berkas dengan nama aman, maksimal 120 karakter.";
  const type = storageType(name);
  if (!type)
    return "Pilih foto, PDF, DOCX, teks atau kode. Buka ZIP di perangkat dulu.";
  if (!Number.isSafeInteger(bytes) || bytes < 1)
    return "Berkas kosong tidak dapat disimpan.";
  if (type.startsWith("image/") && bytes > photoBytes)
    return "Ukuran foto maksimal 5 MB.";
  if (bytes > documentBytes) return "Ukuran dokumen maksimal 10 MB.";
  return "";
}
export function formatBytes(bytes: number) {
  if (bytes < 1000) return bytes + " B";
  const mb = bytes >= 1_000_000;
  const size = Math.floor(bytes / (mb ? 10_000 : 10)) / 100;
  return (
    new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(size) +
    (mb ? " MB" : " KB")
  );
}
