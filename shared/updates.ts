export const products = ["web", "cli", "vscode"] as const;
export type Product = (typeof products)[number];
export type Summary = { title: string; detail: string };
export type Note = {
  product: Product;
  version?: string;
  id: Summary;
  en: Summary;
};
export type Update = Note & { date: string; tag?: string };
export const releaseTag = /^v\d{1,5}\.\d{1,5}\.\d{1,5}$/;

function summary(value: unknown): value is Summary {
  if (!value || typeof value !== "object") return false;
  const { title, detail } = value as Summary;
  const valid = (s: unknown, max: number) =>
    typeof s === "string" &&
    s.trim() !== "" &&
    s.length <= max &&
    !/[\p{Cc}\p{Cf}<>]/u.test(s);
  return valid(title, 100) && valid(detail, 500);
}

export function isNote(value: unknown): value is Note {
  if (!value || typeof value !== "object") return false;
  const note = value as Note;
  return (
    products.includes(note.product) &&
    summary(note.id) &&
    summary(note.en) &&
    (note.product === "web"
      ? note.version === undefined
      : typeof note.version === "string" && releaseTag.test("v" + note.version))
  );
}

export function isUpdate(value: unknown): value is Update {
  if (!isNote(value)) return false;
  const { date, tag } = value as Update;
  return (
    typeof date === "string" &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(date) &&
    Number.isFinite(Date.parse(date)) &&
    (tag === undefined
      ? value.product === "web"
      : typeof tag === "string" && releaseTag.test(tag))
  );
}

// Versi ekstensi dapat tetap sama saat CLI baru diterbitkan.
export function timeline(entries: Update[]): Update[] {
  const seen = new Set<string>();
  return [...entries]
    .sort((a, b) => b.date.localeCompare(a.date))
    .filter((entry) => {
      const key = `${entry.product}:${entry.version ?? entry.date}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

// Hanya ringkasan terstruktur yang ditampilkan. Perintah instalasi dan Markdown
// lain dari GitHub tidak dijalankan atau dirender sebagai HTML.
export function releaseNotes(body: string): Note[] {
  const raw = /<!-- nurza-updates\s+([\s\S]{1,12000}?)\s*-->/.exec(body)?.[1]
  if (!raw) return []
  try {
    const notes: unknown = JSON.parse(raw)
    if (!Array.isArray(notes) || !notes.length || notes.length > products.length || !notes.every(isNote)) return []
    if (new Set(notes.map(note => note.product)).size !== notes.length) return []
    return notes.map(({product,version,id,en}) => ({product,...(version ? {version} : {}),id:{title:id.title,detail:id.detail},en:{title:en.title,detail:en.detail}}))
  } catch {
    return []
  }
}
