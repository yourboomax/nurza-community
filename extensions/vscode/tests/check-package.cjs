const assert = require("node:assert/strict");
const { resolve } = require("node:path");
const { readFileSync } = require("node:fs");
const yauzl = require("yauzl");
const pkg = require("../package.json");
const names = [
  "[Content_Types].xml",
  "extension.vsixmanifest",
  "extension/package.json",
  "extension/readme.md",
  "extension/changelog.md",
  "extension/LICENSE.txt",
  "extension/media/nurza.png",
  "extension/media/agent.svg",
  "extension/out/agent.js",
  "extension/out/agentPanel.js",
  "extension/out/runner.js",
  "extension/out/extension.js",
  "extension/out/client.js",
  "extension/out/editor.js",
  "extension/out/changes.js",
  "extension/out/panel.js",
  "extension/out/review.js",
  "extension/out/selection.js",
].sort();
const actual = [];
const file = resolve("../../artifacts/NURZA.vsix");
yauzl.open(file, { lazyEntries: true }, (error, zip) => {
  if (error) throw error;
  zip.on("error", (e) => {
    throw e;
  });
  zip.on("entry", (entry) => {
    const path = entry.fileName;
    assert.ok(names.includes(path), "Berkas di luar daftar paket " + path);
    actual.push(path);
    assert.ok(entry.uncompressedSize < 200000);
    zip.openReadStream(entry, (err, stream) => {
      if (err) throw err;
      const chunks = [];
      stream.on("data", (chunk) => chunks.push(chunk));
      stream.on("end", () => {
        const bytes = Buffer.concat(chunks);
        const text = bytes.toString("utf8");
        if (path.endsWith(".js")) {
          assert.deepEqual(
            bytes,
            readFileSync(path.slice("extension/".length)),
          );
          assert.doesNotMatch(
            text,
            /sourceMappingURL|127\.0\.0\.1|localhost|server\/|\.env\.local|[A-Z_]+_(?:TOKEN|PASSWORD|API_KEY)|vscode\.workspace\.fs/,
          );
          // Only one module may start a program, and only the NURZA CLI.
          if (path !== "extension/out/runner.js")
            assert.doesNotMatch(text, /process\.env|child_process/);
        }
        if (path === "extension/package.json") {
          const bundled = JSON.parse(text);
          assert.equal(bundled.version, pkg.version);
          assert.equal(bundled.private, true);
          assert.equal(
            bundled.repository.url,
            "https://github.com/yourboomax/nurza-community.git",
          );
          assert.equal(bundled.repository.directory, "extensions/vscode");
          assert.ok(
            bundled.contributes.commands.some(
              (entry) => entry.command === "nurza.community",
            ),
          );
          // A workspace must not choose the program that guards it.
          assert.equal(
            bundled.contributes.configuration.properties["nurza.cliPath"].scope,
            "machine",
          );
          assert.equal(
            bundled.capabilities.untrustedWorkspaces.supported,
            false,
          );
        }
        zip.readEntry();
      });
    });
  });
  zip.on("end", () => {
    assert.deepEqual(actual.sort(), names);
    console.log(
      actual.length +
        " berkas VSIX sesuai daftar. Isi JavaScript sama dengan hasil kompilasi.",
    );
  });
  zip.readEntry();
});
