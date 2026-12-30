const assert = require("node:assert/strict");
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

exports.run = async () => {
  assert.equal(vscode.workspace.isTrusted, true);
  const ext = vscode.extensions.getExtension("yourboomax.nurza");
  assert.ok(ext);
  await ext.activate();
  assert.ok(ext.isActive);
  const commands = (await vscode.commands.getCommands(true)).filter((id) =>
    id.startsWith("nurza."),
  );
  assert.deepEqual(commands.sort(), [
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
  await change.apply(newer, () => true);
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
