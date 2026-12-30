import { randomBytes } from "node:crypto";
import type { Preview } from "./selection";

const escapeText = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

export function panelHtml(preview: Preview) {
  const nonce = randomBytes(24).toString("base64");
  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}';">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>NURZA</title>
<style nonce="${nonce}">
* {box-sizing:border-box}
body {
  background: var(--vscode-editor-background, #fff);
  color: var(--vscode-editor-foreground, #16171a);
  font: var(--vscode-font-size, 14px)/1.58 var(--vscode-font-family, system-ui);
  margin:0 auto; padding:clamp(14px,4vw,38px); max-width: 860px;
  overflow-wrap:anywhere;
}
header, .actions, summary, .metadata {display:flex; align-items:center; flex-wrap:wrap; gap:10px}
header {justify-content:space-between; font-size:.94em}
.brand {display:flex;align-items:center;gap:8px;font-size:1.15em;font-weight:670;letter-spacing:-.03em}
.brand svg{width:24px; height:24px}
.muted, .metadata, footer, header small {color: var(--vscode-descriptionForeground,#63676c)}
h1 {margin: 1.25em 0 .25em; font-size:1.65em; letter-spacing:-.03em; line-height:1.32; text-wrap:balance}
h2 {font-size:1.1em; margin:0 0 .6em}
p {margin:.6em 0}
.metadata {font-size:.94em; gap:.5em}
details {margin:1.4em 0 1em; border:1px solid var(--vscode-widget-border, var(--vscode-panel-border,#d4d6d9)); border-radius:7px}
summary {display:list-item; padding:10px 14px; cursor:pointer; font-weight:600; user-select:none}
pre {white-space:pre-wrap; overflow-wrap:anywhere; margin:0; tab-size:4; word-break:normal}
#prompt {
  font-family:var(--vscode-editor-font-family,monospace);
  font-size:var(--vscode-editor-font-size,13px); line-height:1.55;
  max-height:46vh; overflow:auto; padding:14px;
  background:var(--vscode-textCodeBlock-background,rgba(128,128,128,.08));
  unicode-bidi:plaintext;
}
#answer {font:inherit; user-select:text; unicode-bidi:plaintext}
#result, #proposal {margin:1.5em 0 0}
#proposal h3 {font-size:.95em; margin:14px 0 6px}
#proposal pre {padding:12px; max-height:42vh; overflow:auto; border-inline-start:3px solid; border-radius:3px; font:var(--vscode-editor-font-size,13px)/1.6 var(--vscode-editor-font-family,monospace); unicode-bidi:plaintext}
#before {background:var(--vscode-diffEditor-removedTextBackground,#cd31311f);border-color:var(--vscode-gitDecoration-deletedResourceForeground,#aa3939)}
#after {background:var(--vscode-diffEditor-insertedTextBackground,#1592561f);border-color:var(--vscode-gitDecoration-addedResourceForeground,#177043)}
#state {font-size:.95em; margin:1em 0; color:var(--vscode-descriptionForeground,#64666c)}
#state.error{color:var(--vscode-errorForeground,#a32227)}
.actions {margin-top:1.2em}
button {
  border:1px solid var(--vscode-button-border,transparent); border-radius:4px;
  font:inherit; font-weight:550; cursor:pointer; min-height:34px;
  padding:6px 15px; background:var(--vscode-button-secondaryBackground,#e8eaf0);
  color:var(--vscode-button-secondaryForeground,#24262b);
}
button:hover {background:var(--vscode-button-secondaryHoverBackground,#d9dbe2)}
button:active {filter:brightness(.93)}
#confirm, #apply {background:var(--vscode-button-background,#2055b0);color:var(--vscode-button-foreground,white)}
#confirm:hover, #apply:hover {background:var(--vscode-button-hoverBackground,#17428d)}
:focus-visible {outline:2px solid var(--vscode-focusBorder,#4683ec); outline-offset:3px}
[hidden] {display:none!important}
footer {margin-top:2em; padding-top:1em; font-size:.9em; border-top:1px solid var(--vscode-panel-border,#ddd)}
@media (max-width:360px) {button {flex:1 0 100%}}
</style>
</head>
<body>
  <header>
    <span class="brand">
      <svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="12" fill="#101113"/>
      <g transform="translate(6 6)" fill="#fff"><path d="M2 30.7V11.4C2 8 5 5 8.5 5H12v16.2c0 5-3.7 8-10 9.5Z"/><path d="M6.6 5.3c3.3-1.1 7-.8 9.6 2.5l13.2 18.8 1.1 3c-3.7 2.4-8.1 2.4-11.4-1.6L5.6 8.4Z"/><path d="M24 14.6c0-5.1 3.7-8 10-9.6v19.6c0 3.5-3 6.3-6.6 6.3H24Z"/></g></svg>
      NURZA
    </span>
    <small>Akun NURZA · Chat sementara</small>
  </header>
  <main>
    <h1>${escapeText(preview.title)}</h1>
    <div class="metadata">${escapeText(preview.language)} · ${preview.lines} baris kode</div>
    <details id="request" open>
      <summary>Pertanyaan dan kode</summary>
      <pre tabindex="0" id="prompt">${escapeText(preview.prompt)}</pre>
    </details>
    <div id="consent">
      <p>Periksa seluruh teks di atas. Setelah Anda menyetujui, NURZA dan penyedia AI akan memprosesnya untuk menjawab pertanyaan.</p>
      <p class="muted">Jangan kirim kunci akses, data pribadi, atau kode yang tidak boleh dibagikan. Tidak ada berkas lain yang disertakan.</p>
    </div>
    <div class="actions">
      <button id="confirm" type="button">Kirim ke NURZA</button>
      <button id="stop" type="button" hidden>Hentikan</button>
      <button id="close" type="button">Batal</button>
    </div>
    <p id="state" role="status">Belum dikirim</p>
    <section id="result" aria-labelledby="heading" hidden>
      <h2 id="heading">Jawaban NURZA</h2>
      <pre id="answer" tabindex="0"></pre>
    </section>
    <section id="proposal" hidden aria-labelledby="changes">
      <h2 id="changes">Perubahan yang diusulkan</h2>
      <h3 id="previous">Sebelum</h3>
      <pre id="before" tabindex="0" aria-labelledby="previous"></pre>
      <h3 id="next">Sesudah</h3>
      <pre id="after" tabindex="0" aria-labelledby="next"></pre>
      <p class="muted">Hanya pilihan semula yang akan diganti. Periksa hasilnya dan gunakan Undo untuk membatalkan.</p>
      <div class="actions">
        <button id="compare" type="button">Buka perbandingan</button>
        <button id="apply" type="button">Terapkan</button>
      </div>
    </section>
  </main>
  <footer>Inisiatif UNH IT Center · Periksa kode sebelum digunakan.</footer>
  <script nonce="${nonce}">
  (() => {
    const editor = acquireVsCodeApi();
    const byId = id => document.getElementById(id);
    for (const button of ["confirm", "stop", "close", "compare", "apply"]) {
      byId(button).addEventListener("click", event => {
        if (event.isTrusted) editor.postMessage(button);
      });
    }
    window.addEventListener("message", event => {
      const {phase, message, answer, proposal} = event.data || {};
      if (!["review","pending","failed","done","stopped"].includes(phase)) return;
      const reviewing = phase === "review";
      const wasReviewing = !byId("confirm").hidden;
      const wasPending = !byId("stop").hidden;
      byId("confirm").hidden = !reviewing;
      byId("consent").hidden = !reviewing;
      byId("stop").hidden = phase !== "pending";
      byId("close").textContent = reviewing ? "Batal" : "Tutup";
      if (!reviewing && wasReviewing) byId("request").open = false;
      if (phase === "pending" && !wasPending) byId("stop").focus();
      if (phase !== "pending" && wasPending) byId("close").focus();
      if (byId("state").textContent !== message) byId("state").textContent = message;
      byId("state").className = phase === "failed" ? "error" : "";
      byId("result").hidden = !answer;
      byId("answer").textContent = answer || "";
      const editable = phase === "done" && typeof proposal?.before === "string" && typeof proposal?.after === "string";
      byId("proposal").hidden = !editable;
      byId("before").textContent = editable ? proposal.before : "";
      byId("after").textContent = editable ? proposal.after : "";
      if (editable && wasPending) byId("before").focus();
    });
    editor.postMessage("ready");
  })();
  </script>
</body></html>`;
}
