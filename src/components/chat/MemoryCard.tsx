import { useState } from "react";
import { Brain, Check, Pencil } from "lucide-react";
import type { MemoryNotice } from "../../../shared/memory.ts";
import { api, errorText, RequestError } from "../../services/api";
import "./memory-card.css";

type Props = {
  owner: string;
  notice: MemoryNotice;
  dismiss: () => void;
  notify: (message: string) => void;
};
export function MemoryCard({ owner, notice, dismiss, notify }: Props) {
  const [draft, setDraft] = useState(notice.text);
  const [editing, edit] = useState(false);
  const [busy, lock] = useState(false);
  const [error, warn] = useState("");
  const previous = notice.kind === "ask" ? notice.previous : undefined;
  async function apply() {
    if (busy) return;
    lock(true);
    warn("");
    try {
      if (notice.kind === "saved") {
        await api.deleteMemory(owner, notice.id, notice.text);
        notify("Penyimpanan memori dibatalkan.");
      } else {
        await api.saveMemory(owner, draft.trim(), previous?.id, previous?.text);
        notify(previous ? "Memori diperbarui." : "Memori disimpan.");
      }
      dismiss();
    } catch (e) {
      warn(
        e instanceof RequestError && e.status === 422
          ? "Periksa isi dan batas 10 catatan di Pengaturan."
          : errorText(e),
      );
    } finally {
      lock(false);
    }
  }
  return (
    <aside className="memory-card" aria-label="Memori NURZA">
      <div className="memory-title">
        {notice.kind === "saved" ? <Check size={17} /> : <Brain size={17} />}
        <strong>
          {notice.kind === "saved"
            ? "Memori tersimpan otomatis"
            : notice.kind === "full"
              ? "Memori penuh"
              : previous
                ? "Perbarui memori ini?"
                : "Ingat untuk chat berikutnya?"}
        </strong>
      </div>
      {notice.kind === "full" ? (
        <p>
          Kelola 10 catatan Anda di Pengaturan → Memori &amp; akses offline.
        </p>
      ) : (
        <>
          {previous && <small>Sebelumnya: {previous.text}</small>}
          {editing ? (
            <textarea
              aria-label="Sunting usulan memori"
              maxLength={240}
              rows={3}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              autoFocus
              disabled={busy}
            />
          ) : (
            <p dir="auto">{notice.text}</p>
          )}
          {notice.kind === "ask" && (
            <small>
              Jika disimpan, catatan ikut dikirim ke model untuk menyesuaikan
              jawaban.
            </small>
          )}
        </>
      )}
      {error && <small role="alert">{error}</small>}
      <div className="memory-actions">
        {notice.kind === "ask" && !editing && (
          <button
            type="button"
            className="plain"
            onClick={() => edit(true)}
            disabled={busy}
          >
            <Pencil size={14} />
            Sunting
          </button>
        )}
        <button
          type="button"
          className="plain"
          onClick={dismiss}
          disabled={busy}
        >
          {notice.kind === "ask" ? "Lewati" : "Tutup"}
        </button>
        {notice.kind !== "full" && (
          <button
            type="button"
            className={notice.kind === "saved" ? "secondary" : "primary"}
            disabled={busy || !draft.trim()}
            onClick={() => void apply()}
          >
            {busy
              ? "Memproses…"
              : notice.kind === "saved"
                ? "Batalkan"
                : previous
                  ? "Perbarui memori"
                  : "Simpan memori"}
          </button>
        )}
      </div>
    </aside>
  );
}
