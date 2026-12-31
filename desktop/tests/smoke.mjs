import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { access } from "node:fs/promises";
import assert from "node:assert/strict";

const root = fileURLToPath(new URL("../../", import.meta.url));
await access(resolve(root, "dist/index.html"));
const { target_directory } = JSON.parse(
  execFileSync(
    "cargo",
    [
      "metadata",
      "--no-deps",
      "--locked",
      "--format-version",
      "1",
      "--manifest-path",
      "src-tauri/Cargo.toml",
    ],
    { encoding: "utf8" },
  ),
);
const exe = resolve(
  target_directory,
  "debug",
  process.platform === "win32" ? "nurza.exe" : "nurza",
);

async function verify(flag, expected) {
  const app = spawn(exe, [flag], {
    stdio: ["ignore", "pipe", "inherit"],
    timeout: 24000,
    killSignal: "SIGKILL",
  });
  let result = "";
  app.stdout.setEncoding("utf8").on("data", (text) => (result += text));
  const [code, signal] = await once(app, "close");
  const failed = result.match(/^NURZA_WORKSPACE_FAILED_([0-9]+)$/m);
  if (failed) throw Error("Uji ruang kode gagal pada langkah " + failed[1]);
  assert.equal(code, 0, "Aplikasi berhenti " + (signal || code) + " " + flag);
  assert.ok(
    result.trim().split(/\r?\n/).includes(expected),
    "Tampilan belum siap " + flag,
  );
  console.log("Lulus", expected);
}

await verify("--smoke-workspace", "NURZA_WORKSPACE_READY");
await verify("--smoke-offline", "NURZA_OFFLINE_READY");
const fixture = spawn(process.execPath, ["sandbox/start.mjs"], {
  cwd: root,
  stdio: ["ignore", "ignore", "inherit"],
});
const done = once(fixture, "exit");
const stop = () => {
  if (fixture.exitCode === null) fixture.kill();
};
process.once("exit", stop);
try {
  for (let i = 0; i < 100; i++) {
    if (fixture.exitCode !== null)
      throw Error("Simulasi gagal. Periksa port uji.");
    const ready = await fetch("http://127.0.0.1:4185/api/health", {
      signal: AbortSignal.timeout(500),
      redirect: "error",
    })
      .then((r) => r.json())
      .catch(() => null);
    if (ready?.ok) break;
    if (i === 99) throw Error("Simulasi belum siap.");
    await delay(200);
  }
  await verify("--smoke", "NURZA_CHAT_READY");
} finally {
  stop();
  await done;
  process.removeListener("exit", stop);
}
