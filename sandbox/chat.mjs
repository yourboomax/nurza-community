import { setTimeout as delay } from "node:timers/promises";

// Fixed, fictional replies exercise client rendering without inference, web access or tools.
export async function stream(res, turn, quota, note) {
  res.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8" });
  const event = (type, fields = {}) =>
    res.write("data: " + JSON.stringify({ type, ...fields }) + "\n\n");
  if (quota) event("quota", { quota });
  event("status", { text: "Menyiapkan contoh lokal" });
  const question = String(turn.prompt || "");
  if (question.startsWith("/error")) {
    event("error", { status: 503, message: "Contoh gangguan lokal." });
    return res.end();
  }
  const stop = new AbortController();
  const cancel = () => stop.abort();
  res.once("close", cancel);
  try {
    await delay(question.startsWith("/slow") ? 6000 : 120, null, {
      signal: stop.signal,
    });
    if (res.destroyed) return;
    if (turn.mode === "image") {
      const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect width="600" height="400" fill="#e7e3ff"/><circle cx="300" cy="200" r="130" fill="#6046b6"/></svg>';
      event("image", {
        kind: "svg",
        data: Buffer.from(svg).toString("base64"),
      });
      event("delta", { text: "Ilustrasi contoh untuk pratinjau lokal." });
    } else {
      if (turn.mode === "reasoning")
        event("summary", {
          text: "Ringkasan simulasi. Empat kotak berisi enam pensil per kotak.",
        });
      event("delta", { text: "Contoh **jawaban**" });
      await delay(90, null, { signal: stop.signal });
      event("delta", { text: " untuk pengujian." });
      if (turn.mode === "coding")
        event("delta", {
          text: "\n\n```rust\nfn double(x: u32) -> u32 { x * 2 }\n```",
        });
      if (turn.mode === "research" || question.startsWith("/sources")) {
        event("delta", {
          text: "\n\nReferensi Rust untuk menguji tampilan [1].",
        });
        event("refs", {
          refs: [
            {
              name: "The Rust Programming Language",
              url: "https://doc.rust-lang.org/book/ch04-02-references-and-borrowing.html",
            },
          ],
        });
      }
    }
    if (note) event("memory", { notice: note });
    event("done");
    res.end();
  } catch (error) {
    if (!stop.signal.aborted) throw error;
  } finally {
    res.off("close", cancel);
  }
}
