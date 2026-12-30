// The real panel logic and CLI process with a small stand-in for the editor.
// Runs without opening a window.
const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  realpathSync,
  rmSync,
} = require("node:fs");
const { join, basename } = require("node:path");
const { tmpdir } = require("node:os");

const uri = (path, scheme = "file") => ({
  scheme,
  path,
  fsPath: path,
  toString: () => scheme + "://" + path,
});
function editor(t) {
  const base = realpathSync(mkdtempSync(join(tmpdir(), "nurza-view-")));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const root = join(base, "toko"),
    log = join(base, "log"),
    program = join(base, "nurza");
  mkdirSync(root);
  writeFileSync(join(root, "total.js"), "a - b");
  writeFileSync(
    program,
    `#!${process.execPath}\nrequire(${JSON.stringify(join(__dirname, "fake-cli.cjs"))})`,
    { mode: 0o755 },
  );
  process.env.NURZA_FAKE_LOG = log;
  t.after(() => delete process.env.NURZA_FAKE_LOG);
  const folder = { uri: uri(root), name: "toko" };
  const listeners = {},
    on = (name) => (f) => ((listeners[name] = f), { dispose() {} });
  const seen = [],
    compared = [],
    answers = [];
  const document = {
    uri: uri(join(root, "total.js")),
    isDirty: false,
    save: async () => ((document.isDirty = false), true),
  };
  let provider,
    waiting = [];
  const vscode = {
    ViewColumn: { One: 1 },
    Disposable: class {
      constructor(f) {
        this.dispose = f;
      }
    },
    Uri: { joinPath: (u, ...p) => uri(join(u.fsPath, ...p)), parse: (s) => s },
    env: { openExternal: async () => true },
    commands: { registerCommand: () => ({ dispose() {} }) },
    workspace: {
      isTrusted: true,
      workspaceFolders: [folder],
      textDocuments: [document],
      getWorkspaceFolder: (u) =>
        u.fsPath.startsWith(root) ? folder : undefined,
      getConfiguration: () => ({
        inspect: () => ({ globalValue: program, workspaceValue: "/jahat" }),
      }),
      onDidChangeWorkspaceFolders: on("folders"),
    },
    window: {
      activeTextEditor: {
        document,
        selection: { start: { line: 0 }, end: { line: 2 }, isEmpty: false },
      },
      registerWebviewViewProvider: (_, p) => ((provider = p), { dispose() {} }),
      onDidChangeActiveTextEditor: on("active"),
      onDidChangeTextEditorSelection: on("selection"),
      showWarningMessage: async (_, options, action) =>
        answers.length ? answers.shift() : action,
      showInformationMessage: async () => undefined,
    },
  };
  const load = Module._load;
  Module._load = function (name, ...rest) {
    return name === "vscode" ? vscode : load.call(this, name, ...rest);
  };
  t.after(() => (Module._load = load));
  delete require.cache[require.resolve("../out/agent")];
  const { agentView } = require("../out/agent");
  const context = { subscriptions: [] };
  agentView(context, (name) => ({
    open: async (b, a) => compared.push([name, b, a]),
    dispose() {},
  }));
  const open = () => {
    let receive, dispose;
    const view = {
      webview: {
        onDidReceiveMessage: (f) => ((receive = f), { dispose() {} }),
        postMessage: async (m) => {
          seen.push(m);
          waiting = waiting.filter((w) => !w(m));
        },
      },
      onDidDispose: (f) => (dispose = f),
    };
    provider.resolveWebviewView(view);
    return { view, say: (m) => receive(m), close: () => dispose() };
  };
  const until = (match) =>
    new Promise((ok, fail) => {
      const timer = setTimeout(
        () =>
          fail(
            Error("Tidak muncul. " + JSON.stringify(seen.map((m) => m.type))),
          ),
        8000,
      );
      waiting.push((m) => match(m) && (clearTimeout(timer), ok(m), true));
    });
  const received = () =>
    readFileSync(log, "utf8")
      .trim()
      .split("\n")
      .slice(1)
      .map((l) => (l === "closed" ? l : JSON.parse(l)));
  const closed = async () => {
    for (let i = 0; i < 100 && received().at(-1) !== "closed"; i++)
      await new Promise((ok) => setTimeout(ok, 20));
    assert.equal(received().at(-1), "closed");
  };
  t.after(() => context.subscriptions.forEach((d) => d.dispose()));
  return {
    open,
    until,
    seen,
    compared,
    answers,
    received,
    closed,
    document,
    root,
    vscode,
    listeners,
  };
}
const type = (name) => (m) => m.type === name;
const unix = { skip: process.platform === "win32" };

test("Tugas, izin, diff dan Undo berjalan berurutan", unix, async (t) => {
  const e = editor(t),
    page = e.open();
  page.say({ type: "ready" });
  assert.equal(e.seen.at(-1).file, "total.js, baris 1–3");
  const asked = e.until(type("ask")),
    changed = e.until(type("change"));
  page.say({ type: "task", text: "Perbaiki", file: true });
  page.say({ type: "task", text: "Dua kali klik", file: true });
  const change = await changed,
    ask = await asked;
  assert.ok(!("before" in change));
  assert.equal(page.view.badge.value, 1);
  const done = e.until(type("done"));
  page.say({ type: "answer", id: 99, choice: "yes" });
  page.say({ type: "answer", id: ask.id, choice: "yes" });
  page.say({ type: "answer", id: ask.id, choice: "no" });
  await done;
  page.say({ type: "compare", id: change.id });
  assert.deepEqual(e.compared, [["total.js", "a - b", "a + b"]]);
  assert.equal(readFileSync(join(e.root, "total.js"), "utf8"), "a + b");
  const undone = e.until(type("undone"));
  page.say({ type: "undo" });
  await undone;
  assert.equal(readFileSync(join(e.root, "total.js"), "utf8"), "a - b");
  page.close();
  await e.closed();
  const list = e.received();
  assert.deepEqual(
    list.map((m) => m.type ?? m),
    ["mode", "task", "answer", "undo", "closed"],
  );
  assert.equal(
    list[1].text,
    "Perbaiki\n\n(Berkas aktif di editor: total.js, baris 1–3)",
  );
});

test(
  "Panel yang dibuat ulang tetap bisa bekerja dan agen lama berhenti",
  unix,
  async (t) => {
    const e = editor(t),
      first = e.open();
    first.say({ type: "ready" });
    const asked = e.until(type("ask"));
    first.say({ type: "task", text: "Satu", file: false });
    await asked;
    // VS Code may create the new page before it disposes the old one.
    const second = e.open();
    first.close();
    second.say({ type: "ready" });
    assert.equal(
      e.seen.filter(type("state")).at(-1).busy,
      false,
      "The new page must be usable",
    );
    await e.closed();
    const again = e.until(type("ask"));
    second.say({ type: "task", text: "Dua", file: false });
    await again;
  },
);

test(
  "Suntingan belum disimpan ditanyakan dulu dan tugas tidak hilang",
  unix,
  async (t) => {
    const e = editor(t),
      page = e.open();
    e.document.isDirty = true;
    e.answers.push(undefined);
    const restored = e.until(type("restore"));
    page.say({ type: "task", text: "Perbaiki", file: true });
    assert.equal((await restored).text, "Perbaiki");
    assert.equal(e.document.isDirty, true);
    const asked = e.until(type("ask"));
    page.say({ type: "task", text: "Perbaiki", file: true });
    await asked;
    assert.equal(e.document.isDirty, false);
  },
);
