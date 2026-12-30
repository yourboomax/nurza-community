const test = require("node:test");
const assert = require("node:assert/strict");
const {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  symlinkSync,
  realpathSync,
  readFileSync,
  rmSync,
} = require("node:fs");
const { join } = require("node:path");
const { tmpdir } = require("node:os");
const { locate, signOut, start, missing, outdated } = require("../out/runner");

const unix = { skip: process.platform === "win32" };
function place(t) {
  const base = realpathSync(mkdtempSync(join(tmpdir(), "nurza-runner-")));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const home = join(base, "home"),
    project = join(base, "project");
  mkdirSync(join(home, ".local/bin"), { recursive: true });
  mkdirSync(join(project, "bin"), { recursive: true });
  const program = (path, body) => {
    writeFileSync(path, body, { mode: 0o755 });
    return path;
  };
  return { base, home, project, program };
}
const script = (body) => `#!${process.execPath}\n${body}`;

test("CLI hanya diambil dari luar proyek", unix, (t) => {
  const { base, home, project, program } = place(t);
  assert.throws(() => locate("", [project], home, true), { message: missing });
  const good = program(join(home, ".local/bin/nurza"), "x");
  assert.equal(locate("", [project], home), good);
  const planted = program(join(project, "bin/nurza"), "x");
  assert.throws(
    () => locate(planted, [project], home),
    /di dalam folder proyek/,
  );
  assert.throws(() => locate("bin/nurza", [project], home), /jalur lengkap/);
  const link = join(base, "nurza-link");
  symlinkSync(planted, link);
  assert.throws(() => locate(link, [project], home), /di dalam folder proyek/);
  writeFileSync(join(base, "data"), "x", { mode: 0o644 });
  assert.throws(() => locate(join(base, "data"), [project], home), {
    message: missing,
  });
});

const run = (program, folder, act = () => {}) =>
  new Promise((resolve) => {
    const events = [];
    const session = start(
      program,
      folder,
      (event) => {
        events.push(event);
        act(event, session);
      },
      (problem) => resolve({ events, problem }),
    );
  });

test(
  "Pesan diteruskan per baris dan lingkungan editor tidak ikut",
  unix,
  async (t) => {
    const { base, project, program } = place(t);
    const log = join(base, "log");
    process.env.NURZA_FAKE_LOG = log;
    process.env.VSCODE_SAMPLE = "1";
    t.after(() => {
      delete process.env.NURZA_FAKE_LOG;
      delete process.env.VSCODE_SAMPLE;
    });
    writeFileSync(join(project, "total.js"), "a - b");
    const cli = program(
      join(base, "nurza"),
      script(`require(${JSON.stringify(join(__dirname, "fake-cli.cjs"))})`),
    );
    const { events, problem } = await run(cli, project, (event, session) => {
      if (event.type === "ready")
        session.send({ type: "task", text: "baris\nbaru" });
      if (event.type === "ask")
        session.send({ type: "answer", id: event.id, choice: "yes" });
      if (event.type === "done") session.end();
    });
    assert.equal(problem, undefined);
    assert.deepEqual(
      events.map((e) => e.type),
      ["ready", "text", "text_end", "change", "ask", "done"],
    );
    assert.equal(readFileSync(join(project, "total.js"), "utf8"), "a + b");
    const lines = readFileSync(log, "utf8").trim().split("\n");
    assert.deepEqual(JSON.parse(lines[0]), { env: [], cwd: project });
    assert.equal(JSON.parse(lines[1]).text, "baris\nbaru");
    assert.equal(lines.at(-1), "closed");
  },
);

test(
  "CLI lama, balasan asing dan versi lain dijelaskan tanpa diteruskan",
  unix,
  async (t) => {
    const { base, project, program } = place(t);
    const say = (name, body) =>
      run(program(join(base, name), script(body)), project);
    assert.equal(
      (
        await say(
          "old",
          `console.error("NURZA · Opsi tidak dikenal.");process.exit(1)`,
        )
      ).problem,
      outdated,
    );
    const next = await say(
      "next",
      `console.log('{"type":"ready","version":2}');setInterval(()=>{},1e3);process.stdin.resume().on("end",()=>process.exit())`,
    );
    assert.equal(next.problem, outdated);
    assert.deepEqual(next.events, []);
    const odd = await say(
      "odd",
      `console.log("halo");process.stdin.resume().on("end",()=>process.exit())`,
    );
    assert.match(odd.problem, /tidak dikenal/);
    assert.match((await say("crash", "process.exit(3)")).problem, /berhenti/);
    assert.match(
      (await run(join(base, "none"), project)).problem,
      /tidak dapat dijalankan/,
    );
  },
);

test("Keluar dari CLI melaporkan hasilnya", unix, async (t) => {
  const { base, program } = place(t);
  const leave = (body) => signOut(program(join(base, "leave"), script(body)));
  assert.equal(
    await leave(`process.exit(process.argv[2] === "logout" ? 0 : 1)`),
    true,
  );
  assert.equal(await leave("process.exit(1)"), false);
});
