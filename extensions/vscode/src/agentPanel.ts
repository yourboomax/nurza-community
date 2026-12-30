import { randomBytes } from "node:crypto";

export function agentHtml() {
  const nonce = randomBytes(24).toString("base64");
  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}';">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>NURZA Agent</title>
<style nonce="${nonce}">
* {box-sizing:border-box}
html, body {height:100%}
body {margin:0; padding:0; display:flex; flex-direction:column; overflow-wrap:anywhere;
  background:var(--vscode-sideBar-background,#f8f8f8); color:var(--vscode-foreground,#24262b);
  font:var(--vscode-font-size,13px)/1.55 var(--vscode-font-family,system-ui)}
#log {flex:1; overflow-y:auto; padding:12px}
#log > * {margin:0 0 10px}
.muted, .note, #folder {color:var(--vscode-descriptionForeground,#64666c)}
.note {font-size:.93em}
#welcome h1 {font-size:1.2em; margin:.4em 0}
.user {background:var(--vscode-input-background,#fff); border:1px solid var(--vscode-input-border,var(--vscode-widget-border,#d4d6d9)); border-radius:6px; padding:8px 10px; white-space:pre-wrap}
.user small {display:block; margin-top:4px}
.answer {white-space:pre-wrap; user-select:text}
code, pre {font-family:var(--vscode-editor-font-family,monospace); font-size:var(--vscode-editor-font-size,12px)}
code {background:var(--vscode-textCodeBlock-background,#8882); border-radius:3px; padding:0 3px}
pre {margin:0; padding:8px 10px; white-space:pre-wrap; tab-size:4; unicode-bidi:plaintext}
.block {background:var(--vscode-textCodeBlock-background,#8882); border-radius:5px; margin:6px 0}
.card {border:1px solid var(--vscode-widget-border,var(--vscode-panel-border,#d4d6d9)); border-radius:6px; overflow:hidden}
.card > summary, .card > .title {padding:7px 10px; font-weight:600; cursor:default}
.card > summary {cursor:pointer}
.card pre {max-height:44vh; overflow:auto; border-top:1px solid var(--vscode-widget-border,var(--vscode-panel-border,#d4d6d9))}
.card .actions {padding:6px 10px; border-top:1px solid var(--vscode-widget-border,var(--vscode-panel-border,#d4d6d9))}
.line {display:block; min-height:1.4em}
.add {background:var(--vscode-diffEditor-insertedTextBackground,#1592561f)}
.del {background:var(--vscode-diffEditor-removedTextBackground,#cd31311f)}
.at {color:var(--vscode-descriptionForeground,#64666c)}
.full > .title {color:var(--vscode-editorWarning-foreground,#8a5a00)}
.good {color:var(--vscode-testing-iconPassed,#177043)}
.bad, .problem {color:var(--vscode-errorForeground,#a32227)}
.ask {border:1px solid var(--vscode-focusBorder,#4683ec); border-radius:6px; padding:9px 10px}
.ask p {margin:0 0 8px; font-weight:600}
.code {font:600 1.5em/1.6 var(--vscode-editor-font-family,monospace); letter-spacing:.1em; text-align:center; user-select:all}
.ask .actions {margin-top:8px}
ol.plan {list-style:none; margin:0; padding:0 10px 8px}
.actions {display:flex; flex-wrap:wrap; gap:6px; align-items:center}
button, select {font:inherit; min-height:28px; border-radius:4px; padding:3px 11px; border:1px solid var(--vscode-button-border,transparent);
  background:var(--vscode-button-secondaryBackground,#e4e6ec); color:var(--vscode-button-secondaryForeground,#24262b)}
button {cursor:pointer}
button:hover {background:var(--vscode-button-secondaryHoverBackground,#d6d9e1)}
button.main {background:var(--vscode-button-background,#2055b0); color:var(--vscode-button-foreground,#fff)}
button.main:hover {background:var(--vscode-button-hoverBackground,#17428d)}
button:disabled, select:disabled {opacity:.5; cursor:default}
select {background:var(--vscode-dropdown-background,#fff); color:var(--vscode-dropdown-foreground,#24262b); border-color:var(--vscode-dropdown-border,#ced0d6)}
#composer {border-top:1px solid var(--vscode-widget-border,var(--vscode-panel-border,#d4d6d9)); padding:10px 12px}
textarea {display:block; width:100%; min-height:62px; max-height:32vh; resize:vertical; font:inherit; padding:7px 9px; margin:6px 0; border-radius:4px;
  background:var(--vscode-input-background,#fff); color:var(--vscode-input-foreground,#24262b); border:1px solid var(--vscode-input-border,#ced0d6)}
#attach {display:flex; gap:6px; align-items:center; font-size:.93em}
#hint {font-size:.9em; margin:6px 0 0}
.space {flex:1}
:focus-visible {outline:1px solid var(--vscode-focusBorder,#4683ec); outline-offset:1px}
[hidden] {display:none!important}
</style>
</head>
<body>
  <div id="log" role="log" aria-label="Langkah agen" tabindex="0">
    <div id="welcome">
      <h1>Agen NURZA</h1>
      <p>Tulis tugas untuk proyek ini. Agen membaca kode, mengubah berkas, menjalankan tes, lalu memperbaiki hasilnya.</p>
      <p class="muted">Bagian kode yang dibaca dikirim ke NURZA dan penyedia modelnya. Simpan pekerjaan di Git sebelum mulai.</p>
    </div>
  </div>
  <div id="composer">
    <div class="actions">
      <span id="folder"></span><span class="space"></span>
      <button id="undo" type="button" title="Kembalikan perubahan sesi agen terakhir">Undo</button>
      <button id="new" type="button">Baru</button>
    </div>
    <textarea id="text" maxlength="19000" aria-label="Tugas untuk agen" placeholder="Perbaiki tes yang gagal"></textarea>
    <label id="attach" hidden><input id="file" type="checkbox" checked><span id="active"></span></label>
    <div class="actions">
      <select id="mode" aria-label="Mode agen" aria-describedby="hint">
        <option value="ask">Tanya dulu</option>
        <option value="edit">Edit otomatis</option>
        <option value="auto">Otomatis</option>
        <option value="plan">Rencana saja</option>
      </select>
      <span class="space"></span>
      <button id="stop" type="button" hidden>Hentikan</button>
      <button id="send" class="main" type="button">Kirim</button>
    </div>
    <p id="hint" class="muted"></p>
  </div>
  <script nonce="${nonce}">
  (() => {
    const host = acquireVsCodeApi();
    const byId = id => document.getElementById(id);
    const log = byId("log");
    const hints = {
      ask: "Setiap perubahan dan perintah meminta izin.",
      edit: "Edit langsung diterapkan. Perintah tetap meminta izin.",
      auto: "Edit dan tes berjalan sendiri. Akses penuh tetap meminta izin.",
      plan: "Hanya membaca dan menyusun rencana."
    };
    let answer, raw = "", asking, following = true;
    const node = (tag, className, text) => {
      const e = document.createElement(tag);
      if (className) e.className = className;
      if (text !== undefined) e.textContent = text;
      return e;
    };
    log.addEventListener("scroll", () => {
      following = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
    });
    const follow = () => { if (following) log.scrollTop = log.scrollHeight; };
    const add = e => { byId("welcome").hidden = true; log.append(e); follow(); return e; };
    const button = (text, message, main) => {
      const b = node("button", main ? "main" : "", text);
      b.type = "button";
      // Only a real click or key press counts as an answer.
      b.addEventListener("click", event => { if (event.isTrusted) message(); });
      return b;
    };
    // Text only. Model output never becomes markup or a link.
    const inline = (parent, text) => {
      for (const [i, part] of text.split(/\`([^\`\\n]+)\`/).entries())
        parent.append(i % 2 ? node("code", "", part) : part.replace(/\\*\\*([^*\\n]+)\\*\\*/g, "$1"));
    };
    const render = () => {
      answer.replaceChildren();
      for (const [i, part] of raw.split(/^\`\`\`/m).entries()) {
        if (i % 2) answer.append(node("pre", "block", part.replace(/^[^\\n]*\\n?/, "").replace(/\\n$/, "")));
        else inline(answer, part);
      }
      follow();
    };
    const endText = () => { answer = undefined; raw = ""; };
    const endAsk = result => {
      if (!asking) return;
      asking.querySelector(".actions").replaceWith(node("span", "muted", result));
      asking = undefined;
    };
    const show = {
      task(m) {
        following = true;
        const e = node("div", "user", m.text);
        if (m.file) e.append(node("small", "muted", m.file));
        add(e);
      },
      text(m) {
        if (!answer) { if (!m.text.trim()) return; answer = add(node("div", "answer")); }
        raw += raw ? m.text : m.text.trimStart();
        render();
      },
      text_end: endText,
      note(m) { add(node("div", "note", m.text)); },
      change(m) {
        const card = node("details", "card");
        card.open = m.lines.length <= 80;
        card.append(node("summary", "", ({create:"Buat ",delete:"Hapus "}[m.action] || "Ubah ") + m.name));
        const pre = node("pre");
        const limit = 1500;
        for (const [sign, text] of m.lines.slice(0, limit)) {
          const kind = {"+":"add","-":"del","@":"at"}[sign] || "";
          pre.append(node("span", "line " + kind, (sign === "@" ? "" : sign + " ") + text));
        }
        const more = m.more + Math.max(0, m.lines.length - limit);
        if (more) pre.append(node("span", "line at", "… " + more + " baris lagi. Buka perbandingan untuk melihat semuanya."));
        const actions = node("div", "actions");
        actions.append(button("Buka perbandingan", () => host.postMessage({type:"compare", id:m.id})));
        if (m.action !== "delete") actions.append(button("Buka berkas", () => host.postMessage({type:"open", id:m.id})));
        card.append(pre, actions);
        add(card);
      },
      command(m) {
        const card = node("div", "card" + (m.elevated ? " full" : ""));
        card.append(node("div", "title", m.elevated ? "Perintah · akses penuh" : "Perintah · salinan uji"));
        card.append(node("pre", "", m.command));
        if (m.reason) card.append(node("div", "actions muted", m.reason));
        add(card);
      },
      output(m) {
        const card = node("details", "card");
        card.open = !m.good;
        card.append(node("summary", m.good ? "good" : "bad", m.summary));
        card.append(node("pre", "", m.text || "(tanpa keluaran)"));
        add(card);
      },
      plan(m) {
        const card = node("div", "card");
        card.append(node("div", "title", "Rencana"));
        const list = node("ol", "plan");
        for (const s of m.steps) list.append(node("li", "", ({done:"✓ ",active:"› "}[s.status] || "○ ") + s.text));
        card.append(list);
        add(card);
      },
      ask(m) {
        endAsk("Dilewati");
        const e = asking = node("div", "ask");
        e.setAttribute("role", "group");
        e.setAttribute("aria-label", m.question);
        e.append(node("p", "", m.question));
        const actions = node("div", "actions");
        const reply = (choice, text) => () => {
          if (asking !== e) return;
          host.postMessage({type:"answer", id:m.id, choice});
          endAsk(text);
        };
        actions.append(button("Izinkan", reply("yes", "Diizinkan"), true));
        if (m.always) {
          const b = button("Izinkan selama sesi", reply("always", "Diizinkan untuk " + m.always));
          b.title = m.always;
          actions.append(b);
        }
        actions.append(button("Tolak", reply("no", "Ditolak")));
        e.append(actions);
        following = true;
        add(e);
      },
      signin() {
        const e = asking = node("div", "ask");
        e.append(node("p", "", "Hubungkan akun NURZA untuk memakai agen."));
        const actions = node("div", "actions");
        actions.append(button("Masuk", () => { host.postMessage({type:"login"}); endAsk("Menunggu persetujuan di browser"); }, true));
        e.append(actions);
        add(e);
      },
      code(m) {
        endAsk("Menunggu persetujuan di browser");
        const e = asking = node("div", "ask");
        e.append(node("p", "", "Cocokkan kode ini di browser, lalu pilih Izinkan."));
        e.append(node("div", "code", m.code));
        e.append(node("div", "muted", "Berlaku 5 menit. Jangan bagikan kepada siapa pun."));
        const actions = node("div", "actions");
        const copy = button("Salin kode", () => { host.postMessage({type:"copy"}); copy.textContent = "Tersalin"; });
        actions.append(button("Buka browser", () => host.postMessage({type:"browser"}), true), copy);
        e.append(actions);
        add(e);
      },
      ready() { endAsk("Terhubung"); },
      done(m) {
        endText(); endAsk("Dihentikan");
        if (!m.ok) add(node("div", "problem", m.message || "Tugas berhenti."));
        if (m.changed.length) add(node("div", "note", m.changed.length + " berkas berubah di sesi ini: " + m.changed.join(", ")));
      },
      undone(m) {
        add(node("div", "note", m.restored.length + " berkas dikembalikan."));
        if (m.skipped.length) add(node("div", "problem", "Dilewati karena sudah berubah lagi: " + m.skipped.join(", ")));
      },
      new() { endText(); asking = undefined; log.replaceChildren(byId("welcome")); byId("welcome").hidden = false; },
      closed() { endText(); endAsk("Dihentikan"); },
      problem(m) {
        const e = node("div", "problem", m.text);
        if (m.install) { const a = node("div", "actions"); a.append(button("Cara memasang", () => host.postMessage({type:"install"}))); e.append(a); }
        add(e);
      },
      restore(m) { if (!byId("text").value) byId("text").value = m.text; },
      folder(m) { byId("folder").textContent = m.name; },
      active(m) { byId("attach").hidden = !m.file; byId("active").textContent = m.file || ""; },
      state(m) {
        byId("stop").hidden = !m.busy;
        byId("send").hidden = m.busy;
        byId("mode").disabled = byId("new").disabled = m.busy;
        byId("undo").disabled = m.busy || !m.ready;
        byId("mode").value = m.mode;
        byId("hint").textContent = hints[m.mode] || "";
      }
    };
    window.addEventListener("message", event => {
      const m = event.data;
      if (m && Object.hasOwn(show, m.type)) show[m.type](m);
    });
    const send = () => {
      const text = byId("text").value;
      if (!text.trim() || byId("send").hidden) return;
      host.postMessage({type:"task", text, file:!byId("attach").hidden && byId("file").checked});
      byId("text").value = "";
    };
    byId("send").addEventListener("click", event => { if (event.isTrusted) send(); });
    byId("text").addEventListener("keydown", event => {
      if (event.key === "Enter" && !event.shiftKey && !event.isComposing && event.isTrusted) { event.preventDefault(); send(); }
    });
    for (const id of ["stop", "undo", "new"])
      byId(id).addEventListener("click", event => { if (event.isTrusted) host.postMessage({type:id}); });
    byId("mode").addEventListener("change", event => host.postMessage({type:"mode", mode:event.target.value}));
    host.postMessage({type:"ready"});
  })();
  </script>
</body></html>`;
}
