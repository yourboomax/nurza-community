const { chromium } = require("playwright");
const { agentHtml } = require("../out/agentPanel");
const assert = require("node:assert/strict");

async function run() {
  const browser = await chromium.launch(
    process.env.CI ? {} : { channel: "chrome" },
  );
  try {
    for (const [width, dark] of [
      [420, false],
      [260, true],
    ]) {
      const p = await browser.newPage({
        viewport: { width, height: 760 },
        reducedMotion: "reduce",
      });
      const traffic = [],
        errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      await p.route("**/*", (route) => {
        traffic.push(route.request().url());
        return route.abort();
      });
      await p.addInitScript(() => {
        window.actions = [];
        window.acquireVsCodeApi = () => ({
          postMessage: (a) => window.actions.push(a),
        });
      });
      let html = agentHtml();
      if (dark)
        html = html.replace(
          "</style>",
          `:root{--vscode-sideBar-background:#18191c;--vscode-foreground:#f3f3f5;--vscode-descriptionForeground:#b9b9c1;--vscode-widget-border:#45454d;--vscode-input-background:#26272c;--vscode-input-foreground:#f3f3f5;--vscode-dropdown-background:#26272c;--vscode-dropdown-foreground:#f3f3f5;--vscode-button-secondaryBackground:#393b43;--vscode-button-secondaryForeground:#fff;--vscode-errorForeground:#ff9b9b;--vscode-testing-iconPassed:#73c991;--vscode-editorWarning-foreground:#e2b340}</style>`,
        );
      await p.goto("data:text/html;charset=utf-8," + encodeURIComponent(html));
      const say = (...list) =>
        p.evaluate((l) => l.forEach((m) => window.postMessage(m, "*")), list);
      const last = () => p.evaluate(() => window.actions.at(-1));
      const state = { type: "state", busy: false, ready: false, mode: "ask" };
      await say(
        state,
        { type: "folder", name: "toko" },
        { type: "active", file: "src/cart.js, baris 3–6" },
      );
      await p.getByLabel("Tugas untuk agen").fill("Perbaiki tes");
      await p.keyboard.press("Shift+Enter");
      await p.keyboard.type("yang gagal");
      await p.keyboard.press("Enter");
      assert.deepEqual(await last(), {
        type: "task",
        text: "Perbaiki tes\nyang gagal",
        file: true,
      });
      assert.equal(await p.getByLabel("Tugas untuk agen").inputValue(), "");
      const payload = '<img src="https://example.invalid/x"> [x](command:run)';
      await say(
        { ...state, busy: true, ready: true },
        {
          type: "task",
          text: "Perbaiki tes yang gagal",
          file: "src/cart.js, baris 3–6",
        },
        {
          type: "text",
          text: "Saya cek `total`. " + payload + "\n```js\nconst a = ",
        },
        { type: "text", text: "1;\n```\nLalu tes." },
        { type: "text_end" },
        {
          type: "plan",
          steps: [
            { text: "Baca kode", status: "done" },
            { text: "Jalankan tes", status: "active" },
          ],
        },
        { type: "note", text: "Membaca src/cart.js" },
        {
          type: "change",
          id: 7,
          name: "src/cart.js",
          action: "edit",
          more: 0,
          lines: [
            ["@", "baris 3"],
            [" ", "  let sum = 0;"],
            ["-", "  sum += item.price;"],
            ["+", "  sum += item.price * item.qty;" + payload],
          ],
        },
        {
          type: "command",
          command: "npm install lodash",
          reason: "Memasang paket",
          elevated: true,
        },
        {
          type: "ask",
          id: 4,
          question: "Jalankan di proyek asli dengan akses penuh akunmu?",
          always: null,
        },
      );
      const ask = p.getByRole("group", { name: /akses penuh/ });
      await ask.waitFor();
      assert.equal(await ask.getByRole("button").count(), 2);
      assert.equal(await p.locator("img,a").count(), 0);
      assert.ok((await p.locator(".block").textContent()) === "const a = 1;");
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        "overflow " + width,
      );
      if (process.env.NURZA_TEST_SNAPSHOT)
        await p.screenshot({
          path: process.env.NURZA_TEST_SNAPSHOT.replace(
            ".png",
            `-${width}.png`,
          ),
        });
      // A script cannot approve. A click answers once.
      const before = await p.evaluate(() => window.actions.length);
      await p.evaluate(() => document.querySelector(".ask button").click());
      assert.equal(await p.evaluate(() => window.actions.length), before);
      await ask.getByRole("button", { name: "Tolak" }).click();
      assert.deepEqual(await last(), { type: "answer", id: 4, choice: "no" });
      assert.equal(await ask.getByRole("button").count(), 0);
      await say({ type: "signin" });
      await p.getByRole("button", { name: "Masuk" }).click();
      assert.deepEqual(await last(), { type: "login" });
      await say({ type: "code", code: "TERM-2345" });
      await p.getByText("TERM-2345").waitFor();
      await p.getByRole("button", { name: "Salin kode" }).click();
      assert.deepEqual(await last(), { type: "copy" });
      await p.getByRole("button", { name: "Buka browser" }).click();
      assert.deepEqual(await last(), { type: "browser" });
      await p.getByRole("button", { name: "Buka perbandingan" }).click();
      assert.deepEqual(await last(), { type: "compare", id: 7 });
      await p.getByRole("button", { name: "Hentikan" }).click();
      assert.deepEqual(await last(), { type: "stop" });
      // Enter must not send while a task runs.
      await p.getByLabel("Tugas untuk agen").fill("lagi");
      await p.keyboard.press("Enter");
      assert.deepEqual(await last(), { type: "stop" });
      await say(
        {
          type: "done",
          ok: false,
          message: "Dihentikan.",
          changed: ["src/cart.js"],
          mode: "ask",
        },
        { ...state, ready: true },
      );
      await p.getByText("1 berkas berubah").waitFor();
      await p.getByLabel("Mode agen").selectOption("auto");
      assert.deepEqual(await last(), { type: "mode", mode: "auto" });
      await p.getByRole("button", { name: "Undo" }).click();
      assert.deepEqual(await last(), { type: "undo" });
      await say(
        { type: "problem", text: "NURZA CLI belum terpasang.", install: true },
        { type: "restore", text: "x" },
      );
      await p.getByRole("button", { name: "Cara memasang" }).click();
      assert.deepEqual(await last(), { type: "install" });
      assert.equal(await p.getByLabel("Tugas untuk agen").inputValue(), "lagi");
      await say({ type: "constructor" }, { type: "new" });
      await p.getByRole("heading", { name: "Agen NURZA" }).waitFor();
      assert.deepEqual([traffic, errors], [[], []]);
      await p.close();
      console.log("Panel agen lulus pada", width, "px");
    }
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
