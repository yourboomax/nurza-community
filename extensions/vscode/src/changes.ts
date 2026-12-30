import { checkText, Notice, sectionLimit } from "./selection";

// Accept only one complete fenced block. Never infer a patch, path or command.
export function replacement(answer: string, original: string) {
  const match = /^(```|~~~)[a-z0-9_+.#-]*[ \t]*\n([\s\S]+?)\n\1$/i.exec(
    answer.trim().replaceAll("\r\n", "\n"),
  );
  if (
    !match ||
    /^(?:[ \t]*```|[ \t]*~~~|diff --git |@@ |(?:\+\+\+|---) [ab]\/)/m.test(
      match[2],
    ) ||
    /^(?:```|~~~)(?:diff|patch)/i.test(match[0])
  )
    throw new Notice(
      "Butuh tepat satu blok kode pengganti. Tidak ada perubahan.",
    );
  let value = match[2];
  if (!value.trim() || value.length > sectionLimit)
    throw new Notice(
      "Usulan kosong atau terlalu panjang. Pilih bagian lebih kecil.",
    );
  checkText(value);
  if (original.endsWith("\n") && !value.endsWith("\n")) value += "\n";
  if (value === original.replaceAll("\r\n", "\n"))
    throw new Notice("Tidak ada perbedaan dengan kode awal.");
  return value;
}

type Target = {
  isClosed: boolean;
  version: number;
  getText(): string;
};
export function ensureCurrent(
  target: Target,
  version: number,
  source: string,
  trusted: boolean,
) {
  if (
    !trusted ||
    target.isClosed ||
    target.version !== version ||
    target.getText() !== source
  )
    throw new Notice(
      "Dokumen, sesi atau ruang kerja berubah. Pilih ulang kode. Tidak ada perubahan diterapkan.",
    );
}
