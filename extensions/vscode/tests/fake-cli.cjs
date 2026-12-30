// Speaks the bridge protocol with fictional steps. Writes what it receives.
const {
  appendFileSync,
  writeFileSync,
  readFileSync,
  existsSync,
} = require("node:fs");
const { createInterface } = require("node:readline");
const emit = (event) => process.stdout.write(JSON.stringify(event) + "\n");
const note = (line) =>
  process.env.NURZA_FAKE_LOG &&
  appendFileSync(process.env.NURZA_FAKE_LOG, line + "\n");
if (process.argv.slice(2).join(" ") !== "agent --bridge") {
  console.error("NURZA · Opsi tidak dikenal. Lihat 'nurza --help'.");
  process.exit(1);
}
note(
  JSON.stringify({
    env: Object.keys(process.env).filter((k) => /^(VSCODE|ELECTRON)_/.test(k)),
    cwd: process.cwd(),
  }),
);
const before = existsSync("total.js") ? readFileSync("total.js", "utf8") : "";
const after = before.replace("a - b", "a + b");
emit({ type: "ready", version: 1, sandbox: true, mode: "ask", undo: [] });
createInterface({ input: process.stdin })
  .on("line", (line) => {
    note(line);
    const m = JSON.parse(line);
    if (m.type === "task") {
      emit({ type: "text", text: "Saya perbaiki `total`." });
      emit({ type: "text_end" });
      emit({
        type: "change",
        name: "total.js",
        action: "edit",
        more: 0,
        before,
        after,
        lines: [
          ["@", "baris 1"],
          ["-", "a - b"],
          ["+", "a + b"],
        ],
      });
      emit({
        type: "ask",
        id: 1,
        question: "Terapkan perubahan ini?",
        always: "semua edit di sesi ini",
      });
    }
    if (m.type === "answer") {
      if (m.choice !== "no") writeFileSync("total.js", after);
      emit({
        type: "done",
        ok: true,
        message: null,
        changed: ["total.js"],
        mode: "ask",
      });
    }
    if (m.type === "undo") {
      writeFileSync("total.js", before);
      emit({ type: "undone", restored: ["total.js"], skipped: [], undo: [] });
    }
  })
  .on("close", () => {
    note("closed");
    process.exit(0);
  });
