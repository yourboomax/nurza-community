import { useEffect, useId, useRef, useState } from "react";
import {
  FileArchive,
  FileText,
  Image as Photo,
  Code2,
  Search,
  X,
} from "lucide-react";
import type { Attachment } from "../../types";
import type { OpenZip } from "../../services/archive";
import { config } from "../../config";
import "../../styles/archive.css";

export type SelectionRequest = {
  file: File;
  prior: Attachment[];
  finish: (value: Attachment[] | null) => void;
};
type Reader = typeof import("../../services/archive");
const size = (bytes: number) =>
  bytes < 1024
    ? bytes + " B"
    : bytes < 1048576
      ? Math.ceil(bytes / 1024) + " KB"
      : (bytes / 1048576).toLocaleString("id-ID", {
          maximumFractionDigits: 1,
        }) + " MB";
export function ArchivePicker({
  request,
  onDone,
}: {
  request: SelectionRequest;
  onDone: SelectionRequest["finish"];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const [ready, show] = useState<{ archive: OpenZip; reader: Reader } | null>(
    null,
  );
  const [chosen, choose] = useState(new Set<string>());
  const [query, search] = useState("");
  const [error, fail] = useState("");
  const [busy, work] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const slots = config.attachmentLimit - request.prior.length;
  useEffect(() => {
    const el = dialog.current!;
    const abort = new AbortController();
    controller.current = abort;
    el.showModal();
    let opened: OpenZip | undefined;
    async function prepare() {
      const reader = await import("../../services/archive");
      if (abort.signal.aborted) return;
      const archive = await reader.openZip(request.file);
      if (abort.signal.aborted) {
        await archive.close();
        return;
      }
      opened = archive;
      show({ archive, reader });
      choose(new Set());
    }
    void prepare().catch((e) => {
      if (!abort.signal.aborted)
        fail(e.message || "Arsip ini tidak bisa dibaca.");
    });
    return () => {
      abort.abort();
      void opened?.close();
      el.close();
    };
  }, [request, slots]);
  const all = ready?.archive.items ?? [];
  const available = all.filter((i) =>
    i.path.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const selected = all.filter((i) => chosen.has(i.path));
  const issue = chosen.size
    ? ready?.reader.selectionError(selected, slots)
    : "";
  const full =
    available.length > 0 && available.every((i) => chosen.has(i.path));
  const edit = (paths: string[], checked: boolean) => {
    const next = new Set(chosen);
    for (const path of paths) {
      if (checked) next.add(path);
      else next.delete(path);
    }
    fail("");
    choose(next);
  };
  function cancel() {
    controller.current?.abort();
    onDone(null);
  }
  async function confirm() {
    const signal = controller.current?.signal;
    if (!ready || issue || !chosen.size || busy || !signal || signal.aborted)
      return;
    work(true);
    fail("");
    try {
      const picked = await ready.archive.read(chosen, request.prior, signal);
      if (!signal.aborted) onDone(picked);
    } catch (e) {
      if (!signal.aborted)
        fail(e instanceof Error ? e.message : "Berkas gagal dibaca.");
    } finally {
      if (!signal.aborted) work(false);
    }
  }
  return (
    <dialog
      className="pop-window zip-picker"
      ref={dialog}
      aria-labelledby={title}
      onCancel={(e) => {
        e.preventDefault();
        cancel();
      }}
    >
      <div className="pop-content">
        <div className="dialog-heading">
          <FileArchive />
          <h2 id={title}>Pilih isi ZIP</h2>
          <button
            className="icon-btn close"
            aria-label="Tutup pilihan ZIP"
            onClick={cancel}
          >
            <X />
          </button>
        </div>
        <strong title={request.file.name}>{request.file.name}</strong>
        <p>
          ZIP dibuka di perangkat ini. Hanya pilihan Anda yang disertakan saat
          pesan dikirim.
        </p>
        {!ready && !error && <p role="status">Membaca daftar berkas…</p>}
        {ready && (
          <>
            {all.length > 7 && (
              <label className="result-query">
                <Search size={16} />
                <input
                  aria-label="Cari berkas ZIP"
                  type="search"
                  placeholder="Cari berkas atau folder"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
            )}
            <div className="zip-count">
              <span aria-live="polite">
                {chosen.size} dari {all.length} dipilih
              </span>
              <button
                type="button"
                disabled={busy || !available.length}
                onClick={() =>
                  edit(
                    available.map((i) => i.path),
                    !full,
                  )
                }
              >
                {full ? "Lepas" : "Pilih"} {query ? "hasil" : "semua"}
              </button>
            </div>
            <div className="zip-files" role="group" aria-label="Isi arsip">
              {available.map(({ path, kind, bytes }) => {
                const Icon =
                  kind === "image"
                    ? Photo
                    : kind === "document"
                      ? FileText
                      : Code2;
                return (
                  <label key={path}>
                    <input
                      type="checkbox"
                      aria-label={path}
                      checked={chosen.has(path)}
                      disabled={busy}
                      onChange={(e) => edit([path], e.target.checked)}
                    />
                    <Icon size={17} />
                    <span dir="auto">{path}</span>
                    <small>{size(bytes)}</small>
                  </label>
                );
              })}
              {!available.length && <p>Tidak ada berkas yang cocok.</p>}
            </div>
            {ready.archive.skipped > 0 && (
              <small>
                {ready.archive.skipped} berkas dilewati karena tersembunyi,
                sensitif, terlalu besar, atau tidak didukung.
              </small>
            )}
          </>
        )}
        {(issue || error) && (
          <div className="inline-error" role="alert">
            {error || issue}
          </div>
        )}
        <div className="actions">
          <button className="secondary" onClick={cancel}>
            Batal
          </button>
          <button
            className="primary"
            disabled={!ready || !chosen.size || !!issue || busy}
            onClick={() => void confirm()}
          >
            {busy ? "Membaca…" : "Lampirkan pilihan"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
