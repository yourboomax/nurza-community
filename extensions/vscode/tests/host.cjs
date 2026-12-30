const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { mkdtemp, mkdir, writeFile, readFile, rm } = require("node:fs/promises");
const { join, resolve } = require("node:path");
const { tmpdir } = require("node:os");
const assert = require("node:assert/strict");

async function testHost() {
  const testDir = await mkdtemp(join(tmpdir(), "nurza-editor-"));
  const data = join(testDir, "user-data");
  const stamp = join(testDir, "result");
  const executable =
    process.env.NURZA_TEST_CODE ||
    (process.platform === "darwin"
      ? "/Applications/Visual Studio Code.app/Contents/MacOS/Code"
      : "code");
  const env = { ...process.env, NURZA_TEST_RESULT: stamp };
  for (const name of Object.keys(env)) {
    if (name.startsWith("VSCODE_") || name === "ELECTRON_RUN_AS_NODE")
      delete env[name];
  }
  try {
    await mkdir(join(data, "User"), { recursive: true });
    await writeFile(
      join(data, "User", "settings.json"),
      JSON.stringify({
        "telemetry.telemetryLevel": "off",
        "update.mode": "none",
        "workbench.startupEditor": "none",
        "extensions.autoUpdate": false,
        "extensions.autoCheckUpdates": false,
        "workbench.enableExperiments": false,
      }),
    );
    const child = spawn(
      executable,
      [
        "--user-data-dir=" + data,
        "--extensions-dir=" + join(testDir, "ext"),
        "--extensionDevelopmentPath=" + resolve("."),
        "--extensionTestsPath=" + resolve("tests/inside-host.cjs"),
        "--disable-extensions",
        "--skip-welcome",
        "--skip-release-notes",
        "--disable-updates",
        "--disable-telemetry",
        "--disable-gpu",
        "--log",
        "error",
        "--wait",
      ],
      { env, stdio: "inherit", timeout: 80000 },
    );
    const [code, signal] = await once(child, "exit");
    assert.equal(code, 0, "Extension Host berhenti " + (signal || code));
    const report = JSON.parse(await readFile(stamp, "utf8"));
    assert.equal(report.panels, 3);
    assert.equal(report.commands, 9);
    console.log(
      "Lulus di VS Code",
      report.version,
      "dengan",
      report.commands,
      "perintah dan",
      report.panels,
      "pratinjau.",
    );
  } finally {
    await rm(testDir, { recursive: true, force: true, maxRetries: 3 });
  }
}
testHost().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
