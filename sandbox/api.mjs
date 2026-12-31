import { randomUUID } from "node:crypto";
import { avatarColors, emptyProfile, privateDetails, tones, validThumbnail, validHandle, validName } from "../shared/profile.ts";
import { library } from "./library.mjs";
import { stream } from "./chat.mjs";

// Disposable loopback fixtures for contributors. Never deploy this middleware.
const loopback = /^(?:127\.0\.0\.1|localhost)(?::\d{1,5})?$/;
const bytes = 1024 * 1024;
const maxSessions = 24;
const missing = { message: "Contoh tidak tersedia." };
const current = () => new Date().toISOString();
function newViewer() {
  return { ticket: null, active: null, profiles: new Map(), used: 0 };
}
function profile(email, name) {
  return {
    account: { id: randomUUID(), email, name: name || "Demo" },
    profile: { ...emptyProfile, version: 0, methods: {password:false,passkey:false,google:false} },
    threads: new Map(),
    editors: [],
    notes: [],
    mode: "ask",
    files: library(),
  };
}
function quota(viewer) {
  return viewer.active
    ? null
    : {
        limit: 10,
        used: viewer.used,
        remaining: Math.max(0, 10 - viewer.used),
      };
}
function identity(viewer) {
  const user = viewer.active;
  return {
    accounts: true,
    profiles: true,
    online: true,
    research: true,
    pictures: "illustration",
    preview: true,
    account: user?.account ?? null,
    quota: quota(viewer),
    threads: user ? [...user.threads.values()] : [],
  };
}
async function body(req, binary) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > (binary ? 10 : 24) * bytes) throw new RangeError();
    chunks.push(chunk);
  }
  const buf = Buffer.concat(chunks);
  if (binary) return buf;
  if (!size) return {};
  const obj = JSON.parse(buf.toString("utf8"));
  if (!obj || Array.isArray(obj) || typeof obj !== "object") throw Error();
  return obj;
}

