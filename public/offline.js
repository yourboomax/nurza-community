// Halaman mandiri: tidak menginisialisasi sesi, mengirim formulir, atau merender HTML dari chat.
const slot = "nurza:offline:v1";
const element = (id) => document.getElementById(id);
const form = element("unlock"),
  list = element("history"),
  hint = element("hint"),
  issue = element("issue");
const lock = element("lock"),
  remove = element("remove");
let revision = 0,
  expiryTimer;
function bytes(value) {
  return Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
}
function show(items) {
  list.replaceChildren();
  for (const item of items) {
    const section = document.createElement("details"),
      summary = document.createElement("summary");
    summary.textContent = item.title;
    section.append(summary);
    for (const message of item.messages) {
      for (const [speaker, body] of [
        ["Anda", message.question],
        ["NURZA", message.reply],
      ]) {
        const row = document.createElement("article"),
          name = document.createElement("strong");
        if (speaker === "Anda") row.className = "user";
        name.textContent = speaker;
        row.append(name, document.createTextNode("\n" + body));
        section.append(row);
      }
    }
    list.append(section);
  }
  if (list.firstChild) list.firstChild.open = true;
}
function reset() {
  revision++;
  clearTimeout(expiryTimer);
  form.reset();
  list.replaceChildren();
  issue.textContent = "";
  lock.hidden = form.hidden = remove.hidden = true;
  try {
    const stored = JSON.parse(localStorage.getItem(slot));
    if (
      stored &&
      Number.isSafeInteger(stored.expires) &&
      stored.expires > Date.now()
    ) {
      hint.textContent =
        "Masukkan frasa offline untuk membuka salinan terenkripsi. Tersedia hingga " +
        new Date(stored.expires).toLocaleString("id-ID") +
        ".";
      form.hidden = remove.hidden = false;
      expiryTimer = setTimeout(
        reset,
        Math.min(86400000, stored.expires - Date.now() + 1),
      );
      return;
    }
    if (stored) localStorage.removeItem(slot);
    if (!localStorage.getItem("nurza:member")) {
      const guest = JSON.parse(localStorage.getItem("nurza:guest:v1") || "[]");
      const chats = guest
        .slice(0, 10)
        .map((t) => ({
          title: t.title,
          messages: t.entries.slice(-40).flatMap((e, i, entries) => {
            const reply = entries[i + 1];
            return e.role === "user" &&
              reply?.role === "nurza" &&
              !reply.pending &&
              !reply.error &&
              !reply.stopped
              ? [{ question: e.body, reply: reply.body }]
              : [];
          }),
        }))
        .filter((t) => t.messages.length);
      if (chats.length) {
        hint.textContent = "Riwayat tamu di browser ini.";
        show(chats);
        return;
      }
    }
    hint.textContent =
      "Belum ada salinan di perangkat ini. Saat online, pilih Pengaturan → Memori & akses offline untuk menyimpan riwayat akun.";
  } catch {
    hint.textContent = "Penyimpanan browser tidak tersedia.";
  }
}
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const version = ++revision;
  const pass = new FormData(form).get("phrase");
  form.reset();
  issue.textContent = "";
  try {
    const raw = localStorage.getItem(slot),
      { owner, salt, expires, version: stamp, iv, cipher } = JSON.parse(raw);
    const encode = new TextEncoder();
    const base = await crypto.subtle.importKey(
      "raw",
      encode.encode(pass),
      "PBKDF2",
      false,
      ["deriveKey"],
    );
    const key = await crypto.subtle.deriveKey(
      {
        name: "PBKDF2",
        hash: "SHA-256",
        salt: bytes(salt),
        iterations: 600000,
      },
      base,
      { name: "AES-GCM", length: 256 },
      false,
      ["decrypt"],
    );
    const plain = await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: bytes(iv),
        additionalData: encode.encode(
          JSON.stringify({ owner, expires, salt, version: stamp }),
        ),
      },
      key,
      bytes(cipher),
    );
    if (
      revision !== version ||
      expires <= Date.now() ||
      localStorage.getItem(slot) !== raw
    )
      return;
    show(JSON.parse(new TextDecoder().decode(plain)));
    form.hidden = true;
    lock.hidden = false;
    hint.textContent =
      "Salinan teks di perangkat ini. Sambungkan lagi untuk melihat versi terbaru.";
  } catch {
    if (version === revision)
      issue.textContent = "Frasa tidak cocok atau salinan rusak. Coba lagi.";
  }
});
lock.addEventListener("click", reset);
remove.addEventListener("click", () => {
  localStorage.removeItem(slot);
  reset();
});
window.addEventListener("storage", (e) => {
  if (
    !e.key ||
    [slot, "nurza:session", "nurza:guest:v1", "nurza:member"].includes(e.key)
  )
    reset();
});
window.addEventListener("pagehide", reset);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) reset();
});
window.addEventListener("online", () => {
  element("network").textContent =
    "Koneksi kembali. Pilih Sambungkan lagi untuk membuka chat.";
});
reset();
