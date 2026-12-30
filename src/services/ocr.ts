import { createWorker, OEM, PSM } from "tesseract.js";
import { renderPageAsImage, type getDocumentProxy } from "unpdf";

// Gunakan alamat absolut milik aplikasi karena worker berjalan di direktori aset.
function local(asset: string) {
  const url = new URL(asset, location.origin);
  if (url.origin !== location.origin)
    throw Error("Aset OCR harus berasal dari situs ini.");
  return url.href;
}

export async function startOCR(signal: AbortSignal) {
  const root=local(import.meta.env.OCR_DIR)
  signal.throwIfAborted();
  // Satu worker per PDF. Tidak ada cache bahasa, berkas, atau hasil OCR di IndexedDB.
  const worker = await createWorker("ind", OEM.LSTM_ONLY, {
    workerPath: root+"worker.js",
    workerBlobURL: false,
    corePath: root+"core.js",
    langPath: root,
    cacheMethod: "none",
    errorHandler: () => {
      /* Kesalahan pengenalan dilaporkan lewat Promise, tanpa mencetak isi berkas. */
    },
  });
  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    signal.removeEventListener("abort", close);
    void worker.terminate();
  }
  signal.addEventListener("abort", close, { once: true });
  try {
    signal.throwIfAborted();
    await worker.setParameters({
      tessedit_pageseg_mode: PSM.AUTO,
      user_defined_dpi: "200",
    });
  } catch (error) {
    close();
    throw error;
  }
  return {
    close,
    async read(
      doc: Awaited<ReturnType<typeof getDocumentProxy>>,
      number: number,
    ) {
      const page = await doc.getPage(number);
      const view = page.getViewport({ scale: 1 });
      const scale = Math.min(
        2400 / Math.max(view.width, view.height),
        Math.sqrt(4_000_000 / (view.width * view.height)),
      );
      if (!(
        scale > 0 &&
        Number.isFinite(scale) &&
        Math.min(view.width, view.height) * scale >= 8
      ))
        throw Error("Ukuran halaman PDF tidak didukung.");
      const png = await renderPageAsImage(doc, number, {
        scale,
        maxCanvasPixels: 16_000_000,
      });
      signal.throwIfAborted();
      const { data: result } = await worker.recognize(
        new Blob([new Uint8Array(png)], { type: "image/png" }),
      );
      return { text: result.text, confidence: result.confidence };
    },
  };
}
