import { setTimeout as sleep } from "node:timers/promises";
import { Notice, type Preview } from "./selection";

export const origin = "https://nurza.ai.id";
export const home = origin + "/chat";
export const connectPage = origin + "/vscode";
export const community = "https://github.com/yourboomax/nurza-community";
const slot = "nurza.editor.v1";
const opaque = /^[a-zA-Z0-9_-]{43}$/;
const protocol = () =>
  new Notice("Balasan NURZA tidak lengkap. Periksa koneksi Anda.");
export const loginMessage =
  "Akun NURZA terdaftar diperlukan. Jalankan NURZA: Masuk.";
const maxBytes = 2_000_000,
  maxText = 160_000;
type Network = typeof fetch;
type Vault = {
  get(key: string): PromiseLike<string | undefined>;
  store(key: string, value: string): PromiseLike<void>;
  delete(key: string): PromiseLike<void>;
};
type Operation = "start" | "claim" | "session" | "chat";

function rejected(status: number) {
  if (status === 401 || status === 403) return new Notice(loginMessage);
  if (status === 410)
    return new Notice("Kode sudah tidak berlaku. Jalankan NURZA: Masuk lagi.");
  if (status === 404)
    return new Notice("Sambungan VS Code belum tersedia di layanan ini.");
  if (status === 413 || status === 422)
    return new Notice("Periksa isian dan samarkan informasi sensitif.");
  if (status === 429 || status === 503)
    return new Notice("Layanan sedang sibuk. Coba lagi nanti.");
  return new Notice("NURZA tidak dapat memproses permintaan ini.");
}
export function userMessage(error: unknown) {
  if (error instanceof Notice) return error.message;
  if (error instanceof Error && error.name === "TimeoutError")
    return "Waktu habis. Coba kembali.";
  if (error instanceof Error && error.name === "AbortError")
    return "Dibatalkan.";
  return "Tidak dapat terhubung ke NURZA. Periksa jaringan Anda.";
}
async function request(
  network: Network,
  operation: Operation,
  signal: AbortSignal,
  token?: string,
  body?: object,
  remove = false,
) {
  signal.throwIfAborted();
  const url = origin + "/api/editor/" + operation;
  const response = await network(url, {
    signal,
    method: remove ? "DELETE" : body ? "POST" : "GET",
    redirect: "error",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    headers: {
      "X-Nurza": "chat",
      "X-Nurza-Editor": "1",
      "Cache-Control": "no-store",
      Accept: operation === "chat" ? "text/event-stream" : "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (response.redirected || (response.url && response.url !== url)) {
    await response.body?.cancel();
    throw protocol();
  }
  if (!response.ok) {
    await response.body?.cancel();
    throw rejected(response.status);
  }
  const mime = response.headers
    .get("content-type")
    ?.split(";")[0]
    .trim()
    .toLowerCase();
  if (
    mime !== (operation === "chat" ? "text/event-stream" : "application/json")
  ) {
    await response.body?.cancel();
    throw protocol();
  }
  return response;
}
async function held(vault: Vault) {
  const token = await vault.get(slot);
  if (!token || !opaque.test(token)) throw new Notice(loginMessage);
  return token;
}
async function forget(vault: Vault, token: string) {
  if ((await vault.get(slot)) === token) await vault.delete(slot);
}
async function verify(vault: Vault, signal: AbortSignal, network: Network) {
  signal.throwIfAborted();
  const token = await held(vault);
  try {
    const response = await request(
      network,
      "session",
      AbortSignal.any([signal, AbortSignal.timeout(12000)]),
      token,
    );
    const state = (await response.json()) as {
      connected?: boolean;
      client?: string;
      id?: string;
      expires?: string;
    };
    if (
      state?.connected !== true ||
      (state.client !== undefined && state.client !== "vscode") ||
      typeof state.id !== "string" ||
      !/^[a-f0-9-]{36}$/.test(state.id) ||
      !state.expires ||
      !(Date.parse(state.expires) > Date.now())
    )
      throw new Notice(loginMessage);
    return { token, id: state.id };
  } catch (error) {
    if (error instanceof Notice && error.message === loginMessage)
      await forget(vault, token);
    throw error;
  }
}
export async function session(
  vault: Vault,
  signal: AbortSignal,
  network: Network = fetch,
) {
  return (await verify(vault, signal, network)).id;
}

export async function link(
  vault: Vault,
  show: (code: string) => PromiseLike<boolean>,
  cancel: AbortSignal,
  network: Network = fetch,
  pause: (signal: AbortSignal) => Promise<void> = (signal) =>
    sleep(5000, undefined, { signal }),
) {
  const signal = AbortSignal.any([cancel, AbortSignal.timeout(300000)]);
  const pair = (await (
    await request(
      network,
      "start",
      AbortSignal.any([signal, AbortSignal.timeout(15000)]),
      undefined,
      {},
    )
  ).json()) as { device?: string; code?: string };
  if (
    !pair?.device ||
    !opaque.test(pair.device) ||
    !pair.code ||
    !/^[A-HJ-NP-Z2-9]{8}$/.test(pair.code)
  )
    throw protocol();
  if (!(await show(pair.code.slice(0, 4) + "-" + pair.code.slice(4))))
    throw new DOMException("Canceled", "AbortError");
  for (;;) {
    await pause(signal);
    const current = (await (
      await request(
        network,
        "claim",
        AbortSignal.any([signal, AbortSignal.timeout(15000)]),
        undefined,
        { device: pair.device },
      )
    ).json()) as { state?: string; token?: string };
    if (current?.state === "pending") continue;
    if (
      current?.state !== "connected" ||
      !current.token ||
      !opaque.test(current.token)
    )
      throw protocol();
    try {
      signal.throwIfAborted();
      await vault.store(slot, current.token);
      signal.throwIfAborted();
      return await session(vault, signal, network);
    } catch (error) {
      await request(
        network,
        "session",
        AbortSignal.timeout(6000),
        current.token,
        {},
        true,
      ).catch(() => {});
      await forget(vault, current.token);
      throw error;
    }
  }
}
export async function logout(vault: Vault, network: Network = fetch) {
  const token = await vault.get(slot);
  if (!token) return;
  try {
    if (opaque.test(token))
      await request(
        network,
        "session",
        AbortSignal.timeout(10000),
        token,
        {},
        true,
      );
  } catch (err) {
    if (!(err instanceof Notice && err.message === loginMessage))
      throw new Notice(
        "Akses lokal dihapus. Cabut sambungan di Pengaturan → VS Code pada web.",
      );
  } finally {
    await forget(vault, token);
  }
}

type Update = (text: string) => void;
export async function readAnswer(
  response: Response,
  signal: AbortSignal,
  update: Update,
) {
  const reader = response.body?.getReader();
  if (!reader) throw protocol();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let buffer = "",
    answer = "",
    total = 0,
    done = false;
  const abort = () => {
    void reader.cancel().catch(() => {});
  };
  signal.addEventListener("abort", abort, { once: true });
  try {
    while (!done) {
      signal.throwIfAborted();
      const part = await reader.read();
      signal.throwIfAborted();
      if (part.done) break;
      total += part.value.byteLength;
      if (total > maxBytes) throw protocol();
      buffer += decoder.decode(part.value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";
      let changed = false;
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        let data;
        try {
          data = JSON.parse(line.slice(5));
        } catch {
          throw protocol();
        }
        if (!data || typeof data.type !== "string") throw protocol();
        if (data.type === "error") throw rejected(data.status);
        if (data.type === "delta") {
          if (
            typeof data.text !== "string" ||
            answer.length + data.text.length > maxText
          )
            throw protocol();
          answer += data.text;
          changed = true;
        }
        if (data.type === "done") {
          done = true;
          break;
        }
      }
      if (changed) update(answer);
    }
  } finally {
    signal.removeEventListener("abort", abort);
    await reader.cancel().catch(() => {});
  }
  if (!done || !answer.trim()) throw protocol();
  return { answer };
}

export async function ask(
  preview: Preview,
  vault: Vault,
  signal: AbortSignal,
  update: Update,
  expected: string,
  network: Network = fetch,
  trusted: () => boolean = () => true,
) {
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(245000)]);
  const { token, id } = await verify(vault, deadline, network);
  if (
    !expected ||
    id !== expected ||
    (await vault.get(slot)) !== token ||
    !trusted()
  )
    throw new Notice(
      "Sambungan atau ruang kerja berubah. Buka ulang pilihan kode.",
    );
  try {
    const response = await request(network, "chat", deadline, token, {
      prompt: preview.prompt,
      mode: "coding",
      level: "default",
      temporary: true,
      newConversation: true,
      history: [],
      attachments: [],
    });
    return await readAnswer(response, deadline, update);
  } catch (error) {
    if (error instanceof Notice && error.message === loginMessage)
      await forget(vault, token);
    throw error;
  }
}
