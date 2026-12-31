import {localize, type Language} from '../guide/language'
import {useProfile} from '../settings/useProfile'
import {useDeviceSettings} from '../settings/device'
import { useEffect, useRef, useState } from "react";
import { checkOfflineOwner,clearOffline,refreshOffline } from '../services/offline';
import { answerTimeoutMs, isLevel, type Level } from "../levels";
import { isMode, type Mode } from "../modes";
import {
  api,
  answer,
  errorText,
  sanitize,
  RequestError,
  type Quota,
  type Access,
  type Identity,
} from "../services/api";
import {
  guestKey,
  guestThreads,
  readLocal,
  uid,
  writeLocal,
} from "../services/local";
import { containsSecret, sensitiveFiles } from "../../shared/privacy.ts";
import {
  cachePicture,
  claimPictures,
  purgeOtherAccounts,
  purgePictures,
} from "../services/pictures";
import { attachmentError } from "../services/files";
import { go } from "../lib/navigation";
import { focusChat } from "../lib/actions";
import type {MemoryNotice} from '../../shared/memory.ts'
import type { Chat, Entry, Attachment, Overlay } from "../types";

type Desk = {
  project?: string;
  threads: Chat[];
  current: string;
  draft: string;
  files: Attachment[];
};
const fresh = (threads: Chat[] = []): Desk => ({
  threads,
  current: "",
  draft: "",
  files: [],
  project: undefined,
});
const blank: Identity = {
  account: null,
  accounts: false,
  threads: [],
  preview: false,
  online: false,
  research: false,
};
const guestLimit =
  "Penyimpanan browser penuh. Unduh percakapan yang ingin Anda simpan.";
const isChat = () => location.pathname.startsWith("/chat");
const chatRoute = (id?: string) => (id ? "/chat/" + id : "/chat");
function lastMode(): Mode {
  const value = readLocal<unknown>("nurza:mode", "chat");
  return isMode(value) && value !== "image" ? value : "chat";
}
function lastLevel(): Level {
  const value = readLocal("nurza:level", "default");
  return isLevel(value) ? value : "default";
}

