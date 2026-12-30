const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes, randomUUID } = require("node:crypto");
const {
  ask,
  link,
  logout,
  loginMessage,
  readAnswer,
  userMessage,
  session,
} = require("../out/client");
const { prepare, Notice } = require("../out/selection");
const preview = prepare("tests", "const item = 2;", "typescript");
const signal = () => AbortSignal.timeout(5000);
const secret = () => randomBytes(32).toString("base64url");
const id = randomUUID();
const ok = (value = id) =>
  Response.json({
    connected: true,
    expires: new Date(Date.now() + 300000).toISOString(),
    id: value,
  });
function secrets(start) {
  let saved = start;
  return {
    get: async () => saved,
    store: async (k, v) => {
      saved = v;
    },
    delete: async () => {
      saved = undefined;
    },
  };
}
const stream = (chunks) =>
  new Response(
    new ReadableStream({
      start(controller) {
        for (const part of chunks)
          controller.enqueue(
            typeof part === "string" ? Buffer.from(part) : part,
          );
        controller.close();
      },
    }),
    { headers: { "content-type": "text/event-stream; charset=utf-8" } },
  );
const line = (event) => "data: " + JSON.stringify(event) + "\r\n\r\n";
const delta = (text) => line({ type: "delta", text });
const done = line({ type: "done" });
const noop = () => {};
test("SSE dapat dipecah di tengah Unicode dan mengabaikan ping serta data lain", async () => {
  const bytes = Buffer.from(
    ": ping\r\n\r\n" +
      line({ type: "status", text: "abaikan" }) +
      delta("kunci ") +
      delta("🔎 café") +
      done,
  );
  const partial = [];
  const result = await readAnswer(
    stream([...bytes].map((byte) => Uint8Array.of(byte))),
    signal(),
    (text) => partial.push(text),
  );
  assert.equal(result.answer, "kunci 🔎 café");
  assert.deepEqual(partial, ["kunci ", "kunci 🔎 café"]);
});

test("Aliran kosong, terlalu besar, rusak atau terputus tidak dinyatakan selesai", async () => {
  for (const item of [
    done,
    delta("terputus"),
    delta("x".repeat(160001)) + done,
    "data: bukan JSON\n\n",
    line({ type: "delta", text: 322 }) + done,
    ":".repeat(2000001),
  ]) {
    await assert.rejects(readAnswer(stream([item]), signal(), noop), Notice);
  }
  await assert.rejects(
    readAnswer(
      stream([
        line({
          type: "error",
          status: 429,
          code: "limit",
          message: "internal",
        }),
      ]),
      signal(),
      noop,
    ),
    Notice,
  );
  assert.ok(!userMessage(new Error("internal")).includes("internal"));
});

test("Membatalkan pembacaan memutus aliran dan konfirmasi yang dibatalkan tidak memulai jaringan", async () => {
  const c = new AbortController();
  let stopped = false;
  const hanging = new Response(
    new ReadableStream({
      cancel() {
        stopped = true;
      },
    }),
  );
  const pending = readAnswer(hanging, c.signal, noop);
  c.abort();
  await assert.rejects(pending, { name: "AbortError" });
  assert.ok(stopped);
  let sends = 0;
  await assert.rejects(
    ask(preview, secrets(), c.signal, noop, id, () => {
      sends++;
    }),
    { name: "AbortError" },
  );
  assert.equal(sends, 0);
});

