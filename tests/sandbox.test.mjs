import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { sandbox } from "../sandbox/api.mjs";
import { library } from "../sandbox/library.mjs";
import {
  accountBytes,
  storageProblem,
  documentBytes,
} from "../shared/storage.ts";

async function open(t) {
  const local = sandbox();
  const server = createServer((req, res) =>
    local(req, res, () => {
      res.writeHead(404);
      res.end();
    }),
  );
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const origin = "http://127.0.0.1:" + server.address().port;
  return () => {
    let cookie = "";
    return async (path, data, extra = {}) => {
      const response = await fetch(origin + "/api/" + path, {
        method: data ? "POST" : "GET",
        body: data ? JSON.stringify(data) : undefined,
        headers: {
          "X-Nurza": "chat",
          Origin: origin,
          Cookie: cookie,
          ...extra,
        },
      });
      cookie = response.headers.get("set-cookie")?.split(";")[0] ?? cookie;
      return response;
    };
  };
}

test("Two demo sessions never share a login or confirmation code", async (t) => {
  const browser = await open(t);
  const a = browser(),
    b = browser();
  const ticket = await (
    await a("auth/request", { name: "Demo", email: "demo@example.com" })
  ).json();
  const token = ticket.previewLink.split("#")[1];
  assert.equal((await b("auth/confirm", { token })).status, 422);
  const data = await (await a("auth/confirm", { token })).json();
  assert.equal(data.account.email, "demo@example.com");
  assert.equal((await a("auth/confirm", { token })).status, 422);
  assert.equal((await (await b("session")).json()).account, null);
  assert.equal((await a("account/files")).status, 401);
  assert.equal(
    (
      await a("account/files", undefined, {
        "X-Nurza-Account": data.account.id,
      })
    ).status,
    200,
  );
});
test("The sandbox rejects cross-origin requests and real addresses", async (t) => {
  const call = (await open(t))();
  assert.equal(
    (await call("chat", { prompt: "demo" }, { Origin: "https://example.org" }))
      .status,
    403,
  );
  assert.equal(
    (await call("auth/request", { email: "test@example.org" })).status,
    422,
  );
});
test("Sample quota is isolated and the stream ends cleanly", async (t) => {
  const browser = await open(t);
  const a = browser(),
    b = browser();
  const events = (await (await a("chat", { prompt: "/sources" })).text())
    .trim()
    .split("\n\n")
    .map((x) => JSON.parse(x.slice(6)));
  assert.equal(events.at(-1).type, "done");
  assert.equal(events.find((x) => x.type === "refs").refs.length, 1);
  assert.equal((await (await a("quota")).json()).quota.remaining, 9);
  assert.equal((await (await b("quota")).json()).quota.remaining, 10);
});
test("A sample file belongs only to its own library", () => {
  const a = library(),
    b = library();
  const bytes = Buffer.from("Example");
  const first = a.store("one.md", bytes);
  assert.equal(a.store("two.md", bytes).duplicate, true);
  assert.equal(a.list(0).used, bytes.length);
  assert.equal(b.find(first.file.id), undefined);
  assert.equal(b.remove(first.file.id), false);
  assert.equal(a.remove(first.file.id), true);
  assert.equal(a.list().remaining, 200_000_000);
  assert.equal(accountBytes, 200_000_000);
  assert.ok(storageProblem("too-big.pdf", documentBytes + 1));
  assert.ok(storageProblem("hidden/.env", 1));
});
