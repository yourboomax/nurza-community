import { config } from "../config.ts";
import type { startOCR } from "./ocr.ts";

export type Reading = {
  signal?: AbortSignal;
  progress?: (message: string) => void;
  remainingPages?: number;
};
const maxScans = 6;
const deadline = 90_000;
const cut = (s: string) =>
  s.length > 2500 ? s.slice(0, 2470) + " … [Teks terpotong]" : s;
const readable = (s: string) => /[\p{L}\p{N}]/u.test(s);

function until<T>(value: Promise<T>, signal: AbortSignal): Promise<T> {
  signal.throwIfAborted();
  return new Promise<T>((resolve, reject) => {
    const cancel = () => reject(signal.reason);
    signal.addEventListener("abort", cancel, { once: true });
    value
      .then(resolve, reject)
      .finally(() => signal.removeEventListener("abort", cancel));
  });
}

export async function readPdf(
  file: File,
  { signal, progress, remainingPages = config.pageLimit }: Reading,
) {
  if (remainingPages <= 0)
    throw Error(
      "Total teks melebihi 30 halaman. Pilih berkas yang lebih pendek.",
    );
  const timer = AbortSignal.timeout(deadline);
  const stop = signal ? AbortSignal.any([timer, signal]) : timer;
  const { getDocumentProxy } = await import("unpdf");
  const open = getDocumentProxy(new Uint8Array(await file.arrayBuffer()), {
    useSystemFonts: false,
    enableXfa: false,
    maxImageSize: 16_000_000,
    disableFontFace: true,
    useWorkerFetch: false,
  });
  const doc = await until(open, stop).catch(() => {
    void open.then((d) => d.loadingTask.destroy()).catch(() => {});
    throw Error(
      "PDF tidak dapat dibaca. Coba PDF tanpa sandi yang masih utuh.",
    );
  });
  const total = Math.min(remainingPages, config.pageLimit, doc.numPages);
  const pages: string[] = [];
  let ocr: Awaited<ReturnType<typeof startOCR>> | undefined;
  let scans = 0,
    missing = 0,
    recognized = 0,
    clipped = 0,
    unavailable = false;
  try {
    for (let i = 1; i <= total; i++) {
      signal?.throwIfAborted();
      let body = "";
      let hint = "Halaman tidak terbaca";
      if (!timer.aborted) {
        progress?.(`Membaca PDF ${i}/${total}…`);
        try {
          const page = await until(doc.getPage(i), stop);
          try {
            const data = await until(page.getTextContent(), stop);
            body = data.items
              .map((item) => ("str" in item ? item.str : ""))
              .join(" ")
              .trim();
            if (!readable(body)) {
              body = "";
              if (scans >= maxScans) hint = "Batas OCR tercapai";
              else if (!unavailable) {
                scans++;
                progress?.(`OCR lokal · ${i}/${total}…`);
                try {
                  if(!ocr)ocr = await until<Awaited<ReturnType<typeof startOCR>>>(
                    import("./ocr.ts").then((m) => m.startOCR(stop)),
                    stop,
                  );
                  const result = await until(ocr.read(doc, i), stop);
                  const text = result.text.trim();
                  if (readable(text) && result.confidence >= 35) {
                    body =
                      "[OCR otomatis: cek angka, tanggal dan ejaan pada dokumen asli.]\n" +
                      text;
                    recognized++;
                  } else hint = "Hasil OCR tidak cukup jelas";
                } catch {
                  if (!ocr) unavailable = true;
                  hint = "OCR gagal";
                }
              }
            }
          } finally {
            page.cleanup();
          }
        } catch {
          hint = "Halaman tidak dapat dibaca";
        }
      }
      signal?.throwIfAborted();
      if (!body) {
        missing++;
        body = `[${timer.aborted ? "Batas waktu terlampaui" : hint}. Jangan menebak isi halaman.]`;
      }
      // Jangan buang slot kosong: nomor rujukan server berasal dari indeks asli.
      if (body.length > 2500) clipped++;
      pages.push(cut(body));
    }
    if (!pages.length || pages.length === missing)
      throw Error(
        timer.aborted
          ? "Waktu membaca PDF habis. Pilih lebih sedikit halaman."
          : unavailable
            ? "OCR lokal tidak tersedia. Coba lagi atau pilih PDF berisi teks."
            : "Teks PDF tidak terbaca. Pilih pindaian lebih jelas atau PDF berisi teks.",
      );
    const info = [
      `${total}${total < doc.numPages ? " dari " + doc.numPages : ""} hal.`,
      recognized ? `OCR ${recognized}` : "",
      missing ? `${missing} tak terbaca` : "",
      clipped ? `${clipped} terpotong` : "",
    ]
      .filter(Boolean)
      .join(" · ");
    return { pages, info };
  } finally {
    ocr?.close();
    await doc.loadingTask.destroy().catch(() => {});
  }
}