export function useSession(lang: Language) {
  const tr = localize[lang];
  const [identity, setIdentity] = useState(blank),
    [ready, setReady] = useState(false),
    [connected, connect] = useState(false);
  const [data, setData] = useState(() => fresh(guestThreads())),
    ref = useRef(data);
  const [mode, changeMode] = useState<Mode>(lastMode),
    [level, changeLevel] = useState<Level>(lastLevel);
  const [privateChat, setPrivate] = useState(false);
  const [round, advance] = useState(0);
  const [notice, say] = useState(""),
    [welcome, setWelcome] = useState("");
  const [recoveryCode, showRecovery] = useState("");
  // Di luar Entry agar saran tidak tersimpan dalam riwayat, cache offline, atau laporan.
  const [memoryNotice, setMemoryNotice] = useState<{entry:string;notice:MemoryNotice}>();
  const dismissMemory=()=>setMemoryNotice(undefined);
  const memory = useRef<Desk | null>(null);
  // Keep only the original files of the current draft in memory while settings is open.
  // Never serialize them into the conversation, offline history or an API request.
  const originals = useRef(new Map<Attachment, File>());
  useEffect(() => {
    for (const file of originals.current.keys()) {
      if (!data.files.includes(file) && !memory.current?.files.includes(file)) originals.current.delete(file);
    }
  }, [data.files, privateChat]);
  const timer = useRef(0),
    epoch = useRef(0);
  const controllers = useRef(new Map<string, AbortController>());
  const revisions = useRef(new Map<string, number>());
  const saves = useRef(Promise.resolve());
  const [syncError, setSyncError] = useState("");
  const account = identity.account;
  const profile=useProfile(account, !!identity.profiles, (id,name)=>{
    setIdentity(prev=>prev.account?.id===id && prev.account.name!==name?{...prev,account:{...prev.account,name}}:prev)
  })
  const {device,configure,answerReady}=useDeviceSettings(notify, tr)
  const owner = useRef(account);
  owner.current = account;
  const exhausted =
    !!identity.quota && !account && identity.quota.remaining === 0;
  function newQuota(quota: Quota) {
    if (owner.current) return;
    setIdentity((i) =>
      i.account || (i.quota && i.quota.used >= quota.used)
        ? i
        : { ...i, quota },
    );
  }
  async function checkQuota() {
    if (owner.current || !publicMode.current) return;
    const version = epoch.current;
    try {
      const result = await api.quota();
      if (version !== epoch.current) return;
      if (result.quota) newQuota(result.quota);
      else location.reload();
    } catch {
      /* The API also checks quota before each reply. */
    }
  }
  const publicMode = useRef(false);
  function notify(message: string) {
    clearTimeout(timer.current);
    say(message);
    timer.current = window.setTimeout(() => say(""), 3800);
  }
  function update(delta: Partial<Desk>) {
    ref.current = { ...ref.current, ...delta };
    setData(ref.current);
  }
  function interrupt() {
    for (const c of controllers.current.values()) c.abort();
    controllers.current.clear();
  }
  function adopt(session: Identity, current = "", keepInput = false) {
    interrupt();
    epoch.current++;
    dismissMemory();
    publicMode.current = session.authMode === "public";
    if (owner.current?.id && owner.current.id !== session.account?.id) {
      try { sessionStorage.removeItem("nurza:contact:" + owner.current.id); } catch {}
    }
    owner.current = session.account;
    writeLocal("nurza:member", session.account ? true : null);
    void purgeOtherAccounts(session.account?.id);
    if (!session.account) showRecovery("");
    const threads = session.account ? session.threads : guestThreads();
    checkOfflineOwner(session.account?.id,threads);
    revisions.current = new Map(threads.map((t) => [t.id, t.revision ?? 0]));
    memory.current = null;
    setPrivate(false);
    setIdentity({ ...session, threads: [] });
    connect(true);
    setSyncError("");
    const { draft, files } = ref.current;
    update({
      ...fresh(threads),
      current: threads.some((c) => c.id === current) ? current : "",
      ...(keepInput ? { draft, files } : {}),
    });
  }
  async function load() {
    const observed = epoch.current;
    try {
      const session = await api.session();
      if (epoch.current !== observed) return;
      const target = location.pathname.split("/")[2] || "";
      // The home composer is interactive before the first session request resolves.
      // Preserve a draft across a retry only if the owner has not changed.
      const keepInput =
        !memory.current &&
        (!ready || session.account?.id === owner.current?.id);
      adopt(session, target, keepInput);
      if (location.pathname === "/" && !location.hash && session.account)
        go("/chat", true);
      if (isChat() && target && !ref.current.current) go("/chat", true);
    } catch {
      if (epoch.current === observed) connect(false);
    } finally {
      setReady(true);
    }
  }
  useEffect(() => {
    void load();
    void purgePictures();
    const wipe = window.setInterval(() => void purgePictures(), 3600000);
    function changed(e: StorageEvent) {
      if (e.key === "nurza:session") {
        if (owner.current) {
          try { sessionStorage.removeItem("nurza:contact:" + owner.current.id); } catch {}
        }
        interrupt();
        location.reload();
      } else if (e.key === "nurza:quota") void checkQuota();
      else if (
        e.key === guestKey &&
        !owner.current &&
        !memory.current &&
        !controllers.current.size
      ) {
        api
          .session()
          .then((s) => {
            if (!s.account && !memory.current && !controllers.current.size)
              update({ threads: guestThreads() });
          })
          .catch(() => {});
      }
    }
    function revisit(e: PageTransitionEvent) {
      if (e.persisted) location.reload();
    }
    function focus() {
      void checkQuota();
    }
    window.addEventListener("focus", focus);
    window.addEventListener("storage", changed);
    window.addEventListener("pageshow", revisit);
    return () => {
      clearInterval(wipe);
      window.removeEventListener("focus", focus);
      epoch.current++;
      clearTimeout(timer.current);
      interrupt();
      window.removeEventListener("storage", changed);
      window.removeEventListener("pageshow", revisit);
    };
  }, []);
  function setMode(value: Mode) {
    changeMode(value);
    writeLocal("nurza:mode", value);
  }
  useEffect(() => {
    if ((!device.web && mode === "research") || (!device.images && mode === "image")) setMode("chat");
  }, [device.images, device.web, mode]);
  function setLevel(value: Level) {
    changeLevel(value);
    writeLocal("nurza:level", value);
  }
  function sync(save: (id: string) => Promise<void>) {
    if (memory.current) return;
    if (!account) {
      if (!writeLocal(guestKey, ref.current.threads.map(sanitize)))
        notify(guestLimit);
      return;
    }
    const version = epoch.current;
    saves.current = saves.current
      .then(async () => {
        if (version !== epoch.current) return;
        await save(account.id);
      })
      .catch((e) => {
        if (version !== epoch.current) return;
        if (e instanceof RequestError && e.status === 401) {
          adopt({ ...identity, account: null, threads: [] });
          go("/masuk", true);
          notify(tr("Sesi berakhir. Silakan masuk lagi.", "Session expired. Sign in again."));
          return;
        }
        setSyncError(
          e instanceof RequestError && e.status === 409
            ? "Riwayat berubah di perangkat lain. Muat ulang sebelum menyunting."
            : "Perubahan belum tersimpan. Periksa koneksi Anda.",
        );
      });
  }
  function persist(thread: Chat) {
    sync(async (memberId) => {
      const res = await api.save(
        memberId,
        thread,
        revisions.current.get(thread.id) || 0,
      );
      revisions.current.set(thread.id, res.revision);
      if (owner.current?.id === memberId && !memory.current && !thread.entries.at(-1)?.pending) refreshOffline(memberId,ref.current.threads);
    });
  }
  function patch(id: string, delta: Partial<Chat>, save = true) {
    const old = ref.current.threads.find((c) => c.id === id);
    if (!old) return;
    const next = { ...old, ...delta };
    update({
      threads: ref.current.threads.map((c) => (c.id === id ? next : c)),
    });
    if (save) persist(next);
  }
  function editEntry(
    id: string,
    delta: Partial<Entry>,
    save = true,
    thread = ref.current.current,
  ) {
    const old = ref.current.threads.find((c) => c.id === thread);
    if (!old?.entries.some((e) => e.id === id)) return;
    patch(
      thread,
      {
        entries: old.entries.map((e) => (e.id === id ? { ...e, ...delta } : e)),
      },
      save,
    );
  }
  const current = data.threads.find((c) => c.id === data.current);
  const last = current?.entries.at(-1);
  const responding = !!last?.pending;
  function stop() {
    const e = ref.current.threads
      .find((c) => c.id === ref.current.current)
      ?.entries.at(-1);
    if (!e?.pending) return;
    controllers.current.get(e.id)?.abort();
    controllers.current.delete(e.id);
    editEntry(e.id, {
      stopped: true,
      body: e.body || "Jawaban dihentikan.",
      pending: false,
      stage: undefined,
    });
  }
  function choose(id = "", navigate = true, project?: string) {
    if (!id && navigate) advance((r) => r + 1);
    if (id && !ref.current.threads.some((t) => t.id === id)) {
      if (isChat()) go("/chat", true);
      return;
    }
    if (memory.current) {
      stop();
      const original = memory.current;
      memory.current = null;
      setPrivate(false);
      update({ ...original, current: id });
    }
    if (ref.current.current !== id || navigate)
      update({
        current: id,
        draft: "",
        files: [],
        project: id ? undefined : project,
      });
    if (navigate) go(chatRoute(id));
  }
  function ephemeral() {
    dismissMemory();
    stop();
    if (memory.current) {
      const previous = memory.current;
      memory.current = null;
      setPrivate(false);
      update(previous);
      go(chatRoute(previous.current));
    } else {
      if (controllers.current.size) {
        notify(tr("Tunggu jawaban di chat lain selesai.", "Wait for the response in the other chat to finish."));
        return;
      }
      memory.current = ref.current;
      setPrivate(true);
      update(fresh());
      go("/chat");
    }
    focusChat();
  }
  function remove(id: string) {
    if (account&&!privateChat)clearOffline();
    const current = ref.current;
    const removed = current.threads.find((t) => t.id === id)?.entries || [];
    if (!privateChat)
      void purgePictures(
        removed.filter((e) => e.illustrated).map((e) => e.id),
        account?.id,
      );
    for (const e of removed) {
      controllers.current.get(e.id)?.abort();
      controllers.current.delete(e.id);
    }
    update({
      threads: current.threads.filter((t) => t.id !== id),
      ...(current.current === id
        ? { current: "", draft: "", files: [], project: undefined }
        : {}),
    });
    if (current.current === id) go("/chat", true);
    sync(async (owner) => {
      await api.remove(owner, id, revisions.current.get(id) || 0);
      revisions.current.delete(id);
    });
    notify(tr("Percakapan dihapus.", "Chat deleted."));
  }
  function archive(ids:string[],archived:boolean){
    if(memory.current)return
    const keys=new Set(ids)
    const changed:Chat[]=[]
    const threads=ref.current.threads.map(t=>{
      if(!keys.has(t.id)||!!t.archived===archived||t.entries.at(-1)?.pending)return t
      const next={...t,archived}
      changed.push(next)
      return next
    })
    if(!changed.length)return
    const removingCurrent=archived&&changed.some(t=>t.id===ref.current.current)
    update({threads,...(removingCurrent?{current:'',project:undefined}:{})})
    if(account)for(const chat of changed)persist(chat)
    else sync(async()=>{})
    if(removingCurrent&&isChat())go('/chat',true)
    notify(archived?tr('Chat dipindahkan ke arsip.','Chat archived.'):tr('Chat dikembalikan ke riwayat.','Chat restored.'))
  }
  function clear() {
    if (account&&!privateChat)clearOffline();
    if (!privateChat)
      void purgePictures(
        ref.current.threads.flatMap((t) =>
          t.entries.filter((e) => e.illustrated).map((e) => e.id),
        ),
        account?.id,
      );
    interrupt();
    update(fresh());
    if (isChat()) go("/chat", true);
    sync(async (owner) => {
      await api.clear(owner);
      revisions.current.clear();
    });
    notify(tr("Riwayat dihapus.", "History cleared."));
  }
  const guestChats = account ? [] : (memory.current || ref.current).threads;
  async function confirm(token: string) {
    completeAuth(await api.confirm(token, guestChats));
  }
  function completeAuth(access: Access) {
    const { recoveryCode, ...result } = access;
    const previous = memory.current || ref.current;
    const guest = account ? [] : previous.threads;
    if (result.transferred) {
      writeLocal(guestKey, null);
      const made = guest.flatMap((t) =>
        t.entries.filter((e) => e.illustrated).map((e) => e.id),
      );
      void (result.account
        ? claimPictures(made, result.account.id)
        : purgePictures(made));
    }
    const id = result.transferred ? previous.current : "";
    adopt(result, id);
    go(chatRoute(id), true);
    showRecovery(recoveryCode || "");
    if (result.registered) setWelcome(result.account?.name || "");
    writeLocal("nurza:session", uid());
  }
  async function logout(all = false, confirmation?: string) {
    if (!account) return;
    stop();
    await saves.current;
    clearOffline();
    if (confirmation) await api.removeAccount(account.id, confirmation);
    else await api.logout(account.id, all);
    adopt({ ...identity, account: null, threads: [], quota: null });
    go("/", true);
    setWelcome("");
    if (identity.authMode === "public") await checkQuota();
    writeLocal("nurza:session", uid());
    notify(confirmation ? tr("Akun dihapus.", "Account deleted.") : tr("Anda telah keluar.", "You’ve signed out."));
  }
  async function rename(name: string) {
    if (!account) return;
    const updated = await api.rename(account.id, name);
    setIdentity(i => i.account?.id===updated.id?{...i,account:updated}:i);
    notify(tr("Nama diperbarui.", "Name updated."));
  }
  function attach(files: Attachment[]) {
    const all = [...ref.current.files, ...files];
    const error = attachmentError(all);
    if (error) {
      notify(error);
      return false;
    }
    update({ files: all });
    return true;
  }
  async function send(
    override?: string,
    redo = false,
    editId?: string,
    fromHome = false,
  ) {
    if (!ready) return;
    if (!navigator.onLine||!connected){
      notify(tr('Pesan belum dikirim. Sambungkan lagi, lalu tekan Kirim.', 'Message not sent. Reconnect and press Send.'));
      return;
    }
    if (exhausted) {
      notify(tr("Daftar atau masuk untuk melanjutkan percakapan.", "Sign up or sign in to continue chatting."));
      return;
    }
    const d = ref.current;
    const selected = fromHome
      ? undefined
      : d.threads.find((t) => t.id === d.current);
    const history = selected?.entries || [];
    if (history.at(-1)?.pending) return;
    const idx = editId
      ? history.findIndex((e) => e.id === editId && e.role === "user")
      : -1;
    if (editId && idx < 0) return;
    const original = redo ? history.at(-2) : editId ? history[idx] : undefined;
    if (redo && original?.role !== "user") return;
    const prompt = (redo ? original?.body || "" : (override ?? d.draft)).trim();
    const files = (original ? original.files : override ? [] : d.files) ?? [];
    if (!prompt && !files.length) return;
    if (containsSecret(prompt) || sensitiveFiles(files)) {
      notify(
        "Pesan belum dikirim. Hapus data pribadi atau kode akses dari pesan dan lampiran.",
      );
      return;
    }
    const invalid = attachmentError(files);
    if (invalid) {
      notify(invalid);
      return;
    }
    const expired = files.some(
      (f) =>
        f.kind !== "link" &&
        ((!f.thumb && !f.text) || (!!f.expires && f.expires < Date.now())),
    );
    if (expired) {
      notify(tr("Lampiran sudah tidak tersedia. Tambahkan lagi berkasnya.", "This file is no longer available. Attach it again."));
      return;
    }
    const context = redo
      ? history.slice(0, -2)
      : editId
        ? history.slice(0, idx).map((e) => ({ ...e, id: uid(), saved: false }))
        : history;
    const requested = redo ? history.at(-1)?.mode || mode : mode;
    // Server decides whether a general question needs image generation.
    const useMode = requested;
    if (!device.images&&useMode==='image'){notify(tr('Aktifkan pembuatan gambar di Pengaturan untuk memakai mode ini.', 'Turn on image creation in Settings to use this mode.'));return}
    if (!device.web&&(useMode==='research'||files.some(f=>f.kind==='link'))){notify(tr('Aktifkan pencarian web di Pengaturan untuk memakai riset atau tautan.', 'Turn on web search in Settings to use research or links.'));return}
    const automaticImage = !!(redo && history.at(-1)?.automaticImage);
    if (useMode === "image" && files.some((f) => f.kind !== "image")) {
      notify(tr("Untuk membuat gambar, gunakan lampiran foto saja.", "Only attach pictures for image creation."));
      return;
    }
    if (useMode === "image" && prompt.length > 2400) {
      notify(tr("Ringkas deskripsi gambar hingga 2.400 karakter.", "Use up to 2,400 characters for your image description."));
      return;
    }
    // Jangan timpa satu-satunya PNG jika percobaan baru ditolak karena kuota atau gagal.
    const keepPicture = redo && history.at(-1)?.illustrated;
    const user: Entry = redo
      ? keepPicture
        ? { ...original!, id: uid() }
        : original!
      : {
          id: uid(),
          role: "user",
          body:
            prompt ||
            (useMode === "image"
              ? "Buat ilustrasi dari gambar referensi ini."
              : "Bantu bahas lampiran ini."),
          files,
        };
    const threadId = editId ? uid() : selected?.id || uid(),
      id = uid(),
      now = Date.now();
    const next: Chat = {
      id: threadId,
      project:
        fromHome || privateChat
          ? undefined
          : selected
            ? selected.project
            : d.project,
      title:
        (!editId && selected?.title) ||
        user.body.replace(/\s+/g, " ").slice(0, 80),
      updated: now,
      pinned: !editId && selected?.pinned,
      entries: [
        ...(keepPicture ? history : context),
        user,
        {
          id,
          role: "nurza",
          pending: true,
          body: "",
          automaticImage,
          mode: useMode,
          level,
          started: now,
        },
      ],
    };
    dismissMemory();
    const ctrl = new AbortController();
    controllers.current.set(id, ctrl);
    if (mode === "image") setMode("chat");
    update({
      threads: [next, ...d.threads.filter((c) => c.id !== threadId)],
      current: threadId,
      draft: redo ? d.draft : "",
      files: redo ? d.files : [],
    });
    if (!privateChat) persist(next);
    if (
      location.pathname !== "/embed" &&
      location.pathname !== "/kampus" &&
      !privateChat
    )
      go(chatRoute(threadId));
    if (fromHome && privateChat) go("/chat");
    const timeout = window.setTimeout(
      () => ctrl.abort(),
      useMode === "research" ? 300000 : answerTimeoutMs,
    );
    function alive() {
      return controllers.current.get(id) === ctrl;
    }
    try {
      const reply = await answer(
        {
          automaticImage,
          ...(!device.web?{noWeb:true}:{}),
          ...(!device.images?{noImages:true}:{}),
          prompt: user.body,
          attachments: files,
          history: context,
          mode: useMode,
          level,
          temporary: privateChat,
          newConversation: !redo && (!selected || !!editId),
        },
        ctrl.signal,
        (delta) => {
          if (alive()) editEntry(id, delta, false, threadId);
        },
        (quota) => {
          if (alive()) {
            newQuota(quota);
            writeLocal("nurza:quota", uid());
          }
        },
        account?.id,
        notice=>{if(alive()&&account&&owner.current?.id===account.id&&!memory.current)setMemoryNotice({entry:id,notice})},
      );
      if(alive()&&!privateChat)answerReady()
      if (alive() && reply.picture && !privateChat) {
        const cached = await cachePicture(id, reply.picture, account?.id);
        if (!alive()) {
          if (cached) void purgePictures([id], account?.id);
          return;
        }
        if (!cached) {
          reply.sessionOnly = true;
          notify(
            "Penyimpanan browser tidak tersedia. Unduh PNG sebelum menutup tab.",
          );
        }
      }
      if (alive())
        editEntry(
          id,
          {
            ...reply,
            pending: false,
            stage: undefined,
            done: Date.now(),
            tookMs: Date.now() - now,
          },
          true,
          threadId,
        );
    } catch (err) {
      if (alive()) {
        if (
          err instanceof RequestError &&
          ["guest_limit", "guest_session"].includes(err.code)
        )
          void checkQuota();
        if (err instanceof RequestError && err.status === 401 && account) {
          void load();
          notify(tr("Sesi berakhir. Masuk kembali.", "Session expired. Sign in again."));
          return;
        }
        const prior = ref.current.threads
          .find((t) => t.id === threadId)
          ?.entries.find((e) => e.id === id)?.body;
        const message = ctrl.signal.aborted
          ? "Batas waktu jawaban tercapai."
          : errorText(err);
        editEntry(
          id,
          {
            body: prior ? prior + "\n\n" + message : message,
            pending: false,
            error: true,
            ...(err instanceof RequestError && err.imageMode ? {mode: "image" as const, automaticImage: true} : {}),
            stage: undefined,
          },
          true,
          threadId,
        );
      }
    } finally {
      clearTimeout(timeout);
      controllers.current.delete(id);
    }
  }
  return {
    ...profile,device,configure,originals,
    account,
    current,
    data,
    round,
    exhausted,
    completeAuth,
    guestChats,
    memoryNotice,
    dismissMemory,
    recoveryCode,
    hideRecovery: () => showRecovery(""),
    responding,
    privateChat,
    identity,
    ready,
    connected,
    notice,
    welcome,
    syncError,
    mode,
    level,
    notify,
    update,
    setMode,
    setLevel,
    editEntry,
    stop,
    send,
    choose,
    attach,
    patch,
    archive,
    remove,
    ephemeral,
    clear,
    logout,
    rename,
    confirm,
    endWelcome: () => setWelcome(""),
    refresh: load,
  };
}
export type Session = ReturnType<typeof useSession>;
export type Common = {
  model: Session;
  modal: (o: Overlay, target?: string, file?: File) => void;
};
