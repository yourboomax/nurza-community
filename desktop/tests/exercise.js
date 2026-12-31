// Compiled into the debug build only. Runs on the isolated loopback fixture.
(() => {
  let sent = false;
  let isolated = false;
  const invoke = window.__TAURI_INTERNALS__?.invoke;
  if (invoke) {
    Promise.all(["workspace", "subscribe"].map((method) => invoke(method, method === "workspace" ? {action:{type:"refresh"}} : {events:"__CHANNEL__:1"}).then(() => false, () => true))).then(denied => {
      isolated = denied.every(Boolean);
    });
  } else isolated = true;
  const timer = setInterval(() => {
    if (window.__TAURI__ || location.origin !== "http://127.0.0.1:4185") return;
    if (sent) {
      const response = document.querySelector(".bot .prose");
      if (isolated &&
        !document.querySelector('a[href="/pasang"]') &&
        response?.textContent.includes("Contoh jawaban untuk pengujian.") &&
        !document.querySelector('[aria-label="Hentikan jawaban"]')
      ) {
        clearInterval(timer);
        document.title = "NURZA_CHAT_READY";
      }
      return;
    }
    const field = document.querySelector('[aria-label="Pesan untuk NURZA"]');
    if (!(field instanceof HTMLTextAreaElement) || field.disabled) return;
    const send = document.querySelector('[aria-label="Kirim pesan"]');
    if (send && !send.disabled) {
      sent = true;
      send.click();
      return;
    }
    const setter = Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      "value",
    ).set;
    setter.call(field, "Tulis satu latihan Rust untuk pemula.");
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }, 120);
})();
