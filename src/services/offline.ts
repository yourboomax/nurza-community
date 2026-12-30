import type { Chat } from "../types";
import { containsSecret } from "../../shared/privacy.ts";

const slot = "nurza:offline:v1";
const day = 86400000;
const encode = new TextEncoder();
let unlocked:
  { owner: string; key: CryptoKey; salt: string; expires: number } | undefined;
let generation = 0;

function base64(bytes: Uint8Array) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 16384)
    s += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(s);
}
function stored() {
  const raw = localStorage.getItem(slot);
  if (!raw) return;
  const data = JSON.parse(raw);
  if (
    typeof data.owner !== "string" ||
    !Number.isSafeInteger(data.expires) ||
    data.expires <= Date.now()
  ) {
    clearOffline();
    return;
  }
  return data as { owner: string; salt: string; expires: number };
}
export function offlineExpiry(owner: string) {
  try {
    const data = stored();
    return data?.owner === owner ? data.expires : undefined;
  } catch {
    return undefined;
  }
}
export function clearOffline() {
  generation++;
  unlocked = undefined;
  try {
    localStorage.removeItem(slot);
  } catch {
    /* Penyimpanan dinonaktifkan. */
  }
}
export function checkOfflineOwner(owner?: string, threads: Chat[] = []) {
  try {
    const data = stored();
    if (!owner || data?.owner !== owner || !threads.length) {
      clearOffline();
      return;
    }
    // Hapus salinan lama jika riwayat berubah di perangkat lain.
    if (
      localStorage.getItem(slot) &&
      JSON.parse(localStorage.getItem(slot)!).version !== version(threads)
    )
      clearOffline();
  } catch {
    clearOffline();
  }
}
function version(threads: Chat[]) {
  return threads
    .slice(0, 10)
    .map((t) => `${t.id}:${t.updated}:${t.entries.length}`)
    .join(",");
}
// Daftar eksplisit mencegah lampiran, URL, hasil OCR, dan properti baru ikut tersalin.
export function recentText(threads: Chat[]) {
  const items = [];
  let remaining = 350000;
  for (const thread of threads.slice(0, 10)) {
    if(thread.entries.some(entry=>entry.files?.length))continue;
    if (remaining < 1000) break;
    const messages = [];
    for (
      let i = thread.entries.length - 1;
      i > 0 && messages.length < 40;
      i--
    ) {
      const answer = thread.entries[i],
        user = thread.entries[i - 1];
      if (
        answer.role !== "nurza" ||
        user.role !== "user" ||
        answer.pending ||
        answer.stopped ||
        answer.error ||
        !answer.body ||
        answer.illustrated ||
        user.files?.length ||
        containsSecret(user.body) ||
        containsSecret(answer.body)
      )
        continue;
      const question = user.body.slice(0, 6000),
        reply = answer.body.slice(0, 10000);
      remaining -= question.length + reply.length;
      if (remaining < 0) break;
      messages.unshift({ question, reply });
    }
    if (messages.length)
      items.push({ title: messages[0].question.slice(0, 75), messages });
  }
  return items;
}
async function seal(
  session: NonNullable<typeof unlocked>,
  threads: Chat[],
  initial: boolean,
  signal?: AbortSignal,
) {
  const expected = ++generation;
  const items = recentText(threads);
  if (!items.length) {
    if (!initial) clearOffline();
    throw Error("Belum ada percakapan teks yang selesai untuk disimpan.");
  }
  const { owner, expires, key, salt } = session;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const meta = { owner, expires, salt, version: version(threads) };
  const cipher = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv,
      additionalData: encode.encode(JSON.stringify(meta)),
    },
    key,
    encode.encode(JSON.stringify(items)),
  );
  if (
    signal?.aborted || expected !== generation ||
    expires <= Date.now() ||
    (!initial && stored()?.salt !== salt)
  )
    return false;
  localStorage.setItem(
    slot,
    JSON.stringify({
      ...meta,
      iv: base64(iv),
      cipher: base64(new Uint8Array(cipher)),
    }),
  );
  unlocked = session;
  return true;
}
export async function enableOffline(
  owner: string,
  threads: Chat[],
  pass: string,
  signal: AbortSignal,
) {
  if (!crypto.subtle || !navigator.serviceWorker?.controller)
    throw Error(
      "Akses offline belum siap. Muat ulang melalui HTTPS setelah tersambung.",
    );
  if (pass.trim().length < 12 || pass.length > 128)
    throw Error("Gunakan frasa offline terpisah sepanjang 12–128 karakter.");
  const start = generation;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const base = await crypto.subtle.importKey(
    "raw",
    encode.encode(pass),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 600000 },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt"],
  );
  if (signal.aborted || start !== generation) return false;
  return seal(
    { owner, expires: Date.now() + day, key, salt: base64(salt) },
    threads,
    true,
    signal,
  );
}
export function refreshOffline(owner: string, threads: Chat[]) {
  if (unlocked?.owner !== owner) return;
  void seal(unlocked, threads, false).catch(() => clearOffline());
}