export function sandbox() {
  const viewers = new Map();
  return async function handle(req, res, next) {
    if (!req.url?.startsWith("/api/")) return next();
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    const send = (data, status = 200) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(data));
    };
    const fail = (message, status = 400, code) => send({ message, code }, status);
    const { origin, host } = req.headers;
    if (
      !loopback.test(host) ||
      (origin && origin !== "http://" + host) ||
      (req.headers["sec-fetch-site"] &&
        !["same-origin", "none"].includes(req.headers["sec-fetch-site"]))
    )
      return fail("Gunakan alamat lokal.", 403);
    if (req.url === "/api/health") return send({ ok: true });
    if (req.headers["x-nurza"] !== "chat")
      return fail("Buka aplikasi lokal.", 403);

    const path = req.url.slice(5);
    const action = req.method + " " + path;
    if (action === "GET updates") return send([]);
    let id = req.headers.cookie?.match(
      /(?:^|;\s*)nurza_demo=([\da-f-]{36})(?:;|$)/,
    )?.[1];
    if (!viewers.has(id)) {
      id = randomUUID();
      if (viewers.size >= maxSessions)
        viewers.delete(viewers.keys().next().value);
      viewers.set(id, newViewer());
      res.setHeader(
        "Set-Cookie",
        "nurza_demo=" + id + "; Path=/api; HttpOnly; SameSite=Strict",
      );
    }
    const viewer = viewers.get(id);
    try {
      const input = await body(req, action === "POST account/files");
      const user = viewer.active;
      if (action === "GET session") return send(identity(viewer));
      if (action === "GET quota") return send({ quota: quota(viewer) });
      if (action === "POST auth/request") {
        const email = String(input.email || "")
          .trim()
          .toLowerCase();
        if (!/^[a-z0-9._+-]{1,64}@example\.com$/.test(email))
          return fail(
            "Gunakan email rekaan yang berakhiran @example.com.",
            422,
          );
        const token = randomUUID();
        viewer.ticket = {
          email,
          name: String(input.name || "").slice(0, 48),
          token,
          expires: Date.now() + 900000,
        };
        return send({ email, previewLink: "/konfirmasi#" + token });
      }
      if (action === "POST auth/confirm") {
        const ticket = viewer.ticket;
        viewer.ticket = null;
        if (
          !ticket ||
          ticket.expires < Date.now() ||
          ticket.token !== input.token
        )
          return fail("Tautan uji tidak berlaku.", 422);
        const { email, name } = ticket;
        const registered = !viewer.profiles.has(email);
        if (registered && viewer.profiles.size >= 5)
          return fail("Mulai ulang demo untuk akun baru.", 409);
        if (registered) viewer.profiles.set(email, profile(email, name));
        viewer.active = viewer.profiles.get(email);
        const threads =
          registered && Array.isArray(input.guest) ? input.guest : [];
        for (const t of threads)
          viewer.active.threads.set(t.id, { ...t, revision: 1 });
        return send({
          ...identity(viewer),
          registered,
          transferred: threads.length > 0,
        });
      }
      if (action === "POST report") return send({ sent: true });
      const owner = req.headers["x-nurza-account"];
      if (owner && owner !== user?.account.id)
        return fail("Akun pratinjau sudah berganti.", 401);
      if (action === "POST chat") {
        if (!user && viewer.used >= 10)
          return fail("Jatah percakapan tamu untuk demo ini habis.", 429);
        if (!user) viewer.used++;
        let note;
        if (
          user &&
          user.mode !== "off" &&
          !input.temporary &&
          input.memoryNotices &&
          String(input.prompt).startsWith("/memory")
        ) {
          const text = "Saya suka jawaban singkat.";
          if (user.notes.length >= 10) note = { kind: "full", text };
          else if (user.mode === "ask") note = { kind: "ask", text };
          else {
            let existing = user.notes.find((n) => n.text === text);
            if (!existing) {
              existing = { id: randomUUID(), text };
              user.notes.push(existing);
              note = { kind: "saved", ...existing };
            }
          }
        }
        return await stream(res, input, quota(viewer), note);
      }
      if (!user || !owner) return fail("Masuk dengan akun uji.", 401);
      // The example code is local UI data. It cannot issue a real editor session.
      if (action === "GET account/usage") {
        const totals = {requests:0,tokens:0,estimatedTokens:0,unreported:0,failed:0,stopped:0};
        const window = limit => ({used:0,limit,resetAt:null});
        return send({today:totals,month:totals,breakdown:[],limits:{hour:window(300),day:window(1200)}});
      }
      if (action === "GET account/editor") return send(user.editors);
      if (action === "POST account/editor") {
        if (
          input.code !== (input.client === "cli" ? "TERM2345" : "TEST2345") ||
          input.confirm !== true ||
          user.editors.some(
            (item) => item.client === (input.client ?? "vscode"),
          )
        )
          return fail(
            "Untuk demo, gunakan TEST-2345 di VS Code atau TERM-2345 di CLI. Cabut sambungan lama jika masih aktif.",
            422,
          );
        user.editors.push({
          client: input.client === "cli" ? "cli" : "vscode",
          id: randomUUID(),
          createdAt: current(),
          expires: new Date(Date.now() + 3600000).toISOString(),
          active: true,
        });
        return send(user.editors);
      }
      if (action.startsWith("DELETE account/editor/")) {
        user.editors = user.editors.filter(
          (item) => item.id !== path.split("/")[2],
        );
        return send(user.editors);
      }
      if (action === "GET account/sessions")
        return send([
          {
            id: user.account.id,
            label: "Browser lokal",
            current: true,
            seen: current(),
          },
        ]);
      if (action === "DELETE account" || action === "POST account/logout") {
        if (action === "DELETE account")
          viewer.profiles.delete(user.account.email);
        user.editors = [];
        viewer.active = null;
        return send({ ok: true });
      }
      if (action === "GET account/profile")
        return send({ ...user.profile, name: user.account.name });
      if (action === "PUT account/profile") {
        if (input.version !== user.profile.version)
          return fail("Profil berubah di tab lain. Muat ulang sebelum menyunting.", 409, "profile_version");
        if (!validName(input.name) || !validHandle(input.handle) || !validThumbnail(input.photo) ||
            !avatarColors.includes(input.color) || !tones.includes(input.tone) || typeof input.personalize !== "boolean" ||
            [input.nickname,input.occupation,input.instructions,input.about].some((s,i)=>typeof s!=="string" || s.length>[48,80,1200,500][i] || privateDetails(s)))
          return fail("Periksa isian profil.", 422);
        if (input.handle && [...viewer.profiles.values()].some(other => other !== user && other.profile.handle === input.handle))
          return fail("Nama pengguna sudah dipakai.",409,"profile_handle");
        const fields=Object.fromEntries(Object.keys(emptyProfile).map(k=>[k,input[k]]));
        user.account.name=input.name;
        user.profile={ ...user.profile, ...fields, version: user.profile.version + 1 };
        return send({ ...user.profile, name:user.account.name });
      }
      if (action === "PATCH account") {
        user.profile.version++;
        user.account.name = String(input.name).slice(0, 48);
        return send(user.account);
      }
      if (action === "DELETE threads") {
        user.threads.clear();
        return send({ ok: true });
      }
      const [, item, key] =
        /^(threads|account\/memories|account\/files)\/([\w-]+)$/.exec(path) ||
        [];
      if (item === "threads" && ["PUT", "DELETE"].includes(req.method)) {
        const version = user.threads.get(key)?.revision ?? 0;
        if (version !== input.revision)
          return fail("Muat ulang untuk melihat perubahan terbaru.", 409);
        if (req.method === "DELETE") user.threads.delete(key);
        else
          user.threads.set(key, {
            ...input.thread,
            id: key,
            revision: version + 1,
          });
        return send({ ok: true, revision: version + 1 });
      }
      if (action === "GET account/memory-mode")
        return send({ mode: user.mode });
      if (
        action === "PUT account/memory-mode" &&
        ["ask", "auto", "off"].includes(input.mode)
      ) {
        user.mode = input.mode;
        return send({ mode: user.mode });
      }
      if (action === "GET account/memories") return send(user.notes);
      if (action === "POST account/memories" || item === "account/memories") {
        const text = String(input.text || "").trim();
        if (req.method !== "DELETE" && (!text || text.length > 240))
          return fail("Gunakan satu kalimat pendek.", 422);
        if (!key) {
          if (user.notes.length >= 10) return fail("Maksimal 10 catatan.", 422);
          user.notes.push({ id: randomUUID(), text });
        } else {
          const index = user.notes.findIndex((n) => n.id === key);
          if (index < 0) return send(missing, 404);
          if (req.method === "DELETE") user.notes.splice(index, 1);
          else if (req.method === "PUT") user.notes[index].text = text;
          else return send(missing, 404);
        }
        return send(user.notes);
      }
      const listing = /^GET account\/files(?:\/page\/(\d+))?$/.exec(action);
      if (listing) return send(user.files.list(Number(listing[1] || 0)));
      if (action === "POST account/files") {
        if (req.headers["x-nurza-store"] !== "account")
          return fail("Konfirmasi penyimpanan diperlukan.");
        const name = decodeURIComponent(req.headers["x-nurza-name"] || "");
        const saved = user.files.store(name, input);
        return send(saved, saved.status || 200);
      }
      if (item === "account/files") {
        const row = user.files.find(key);
        if (!row) return send(missing, 404);
        if (req.method === "DELETE")
          return send({ ok: user.files.remove(key) });
        if (req.method === "GET") {
          res.writeHead(200, {
            "Content-Type": "application/octet-stream",
            "Content-Disposition":
              "attachment; filename*=UTF-8''" +
              encodeURIComponent(row.file.name),
            "Content-Security-Policy": "default-src 'none'; sandbox",
          });
          res.end(row.data);
          return;
        }
      }
      return send(missing, 404);
    } catch (error) {
      if (res.headersSent) return res.end();
      fail("Periksa permintaan demo.", error instanceof RangeError ? 413 : 400);
    }
  };
}
