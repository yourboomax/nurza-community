import { useEffect, useRef, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import type { MemoryMode, MemoryNote } from "../../shared/memory.ts";
import type { Chat } from "../types";
import { api, errorText, RequestError } from "../services/api";
import {
  clearOffline,
  enableOffline,
  offlineExpiry,
} from "../services/offline";
import "./preferences.css";

export function Preferences({
  owner,
  threads,
  onChange,
  en=false,
}: {
  en?:boolean;
  onChange: () => void;
  owner: string;
  threads: Chat[];
}) {
  const tr=(id:string,english:string)=>en?english:id
  const [mode,setMode]=useState<MemoryMode>()
  const [notes, setNotes] = useState<MemoryNote[]>();
  const [value, setValue] = useState(""),
    [editing, edit] = useState("");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [until, setUntil] = useState(() => offlineExpiry(owner));
  const [offlineError, setOfflineError] = useState("");
  const [recording, save] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const controller = useRef(new AbortController());
  useEffect(() => {
    let active = true;
    const abort = controller.current;
    Promise.all([api.memories(owner),api.memoryMode(owner)])
      .then(([items,setting]) => {
        if (active) {setNotes(items);setMode(setting.mode)}
      })
      .catch((e) => {
        if (active) setError(errorText(e));
      });
    return () => {
      active = false;
      abort.abort();
    };
  }, [owner]);
  async function switchMode(next:MemoryMode){
    setBusy(true);setError('')
    try{
      const result=await api.memoryMode(owner,next)
      setMode(result.mode);onChange()
    }catch(e){setError(errorText(e))}finally{setBusy(false)}
  }
  async function change(remove?: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const items = remove
        ? await api.deleteMemory(owner, remove)
        : await api.saveMemory(owner, value.trim(), editing || undefined);
      setNotes(items);
      onChange();
      edit("");
      setValue("");
    } catch (e) {
      setError(
        e instanceof RequestError && e.status === 422
          ? tr("Gunakan satu kalimat pendek tanpa data pribadi, tautan atau kode akses. Maksimal 10 catatan.", "Use one short sentence without personal information, links or access codes. You can keep up to 10 notes.")
          : errorText(e),
      );
    } finally {
      setBusy(false);
    }
  }
  async function snapshot(form: HTMLFormElement) {
    if (recording) return;
    save(true);
    setOfflineError("");
    const pass = String(new FormData(form).get("phrase") || "");
    form.reset();
    try {
      if (
        !(await enableOffline(owner, threads, pass, controller.current.signal))
      )
        throw Error(tr("Riwayat berubah. Coba lagi.", "History changed. Please try again."));
      setUntil(offlineExpiry(owner));
    } catch (e) {
      setOfflineError(
        e instanceof Error && !(e instanceof DOMException)
          ? e.message
          : tr("Salinan tidak tersimpan. Periksa ruang dan izin penyimpanan browser.", "Could not save the copy. Check your browser storage space and permissions."),
      );
    } finally {
      save(false);
    }
  }
  return (
    <div className="personal-preferences">
      {mode&&<>
       <label>{tr("Memori otomatis", "Automatic memory")}
        <select value={mode} disabled={busy} onChange={e=>void switchMode(e.target.value as MemoryMode)}>
         <option value="ask">{tr("Tanya dulu", "Ask first")}</option>
         <option value="auto">{tr("Simpan otomatis", "Save automatically")}</option>
         <option value="off">{tr("Nonaktif", "Off")}</option>
        </select>
       </label>
       <p role="status">{mode==='off'?tr("Catatan lama tetap ada, tetapi tidak digunakan. NURZA tidak menawarkan catatan baru.", "Existing notes are kept but unused. NURZA will not suggest new notes."):mode==='auto'?tr("Bahasa, gaya jawaban dan alat kerja yang dikenali disimpan langsung. Nama panggilan, profesi dan perubahan catatan tetap perlu konfirmasi.", "Recognized languages, response styles and tools are saved automatically. Nicknames, occupations and edits still need your confirmation."):tr("NURZA menawarkan catatan di chat. Hanya catatan yang Anda setujui yang disimpan.", "NURZA suggests notes in chat and saves only those you approve.")}</p>
      </>}
      <h3>{tr("Catatan untuk NURZA", "Notes for NURZA")}{notes && ` · ${notes.length}/10`}</h3>
      <p>{tr("Jika memori aktif, catatan akun ikut dikirim ke model untuk menyesuaikan jawaban lintas chat. Jangan tulis data sensitif. Chat sementara, riset, gambar, dan lampiran tidak menggunakan memori.", "When memory is on, account notes go to the model to personalize answers across chats. Avoid sensitive details. Temporary chats, research, images and attachments do not use memory.")}</p>
      {notes?.map((note) => (
        <div key={note.id} className="memory-row">
          <span dir="auto">{note.text}</span>
          <button
            type="button"
            className="icon-btn"
            aria-label={tr("Sunting catatan", "Edit note")}
            disabled={busy}
            onClick={() => {
              edit(note.id);
              setValue(note.text);
              field.current?.focus();
            }}
          >
            <Pencil size={17} />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label={tr("Hapus catatan", "Delete note")}
            disabled={busy}
            onClick={() => void change(note.id)}
          >
            <Trash2 size={17} />
          </button>
        </div>
      ))}
      {!notes && !error && <p role="status">{tr("Memuat catatan…", "Loading notes…")}</p>}
      {notes && (editing || notes.length < 10) && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void change();
          }}
        >
          <label>
            {editing ? tr("Sunting catatan","Edit note") : tr("Catatan baru", "New note")}
            <input
              ref={field}
              autoComplete="off"
              value={value}
              disabled={busy}
              maxLength={240}
              placeholder={tr("Misalnya: Saya suka contoh singkat.", "For example, I like short examples.")}
              onChange={(e) => setValue(e.target.value)}
            />
          </label>
          <div className="actions">
            {editing && (
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  edit("");
                  setValue("");
                }}
              >
                {tr("Batal", "Cancel")}
              </button>
            )}
            <button className="primary" disabled={busy || !value.trim()}>
              {editing ? tr("Simpan perubahan", "Save changes") : tr("Simpan catatan", "Save note")}
            </button>
          </div>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      <h3>{tr("Riwayat offline di perangkat ini", "Offline history on this device")}</h3>
      <p>
        {tr('Enkripsi salinan teks hingga 10 chat terakhir selama 24 jam. Tanpa lampiran atau chat sementara. Gunakan perangkat pribadi dan frasa yang berbeda dari kata sandi akun. Frasa ini tidak dikirim ke server dan tidak bisa dipulihkan.', 'Keep an encrypted text copy of up to 10 recent chats for 24 hours. Attachments and temporary chats are excluded. Use a personal device and a passphrase different from your account password. The passphrase stays on this device and cannot be recovered.')}
      </p>
      {until && (
        <p role="status">
          {tr('Tersedia hingga','Available until')} {new Date(until).toLocaleString(en?'en-US':'id-ID')}. {tr('Untuk memperbarui setelah memuat ulang, buat salinan baru.','To update after reloading the page, create a new copy.')}
        </p>
      )}
      <form
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault();
          void snapshot(e.currentTarget);
        }}
      >
        <label>
          {tr("Frasa offline", "Offline passphrase")}
          <input
            name="phrase"
            type="password"
            minLength={12}
            maxLength={128}
            required
            autoComplete="new-password"
            placeholder={tr("Minimal 12 karakter", "At least 12 characters")}
          />
        </label>
        <div className="actions">
          {until && (
            <button
              type="button"
              disabled={recording}
              className="secondary"
              onClick={() => {
                clearOffline();
                setUntil(undefined);
                setOfflineError("");
              }}
            >
              {tr("Hapus salinan", "Delete copy")}
            </button>
          )}
          <button className="primary" disabled={recording}>
            {recording
              ? tr("Menyimpan…", "Saving…")
              : until
                ? tr("Perbarui salinan", "Update copy")
                : tr("Simpan offline", "Save offline")}
          </button>
        </div>
      </form>
      {offlineError && <p role="alert">{offlineError}</p>}
    </div>
  );
}
