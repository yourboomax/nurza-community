const { chromium } = require("playwright");
const { panelHtml } = require("../out/panel");
const { prepare } = require("../out/selection");
const assert = require("node:assert/strict");

async function run() {
  const browser = await chromium.launch(
    process.env.CI ? {} : { channel: "chrome" },
  );
  try {
    for (const width of [640, 320]) {
      const p = await browser.newPage({
        viewport: { width, height: 780 },
        reducedMotion: "reduce",
      });
      const traffic = [];
      await p.route("**/*", (route) => {
        traffic.push(route.request().url());
        return route.abort();
      });
      await p.addInitScript(() => {
        window.actions = [];
        window.acquireVsCodeApi = () => ({
          postMessage: (action) => window.actions.push(action),
        });
      });
      const source = "fn luas(sisi: u32) -> u32 {\n    sisi * sisi\n}";
      const sample = prepare(
        "ask",
        source,
        "rust",
        "Bagaimana menangani nilai yang terlalu besar?",
      );
      let html = panelHtml(sample);
      if (width < 400)
        html = html.replace(
          "</style>",
          ":root {--vscode-editor-background:#18191c;--vscode-editor-foreground:#fafafa;--vscode-descriptionForeground:#cbcad1;--vscode-widget-border:#494951;} </style>",
        );
      await p.goto("data:text/html;charset=utf-8," + encodeURIComponent(html));
      assert.deepEqual(await p.evaluate(() => window.actions), ["ready"]);
      assert.equal(await p.locator("#prompt").textContent(), sample.prompt);
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      if (process.env.NURZA_TEST_SNAPSHOT && width === 640)
        await p.screenshot({
          path: process.env.NURZA_TEST_SNAPSHOT,
          fullPage: true,
        });
      // Only an actual mouse or keyboard action triggers the send signal.
      await p.evaluate(() => document.getElementById("confirm").click());
      assert.deepEqual(await p.evaluate(() => window.actions), ["ready"]);
      await p.getByRole("button", { name: "Kirim ke NURZA" }).click();
      const payload =
        '<img src="https://example.invalid/x"> [tautan](command:run)';
      await p.evaluate(
        (answer) =>
          window.postMessage(
            { phase: "pending", message: "Sedang memproses", answer },
            "*",
          ),
        payload,
      );
      await p.getByRole("button", { name: "Hentikan" }).click();
      assert.equal(await p.locator("#answer").textContent(), payload);
      assert.equal(await p.locator("img,a").count(), 0);
      await p.evaluate(() =>
        window.postMessage(
          { phase: "stopped", message: "Dihentikan", answer: "Hasil sebagian" },
          "*",
        ),
      );
      await p.getByText("Hasil sebagian").waitFor();
      await p.getByRole("button", { name: "Tutup" }).click();
      assert.deepEqual(await p.evaluate(() => window.actions), [
        "ready",
        "confirm",
        "stop",
        "close",
      ]);
      await p.evaluate(
        (before) =>
          window.postMessage(
            {
              phase: "done",
              message: "Usulan uji.",
              answer: "",
              proposal: {
                before,
                after:
                  "fn luas(sisi: u32) -> Option<u32> {\n    sisi.checked_mul(sisi)\n}",
              },
            },
            "*",
          ),
        payload,
      );
      await p.getByRole("button", { name: "Buka perbandingan" }).click();
      await p.getByRole("button", { name: "Terapkan" }).click();
      assert.equal(await p.locator("#before").textContent(), payload);
      assert.equal(await p.locator("img,a").count(), 0);
      assert.equal(
        await p.evaluate(() => document.body.scrollWidth <= innerWidth + 1),
        true,
      );
      assert.deepEqual(await p.evaluate(() => window.actions.slice(-2)), [
        "compare",
        "apply",
      ]);
      assert.deepEqual(traffic, []);
      await p.close();
      console.log(
        "Lulus",
        width,
        "px. Persetujuan, pembatalan dan keluaran teks.",
      );
    }
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
