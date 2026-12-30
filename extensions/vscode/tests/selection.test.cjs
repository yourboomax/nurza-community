const assert = require("node:assert/strict");
const { test } = require("node:test");
const { checkContext, prepare, tasks, Notice } = require("../out/selection.js");
const { panelHtml } = require("../out/panel.js");

test("Semua perintah membuat salinan pilihan dengan instruksi yang terlihat", () => {
  const code = "const hasil = 1 + 2;\nreturn hasil;";
  for (const task of Object.keys(tasks)) {
    const preview = prepare(task, code, "javascript", "Kenapa tiga?");
    assert.ok(Object.isFrozen(preview));
    assert.equal(preview.lines, 2);
    assert.ok(preview.prompt.includes("tanpa pencarian web"));
    assert.ok(preview.prompt.endsWith("```javascript\n" + code + "\n```"));
    assert.equal(preview.prompt.includes("Kenapa tiga?"), task === "ask" || task === "edit");
  }
});

test("Nama konfigurasi, direktori kunci dan ruang kerja terbatas ditolak", () => {
  for (const file of [
    "/root/.env",
    "/root/.env.dev",
    "/root/.aws/config",
    "D:\\folder\\id_rsa",
    ".git/config",
    ".npmrc",
    "credentials.json",
    "secret.key",
    "customer.p12",
    "tokens.yaml",
    "google-services.json",
  ])
    assert.throws(() => checkContext(true, file, 1), Notice, file);
  assert.throws(() => checkContext(false, "hello.ts", 1), Notice);
  assert.throws(() => checkContext(true, "hello.ts", 2), Notice);
  checkContext(true, "/root/project/src/main.rs", 1);
});

test("Ukuran, karakter kontrol serta potongan atau pertanyaan yang menyerupai rahasia ditolak", () => {
  const examples = [
    "sk-" + "0".repeat(32),
    "api_key = 'contoh_terbatas'",
    '"password": "contoh"',
    "authorization: Bearer contoh",
    "postgres://user:pass@localhost/db",
    "-----BEGIN " + "PRIVATE KEY-----",
    "a\u202e.go",
    "kode\u0000",
  ];
  for (const example of examples) {
    assert.throws(() => prepare("explain", example, "go"), Notice);
    assert.throws(() => prepare("ask", "ok", "go", example), Notice);
  }
  assert.throws(() => prepare("tests", "  ", "rust"), Notice);
  assert.throws(() => prepare("review", "x".repeat(16001), "rust"), Notice);
  assert.throws(() => prepare("ask", "ok", "ts", "x".repeat(1001)), Notice);
  assert.ok(prepare("tests", "x".repeat(16000), "rust").prompt.length <= 20000);
  assert.equal(prepare("tests", "ok", "../secret source").language, "text");
  assert.ok(prepare("explain", "```js\nx\n```", "md").prompt.includes("~~~md"));
});

test("HTML tetap teks dan panel tidak memiliki akses jaringan", () => {
  const content =
    '</pre><img src="https://unit.invalid"><script>bad()</script>';
  const preview = prepare("ask", content, "html", "Apa maksud <a>?");
  const html = panelHtml(preview);
  assert.ok(!html.includes(content));
  assert.ok(html.includes("&lt;/pre&gt;&lt;img"));
  assert.ok(!html.includes("innerHTML"));
  assert.ok(html.includes("default-src 'none'"));
  assert.ok(html.includes("event.isTrusted"));
  assert.equal((html.match(/<script /g) || []).length, 1);
  assert.notEqual(panelHtml(preview), html);
});
