const assert = require("node:assert/strict");
const { existsSync, readFileSync } = require("node:fs");
const { writeFile } = require("node:fs/promises");
const { setTimeout: delay } = require("node:timers/promises");
const vscode = require("vscode");

async function findPanel() {
  for (let i = 0; i < 80; i++) {
    const tab = vscode.window.tabGroups.all
      .flatMap((group) => group.tabs)
      .find(
        (tab) =>
          tab.label === "NURZA" && tab.input instanceof vscode.TabInputWebview,
      );
    if (tab) return tab;
    await delay(100);
  }
  assert.fail("Panel pratinjau NURZA belum muncul.");
}

// The real view provider with a page that acts as the user.
async function agentTask() {
  const panel = require("../out/agentPanel");
  const original = panel.agentHtml;
  panel.agentHtml = () => `<script>
    const host = acquireVsCodeApi();
    let active = false, sent = false;
    addEventListener("message", ({data: m}) => {
      if (m.type === "active" && m.file && !sent) { sent = true; host.postMessage({type:"task", text:"Perbaiki total", file:true}); }
      if (m.type === "ask") {
        host.postMessage({type:"answer", id:99, choice:"yes"});
        host.postMessage({type:"answer", id:m.id, choice:"yes"});
        host.postMessage({type:"answer", id:m.id, choice:"no"});
      }
      if (m.type === "change") active = m;
      if (m.type === "done" && !("before" in active)) host.postMessage({type:"compare", id:active.id});
    });
    host.postMessage({type:"ready"});
  </script>`;
  const root = vscode.workspace.workspaceFolders[0].uri;
  const file = vscode.Uri.joinPath(root, "total.js");
  const editor = await vscode.window.showTextDocument(file);
  editor.selection = new vscode.Selection(0, 0, 0, 6);
  await vscode.commands.executeCommand("nurza.agent");
  let diff;
  for (let i = 0; i < 100 && !diff; i++) {
    await delay(100);
    diff = vscode.window.tabGroups.all
      .flatMap((g) => g.tabs)
      .find(
        (t) =>
          t.input instanceof vscode.TabInputTextDiff &&
          t.label.includes("total.js"),
      );
  }
  if (!diff) {
    const log = process.env.NURZA_FAKE_LOG;
    const tabs = vscode.window.tabGroups.all.flatMap((g) => g.tabs);
    assert.fail(
      "Agent comparison must open. " +
        JSON.stringify({
          tabs: tabs.map((t) => t.label),
          active: vscode.window.activeTextEditor?.document.uri.path,
          cli: existsSync(log) ? readFileSync(log, "utf8") : "not started",
        }),
    );
  }
  const after = await vscode.workspace.openTextDocument(diff.input.modified);
  assert.match(after.getText(), /a \+ b/);
  assert.equal(after.languageId, "javascript");
  const saved = await vscode.workspace.fs.readFile(file);
  assert.match(Buffer.from(saved).toString(), /a \+ b/);
  await vscode.window.tabGroups.close(diff);
  panel.agentHtml = original;
}

exports.run = async () => {
  assert.equal(vscode.workspace.isTrusted, true);
  const ext = vscode.extensions.getExtension("yourboomax.nurza");
  assert.ok(ext);
  // Exercise the actual provider registered by activation, without handling a real OS link.
  const actions = require("../out/editor");
  const install = actions.comparisons;
  let pair;
  actions.comparisons = (context) => {
    const create = install(context);
    pair = create();
    return create;
  };
  await ext.activate();
  actions.comparisons = install;
  assert.ok(ext.isActive);
  // VS Code adds its own nurza.agentView.* commands for the panel.
  const commands = (await vscode.commands.getCommands(true)).filter(
    (id) => id.startsWith("nurza.") && !id.startsWith("nurza.agentView."),
  );
  assert.deepEqual(commands.sort(), [
    "nurza.agent",
    "nurza.ask",
    "nurza.community",
    "nurza.edit",
    "nurza.explain",
    "nurza.open",
    "nurza.review",
    "nurza.signIn",
    "nurza.signOut",
    "nurza.tests",
  ]);
  await agentTask();
  // Stub only the authentication check in this isolated host. No request may be sent.
  const client = require("../out/client");
  const original = client.session;
  let checked = 0;
  client.session = async () => {
    checked++;
    return "demo-profile";
  };
  client.ask = async () => assert.fail("Selection sent without confirmation");
  const source = "const first = 3;\nconst second = first + 4;\n";
  const doc = await vscode.workspace.openTextDocument({
    content: source,
    language: "javascript",
  });
  let panels = 0;
  for (const command of ["nurza.explain", "nurza.review", "nurza.tests"]) {
    const editor = await vscode.window.showTextDocument(
      doc,
      vscode.ViewColumn.One,
    );
    editor.selection = new vscode.Selection(1, 0, 1, doc.lineAt(1).text.length);
    await vscode.commands.executeCommand(command);
    const panel = await findPanel();
    assert.ok(panel.input.viewType.includes("nurza.review"));
    // Close without giving consent. The selected document stays unchanged.
    await vscode.window.tabGroups.close(panel);
    assert.equal(doc.getText(), source);
    panels++;
  }
  assert.equal(checked, 3);
  // Exercise the real TextEditor transaction on an unsaved synthetic document.
  const { capture } = require("../out/editor");
  const editor = await vscode.window.showTextDocument(
    doc,
    vscode.ViewColumn.One,
  );
  const line = doc.lineAt(1);
  editor.selection = new vscode.Selection(line.range.start, line.range.end);
  const change = capture(editor);
  const newer = "const second = first + 9;";
  await pair.open(line.text, newer, doc.languageId, vscode.ViewColumn.One);
  const diff = vscode.window.tabGroups.all
    .flatMap((group) => group.tabs)
    .find(
      (tab) =>
        tab.input instanceof vscode.TabInputTextDiff &&
        tab.input.original.scheme === "nurza-change",
    );
  assert.ok(diff, "Native selection comparison must open");
  assert.equal(
    (await vscode.workspace.openTextDocument(diff.input.original)).getText(),
    line.text,
  );
  assert.equal(
    (await vscode.workspace.openTextDocument(diff.input.modified)).getText(),
    newer,
  );
  assert.equal(doc.getText(), source);
  await change.apply(newer, () => true);
  pair.dispose();
  const diffOpen = () =>
    vscode.window.tabGroups.all.some((group) =>
      group.tabs.some(
        (tab) =>
          tab.input instanceof vscode.TabInputTextDiff &&
          tab.input.original.toString() === diff.input.original.toString(),
      ),
    );
  for (let i = 0; i < 60 && diffOpen(); i++) await delay(50);
  assert.ok(!diffOpen(), "Discard the temporary diff when its panel closes");
  assert.ok(!doc.isClosed);
  assert.equal(doc.getText(), source.replace("first + 4", "first + 9"));
  await assert.rejects(() => change.apply("ignored", () => true), /berubah/);
  await vscode.commands.executeCommand("undo");
  assert.equal(doc.getText(), source);
  await assert.rejects(() => change.apply("ignored", () => true), /berubah/);
  assert.equal(doc.getText(), source);
  client.session = original;
  await writeFile(
    process.env.NURZA_TEST_RESULT,
    JSON.stringify({
      commands: commands.length,
      panels,
      version: vscode.version,
    }),
    { flag: "wx" },
  );
};
