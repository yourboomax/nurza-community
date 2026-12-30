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
}: {
  onChange: () => void;
  owner: string;
  threads: Chat[];
}) {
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
          ? "Gunakan satu kalimat pendek tanpa data pribadi, tautan atau kode akses. Maksimal 10 catatan."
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
        throw Error("Riwayat berubah. Coba lagi.");
      setUntil(offlineExpiry(owner));
    } catch (e) {
      setOfflineError(
        e instanceof Error && !(e instanceof DOMException)
          ? e.message
          : "Salinan tidak tersimpan. Periksa ruang dan izin penyimpanan browser.",
      );
    } finally {
      save(false);
    }
  }
  return (
    <div className="personal-preferences">
      {mode&&<>
       <label>Memori otomatis
        <select value={mode} disabled={busy} onChange={e=>void switchMode(e.target.value as MemoryMode)}>
         <option value="ask">Tanya dulu</option>
         <option value="auto">Simpan otomatis</option>
         <option value="off">Nonaktif</option>
        </select>
       </label>
       <p role="status">{mode==='off'?'Catatan lama tetap ada, tetapi tidak digunakan. NURZA tidak menawarkan catatan baru.':mode==='auto'?'Bahasa, gaya jawaban dan alat kerja yang dikenali disimpan langsung. Nama panggilan, profesi dan perubahan catatan tetap perlu konfirmasi.':'NURZA menawarkan catatan di chat. Hanya catatan yang Anda setujui yang disimpan.'}</p>
      </>}
      <h3>Catatan untuk NURZA{notes && ` · ${notes.length}/10`}</h3>
      <p>Jika memori aktif, catatan akun ikut dikirim ke model untuk menyesuaikan jawaban lintas chat. Jangan tulis data sensitif. Chat sementara, riset, gambar, dan lampiran tidak menggunakan memori.</p>
      {notes?.map((note) => (
        <div key={note.id} className="memory-row">
          <span dir="auto">{note.text}</span>
          <button
            type="button"
            className="icon-btn"
            aria-label="Sunting catatan"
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
            aria-label="Hapus catatan"
            disabled={busy}
            onClick={() => void change(note.id)}
          >
            <Trash2 size={17} />
          </button>
        </div>
      ))}
      {!notes && !error && <p role="status">Memuat catatan…</p>}
      {notes && (editing || notes.length < 10) && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void change();
          }}
        >
          <label>
            {editing ? "Sunting catatan" : "Catatan baru"}
            <input
              ref={field}
              autoComplete="off"
              value={value}
              disabled={busy}
              maxLength={240}
              placeholder="Misalnya: Saya suka contoh singkat."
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
                Batal
              </button>
            )}
            <button className="primary" disabled={busy || !value.trim()}>
              {editing ? "Simpan perubahan" : "Simpan catatan"}
            </button>
          </div>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      <h3>Riwayat offline di perangkat ini</h3>
      <p>
        Enkripsi salinan teks hingga 10 chat terakhir selama 24 jam. Tanpa
        lampiran atau chat sementara. Gunakan perangkat pribadi dan frasa yang
        berbeda dari kata sandi akun. Frasa ini tidak dikirim ke server dan
        tidak bisa dipulihkan.
      </p>
      {until && (
        <p role="status">
          Tersedia hingga {new Date(until).toLocaleString("id-ID")}. Untuk
          memperbarui setelah memuat ulang, buat salinan baru.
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
          Frasa offline
          <input
            name="phrase"
            type="password"
            minLength={12}
            maxLength={128}
            required
            autoComplete="new-password"
            placeholder="Minimal 12 karakter"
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
              Hapus salinan
            </button>
          )}
          <button className="primary" disabled={recording}>
            {recording
              ? "Menyimpan…"
              : until
                ? "Perbarui salinan"
                : "Simpan offline"}
          </button>
        </div>
      </form>
      {offlineError && <p role="alert">{offlineError}</p>}
    </div>
  );
}