test("No login, malformed credential and logout cannot send a selection", async () => {
  let requests = 0;
  for (const vault of [secrets(), secrets("bad")]) {
    await assert.rejects(
      ask(preview, vault, signal(), noop, id, async () => {
        requests++;
      }),
      { message: loginMessage },
    );
  }
  assert.equal(requests, 0);
  const vault = secrets(secret());
  await logout(vault, async (url, init) => {
    assert.equal(init.method, "DELETE");
    assert.equal(url, "https://nurza.ai.id/api/editor/session");
    return Response.json({ ok: true });
  });
  assert.equal(await vault.get(), undefined);
});
test("Expired or revoked session, wrong account, redirect and lost trust all stop before chat", async () => {
  for (const reply of [
    () => new Response("", { status: 401 }),
    () => new Response("", { status: 403 }),
    () =>
      Response.json({
        connected: true,
        expires: new Date(0).toISOString(),
        id,
      }),
    () => ok(randomUUID()),
    () => Response.redirect("https://example.org"),
    () => new Response("<p>demo</p>"),
    () => ok(),
  ]) {
    const vault = secrets(secret());
    let called = 0;
    await assert.rejects(
      ask(
        preview,
        vault,
        signal(),
        noop,
        id,
        async (url, init) => {
          assert.equal(url, "https://nurza.ai.id/api/editor/session");
          assert.equal(init.redirect, "error");
          assert.equal(init.body, undefined);
          called++;
          return reply();
        },
        () => false,
      ),
    );
    assert.equal(called, 1);
  }
});
test("The device code is single-purpose. Only a scoped grant reaches the vault and no cookie is sent", async () => {
  const device = secret(),
    token = secret(),
    vault = secrets();
  let shown = 0,
    polls = 0,
    turns = 0;
  async function network(url, init) {
    assert.equal(init.headers.Cookie, undefined);
    assert.equal(init.credentials, "omit");
    assert.equal(init.redirect, "error");
    assert.ok(url.startsWith("https://nurza.ai.id/api/editor/"));
    if (url.endsWith("/start"))
      return Response.json({ device, code: "ABCD2345" });
    if (url.endsWith("/claim")) {
      assert.deepEqual(JSON.parse(init.body), { device });
      polls++;
      if (polls === 1) return Response.json({ state: "pending" });
      return Response.json({ state: "connected", token });
    }
    assert.equal(init.headers.Authorization, "Bearer " + token);
    if (url.endsWith("/session")) return ok();
    assert.ok(url.endsWith("/chat"));
    turns++;
    assert.deepEqual(JSON.parse(init.body), {
      prompt: preview.prompt,
      mode: "coding",
      level: "default",
      temporary: true,
      newConversation: true,
      history: [],
      attachments: [],
    });
    return stream([delta("Verified"), done]);
  }
  const ref = await link(
    vault,
    async (code) => {
      assert.equal(code, "ABCD-2345");
      shown++;
      return true;
    },
    signal(),
    network,
    async () => {},
  );
  assert.equal(shown, 1);
  assert.equal(polls, 2);
  assert.equal(await vault.get(), token);
  assert.equal(await session(vault, signal(), network), id);
  assert.equal(turns, 0);
  assert.equal(
    (await ask(preview, vault, signal(), noop, ref, network)).answer,
    "Verified",
  );
  assert.equal(turns, 1);
});
test("Cancel before pairing and a failed credential store leave no usable login", async () => {
  const vault = secrets();
  let claims = 0,
    revokes = 0;
  const network = async (url, init) => {
    if (url.endsWith("/start"))
      return Response.json({ device: secret(), code: "ABCD2345" });
    if (url.endsWith("/claim")) {
      claims++;
      return Response.json({ state: "connected", token: secret() });
    }
    if (init.method === "DELETE") revokes++;
    return Response.json({ ok: true });
  };
  await assert.rejects(
    link(
      vault,
      async () => false,
      signal(),
      network,
      async () => {},
    ),
    { name: "AbortError" },
  );
  assert.equal(claims, 0);
  vault.store = async () => {
    throw Error("not available");
  };
  await assert.rejects(
    link(
      vault,
      async () => true,
      signal(),
      network,
      async () => {},
    ),
  );
  assert.equal(claims, 1);
  assert.equal(revokes, 1);
  assert.equal(await vault.get(), undefined);
});
test("A failed logout clears local access and explains how to revoke it on the web", async () => {
  const vault = secrets(secret());
  await assert.rejects(
    logout(vault, async () => {
      throw new Error("offline");
    }),
    /Pengaturan/,
  );
  assert.equal(await vault.get(), undefined);
});

test("Project metadata and the community command point to the same public client repository", () => {
  const { community, home } = require("../out/client");
  const pkg = require("../package.json");
  assert.equal(community, "https://github.com/yourboomax/nurza-community");
  assert.equal(pkg.repository.url, community + ".git");
  assert.equal(pkg.homepage, community + "/tree/main/extensions/vscode");
  assert.equal(pkg.bugs.url, community + "/issues");
  assert.equal(home, "https://nurza.ai.id/chat");
});

test("VS Code never adopts a grant labeled for another client", async () => {
  const state = await ok().json();
  const current = secrets(secret());
  assert.equal(
    await session(current, signal(), async () =>
      Response.json({ ...state, client: "vscode" }),
    ),
    id,
  );
  await assert.rejects(
    session(current, signal(), async () =>
      Response.json({ ...state, client: "cli" }),
    ),
    (error) => error.message === loginMessage,
  );
  assert.equal(await current.get(), undefined);
});
