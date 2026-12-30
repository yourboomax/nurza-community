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

type Link = {
  scheme: string;
  authority: string;
  path: string;
  query: string;
  fragment: string;
};

// Any application can open a URI. Accept only a request to show the local
// editor prompt. An external URI can never supply a task, selection or grant.
export function editorLink(
  available: () => boolean,
  allow: () => PromiseLike<boolean>,
  start: () => Promise<void>,
) {
  let asking = false;
  return async (uri: Link) => {
    if (
      asking ||
      uri.scheme !== "vscode" ||
      uri.authority !== "yourboomax.nurza" ||
      uri.path !== "/edit" ||
      uri.query !== "" ||
      uri.fragment !== "" ||
      !available()
    )
      return;
    asking = true;
    try {
      if ((await allow()) && available()) await start();
    } finally {
      asking = false;
    }
  };
}
