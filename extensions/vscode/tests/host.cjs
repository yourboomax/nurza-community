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
  const project = join(testDir, "project");
  const program = join(testDir, "nurza");
  const env = {
    ...process.env,
    NURZA_TEST_RESULT: stamp,
    NURZA_FAKE_LOG: join(testDir, "agent.log"),
  };
  for (const name of Object.keys(env)) {
    if (name.startsWith("VSCODE_") || name === "ELECTRON_RUN_AS_NODE")
      delete env[name];
  }
  try {
    await mkdir(join(data, "User"), { recursive: true });
    await mkdir(join(project, ".vscode"), { recursive: true });
    await writeFile(
      join(project, "total.js"),
      "export const total = (a, b) => a - b;\n",
    );
    // A project setting must not replace the program.
    await writeFile(
      join(project, ".vscode", "settings.json"),
      JSON.stringify({ "nurza.cliPath": join(project, "jahat") }),
    );
    await writeFile(
      program,
      `#!${process.execPath}\nrequire(${JSON.stringify(resolve("tests/fake-cli.cjs"))})`,
      { mode: 0o755 },
    );
    await writeFile(
      join(data, "User", "settings.json"),
      JSON.stringify({
        "nurza.cliPath": program,
        "security.workspace.trust.enabled": false,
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
        project,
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
    assert.equal(report.commands, 10);
    // Closing the window must end the agent. Give it a moment.
    let log = [];
    for (let i = 0; i < 40 && log.at(-1) !== "closed"; i++) {
      log = (await readFile(env.NURZA_FAKE_LOG, "utf8")).trim().split("\n");
      await new Promise((ok) => setTimeout(ok, 100));
    }
    const messages = log.slice(1, -1).map((line) => JSON.parse(line));
    assert.deepEqual(
      messages.map((m) => m.type),
      ["mode", "task", "answer"],
    );
    assert.equal(
      messages[1].text,
      "Perbaiki total\n\n(Berkas aktif di editor: total.js, baris 1–1)",
    );
    assert.deepEqual(JSON.parse(log[0]).env, []);
    assert.equal(log.at(-1), "closed");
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
