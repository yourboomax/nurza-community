const { test } = require("node:test");
const assert = require("node:assert/strict");
const { prepare, Notice } = require("../out/selection");
const { replacement, ensureCurrent } = require("../out/changes");
const { review } = require("../out/review");
const original = "let n = 2;";
const block = "```js\nlet n = 3;\n```";
const preview = prepare("edit", original, "javascript", "Gunakan tiga");
test("Edit requests show the instruction and accept only one complete replacement", () => {
  assert.match(preview.prompt, /Gunakan tiga/);
  assert.match(preview.prompt, /satu blok Markdown/);
  assert.equal(replacement(block, original), "let n = 3;");
  assert.equal(
    replacement("~~~js\r\n  let n = 3;\r\n~~~", original + "\n"),
    "  let n = 3;\n",
  );
  for (const answer of [
    "",
    "explanation",
    block + "\nnotes",
    block + "\n" + block,
    "```diff\n@@ code\n```",
    "```js\nlet n = 2;\n```",
    "```text\n  \n```",
    "```\nabc\u202e\n```",
    "```\n" + "z".repeat(16001) + "\n```",
  ])
    assert.throws(() => replacement(answer, original), Notice);
});
test("A completed edit needs a separate user action. Webview data cannot override code", async () => {
  let changes = 0,
    comparisons = 0,
    last;
  const x = review({
    preview,
    trusted: () => true,
    render: (s) => (last = s),
    close() {},
    send: async () => ({ answer: block }),
    change: {
      before: original,
      async compare(c) {
        comparisons++;
        assert.equal(c, "let n = 3;");
      },
      async apply(c) {
        changes++;
        assert.equal(c, "let n = 3;");
      },
    },
  });
  await x.handle("apply");
  await x.handle("confirm");
  assert.deepEqual(last.proposal, { before: original, after: "let n = 3;" });
  await x.handle({ action: "apply", after: "different" });
  await x.handle("compare");
  assert.equal(comparisons, 1);
  assert.equal(changes, 0);
  await Promise.all([x.handle("apply"), x.handle("apply")]);
  assert.equal(changes, 1);
  assert.match(last.message, /Undo/);
  assert.equal(last.proposal, undefined);
});
test("Expired workspace trust, incomplete output, cancellation and disposal prevent edits", async () => {
  for (const scenario of ["trust", "fail", "stop", "close"]) {
    let trusted = true,
      applied = false;
    const x = review({
      preview,
      trusted: () => trusted,
      render() {},
      close() {},
      send: async () => ({ answer: scenario === "fail" ? "missing" : block }),
      change: {
        before: original,
        async compare() {},
        async apply() {
          applied = true;
        },
      },
    });
    const promise = x.handle("confirm");
    if (scenario === "stop") await x.handle("stop");
    await promise;
    if (scenario === "trust") trusted = false;
    if (scenario === "close") x.dispose();
    await x.handle("apply");
    assert.equal(applied, false);
  }
});
test("A closed, modified or untrusted document is never the target", () => {
  const doc = { version: 2, isClosed: false, getText: () => original };
  assert.doesNotThrow(() => ensureCurrent(doc, 2, original, true));
  for (const args of [
    [doc, 3, original, true],
    [doc, 2, "other", true],
    [doc, 2, original, false],
    [{ ...doc, isClosed: true }, 2, original, true],
  ])
    assert.throws(() => ensureCurrent(...args), Notice);
});

test("Terminal requests cannot supply code or trigger an edit without approval", async () => {
  const { editorLink } = require("../out/changes");
  const pkg = require("../package.json");
  assert.ok(pkg.activationEvents.includes("onUri"));
  const link = {
    scheme: "vscode",
    authority: pkg.publisher + "." + pkg.name,
    path: "/edit",
    query: "",
    fragment: "",
  };
  let approved = false,
    trusted = true,
    asked = 0,
    started = 0;
  const open = editorLink(
    () => trusted,
    async () => {
      asked++;
      return approved;
    },
    async () => {
      started++;
    },
  );
  for (const change of [
    { scheme: "https" },
    { authority: "another.id" },
    { path: "/apply" },
    { path: "/edit/f.rs" },
    { query: "code=x" },
    { fragment: "text" },
  ])
    await open({ ...link, ...change });
  assert.equal(asked, 0);
  await open(link);
  assert.equal(asked, 1);
  assert.equal(started, 0);
  approved = true;
  trusted = false;
  await open(link);
  assert.equal(asked, 1);
  trusted = true;
  await Promise.all([open(link), open(link)]);
  assert.equal(asked, 2);
  assert.equal(started, 1);
  const changed = editorLink(
    () => trusted,
    async () => {
      trusted = false;
      return true;
    },
    async () => {
      started++;
    },
  );
  await changed(link);
  assert.equal(started, 1);
});
