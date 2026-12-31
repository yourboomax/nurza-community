import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, lstatSync } from "node:fs";

const read = (path) => readFileSync(path, "utf8");
const config = JSON.parse(read("src-tauri/tauri.conf.json"));
test("Identitas dan versi desktop selaras dengan paket Rust", () => {
  assert.equal(config.productName, "NURZA");
  assert.equal(config.version, JSON.parse(read("package.json")).version);
  assert.equal(
    config.version,
    read("src-tauri/Cargo.toml").match(/^version = "(.+)"$/m)[1],
  );
  assert.equal(config.identifier, "id.ai.nurza.desktop");
  assert.match(read("src-tauri/Cargo.toml"), /^publish = false$/m);
  for (const icon of config.bundle.icon) {
    assert.ok(lstatSync("src-tauri/" + icon).isFile());
  }
});

test("Hanya ruang kode lokal memiliki dua izin IPC. Web tetap terisolasi", () => {
  assert.deepEqual(config.app.windows, []);
  assert.equal(config.build.frontendDist, "../dist");
  assert.equal(config.app.withGlobalTauri, false);
  assert.deepEqual(config.app.security.capabilities, [{
    identifier: "local-workspace",
    local: true,
    windows: ["workspace"],
    permissions: ["allow-subscribe","allow-workspace"]
  }]);
  assert.match(config.app.security.csp, /connect-src ipc: http:\/\/ipc.localhost;/);
  assert.doesNotMatch(config.app.security.csp, /unsafe-eval|unsafe-inline|https:|\*/);
  assert.match(config.app.security.csp, /frame-src 'none'/);
  assert.match(read("src-tauri/src/workspace/mod.rs"), /window.label\(\) != "workspace"/);
  assert.match(config.app.security.csp, /^default-src 'none'/);
  assert.ok(!readdirSync("src-tauri").includes("capabilities"));
  assert.ok(
    !config.plugins && !config.bundle.resources && !config.bundle.externalBin,
  );
  assert.deepEqual(readdirSync("shell").sort(), [
    "index.html",
    "mark.svg",
    "offline.html",
    "shell.css",
  ]);
  for (const file of readdirSync("shell")) {
    assert.ok(lstatSync("shell/" + file).isFile());
    const value = read("shell/" + file);
    assert.doesNotMatch(
      value,
      /<(script|iframe|object|embed)\b|javascript:|@import|https?:\/\/(?:127\.|localhost)|\.env\b|\b(?:provider|API_KEY|Bearer|process\.env)\b/i,
    );
    for (const [, link] of value.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
      assert.ok(
        [
          "shell.css",
          "mark.svg",
          "index.html",
          "https://nurza.ai.id/chat",
        ].includes(link),
      );
    }
  }
});
