// Test the extension's account contract with synthetic replies only.
const assert = require("node:assert/strict");
const { randomBytes, randomUUID } = require("node:crypto");
const { ask, link, logout, loginMessage } = require("../out/client");
const { prepare } = require("../out/selection");

async function run() {
  const id = randomUUID(),
    device = randomBytes(32).toString("base64url");
  const token = randomBytes(32).toString("base64url");
  let approved = false,
    live = false,
    saved,
    turns = 0;
  const vault = {
    get: async () => saved,
    store: async (_, v) => {
      saved = v;
    },
    delete: async () => {
      saved = undefined;
    },
  };
  const transport = async (value, request) => {
    const url = new URL(value);
    assert.equal(url.origin, "https://nurza.ai.id");
    assert.equal(request.credentials, "omit");
    assert.equal(request.headers.Cookie, undefined);
    if (url.pathname === "/api/editor/start")
      return Response.json({ device, code: "TEST2345", seconds: 300 });
    if (url.pathname === "/api/editor/claim") {
      assert.equal(JSON.parse(request.body).device, device);
      if (!approved) return Response.json({ state: "pending" });
      live = true;
      return Response.json({ state: "connected", token });
    }
    if (!live || request.headers.Authorization !== "Bearer " + token)
      return Response.json({}, { status: 401 });
    if (url.pathname === "/api/editor/session") {
      if (request.method === "DELETE") {
        live = false;
        return Response.json({ ok: true });
      }
      return Response.json({
        connected: true,
        id,
        expires: new Date(Date.now() + 300000).toISOString(),
      });
    }
    assert.equal(url.pathname, "/api/editor/chat");
    const turn = JSON.parse(request.body);
    assert.equal(turn.mode, "coding");
    assert.equal(turn.temporary, true);
    assert.deepEqual(turn.history, []);
    assert.deepEqual(turn.attachments, []);
    assert.ok(turn.prompt.includes("const count = 4;"));
    turns++;
    return new Response(
      'data: {"type":"delta","text":"Demo"}\n\ndata: {"type":"done"}\n\n',
      { headers: { "Content-Type": "text/event-stream" } },
    );
  };
  const prompt = prepare("explain", "const count = 4;", "typescript");
  const send = () =>
    ask(prompt, vault, AbortSignal.timeout(4000), () => {}, id, transport);
  await assert.rejects(send(), { message: loginMessage });
  const connected = await link(
    vault,
    async (code) => {
      assert.equal(code, "TEST-2345");
      approved = true;
      return true;
    },
    AbortSignal.timeout(4000),
    transport,
    async () => {},
  );
  assert.equal(connected, id);
  assert.equal(turns, 0);
  assert.equal((await send()).answer, "Demo");
  await logout(vault, transport);
  assert.equal(saved, undefined);
  saved = token;
  await assert.rejects(send(), { message: loginMessage });
  assert.equal(turns, 1);
  console.log(
    "PASS · account required, confirmed selection sent once, revoked session denied.",
  );
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
