import { useEffect, useRef, useState } from "react";
import {
  ArrowDownToLine,
  ChevronLeft,
  ChevronRight,
  FileImage,
  FileText,
  FileUp,
  HardDrive,
  Paperclip,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { api, errorText, RequestError } from "../services/api";
import { readAttachment, attachmentError } from "../services/files";
import { config } from "../config";
import { focusChat } from "../lib/actions";
import { uid, writeLocal } from "../services/local";
import type { Session } from "../chat/useSession";
import {
  formatBytes,
  filePageSize,
  storageAccept,
  storageProblem,
  storageType,
  type Library,
  type StoredFile,
} from "../../shared/storage.ts";
import "../styles/storage.css";

type Props = {
  model: Session;
  owner: string;
  initialFile?: File;
  close: () => void;
};
const changeKey = "nurza:files-changed";
const date = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

export function Storage({ model, owner, initialFile, close }: Props) {
  const [library, show] = useState<Library>();
  const [candidate, pick] = useState<File | undefined>(initialFile);
  const [remove, confirm] = useState("");
  const [busy, working] = useState(""),
    [feedback, inform] = useState(""),
    [error, fail] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const task = useRef<AbortController | null>(null);
  const currentPage = useRef(0);

  async function load(signal: AbortSignal, page: number) {
    let data = await api.files(owner, page, signal);
    if (signal.aborted) return;
    if (page > 0 && !data.files.length)
      data = await api.files(owner, 0, signal);
    if (signal.aborted) return;
    currentPage.current = data.page;
    show(data);
  }
  async function run(
    label: string,
    action: (signal: AbortSignal) => Promise<void>,
  ) {
    if (task.current) return;
    const controller = new AbortController();
    task.current = controller;
    const { signal } = controller;
    fail("");
    inform("");
    working(label);
    try {
      await action(signal);
    } catch (e) {
      if (signal.aborted) return;
      fail(
        e instanceof RequestError
          ? errorText(e)
          : e instanceof Error && !(e instanceof TypeError)
            ? e.message
            : errorText(e),
      );
      if (e instanceof RequestError && [404, 413].includes(e.status)) {
        confirm("");
        await load(signal, currentPage.current).catch(() => {});
      }
      if (e instanceof RequestError && e.status === 401) show(undefined);
    } finally {
      if (task.current === controller) {
        task.current = null;
        working("");
      }
    }
  }
  const refresh = (page = currentPage.current) =>
    void run("Memuat berkas…", (signal) => load(signal, page));
  useEffect(() => {
    refresh(0);
    const changed = (event: StorageEvent) => {
      if (event.key === changeKey) refresh();
    };
    const visible = () => {
      if (!document.hidden) refresh();
    };
    window.addEventListener("storage", changed);
    document.addEventListener("visibilitychange", visible);
    return () => {
      task.current?.abort();
      task.current = null;
      window.removeEventListener("storage", changed);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [owner]);

  function select(file?: File) {
    pick(file);
    fail("");
    inform("");
    confirm("");
  }
  const invalid = candidate
    ? storageProblem(candidate.name, candidate.size)
    : "";
  function upload(file: File) {
    void run("Menyimpan berkas…", async (signal) => {
      const saved = await api.storeFile(owner, file, signal);
      if (signal.aborted) return;
      writeLocal(changeKey, uid());
      pick(undefined);
      inform(
        saved.duplicate
          ? "Berkas yang sama sudah tersimpan sebagai " +
              saved.file.name +
              ". Kuota tidak bertambah."
          : "Berkas disimpan di akun.",
      );
      await load(signal, 0);
    });
  }
  function discard(item: StoredFile) {
    void run("Menghapus berkas…", async (signal) => {
      await api.deleteFile(owner, item.id, signal);
      if (signal.aborted) return;
      writeLocal(changeKey, uid());
      confirm("");
      inform("Berkas dihapus dari akun.");
      await load(signal, currentPage.current);
    });
  }
  function retrieve(item: StoredFile, attach: boolean) {
    void run(
      attach ? "Menyiapkan lampiran…" : "Mengunduh berkas…",
      async (signal) => {
        const file = await api.loadFile(owner, item, signal);
        if (signal.aborted) return;
        if (!attach) {
          // Always download a binary blob, even for HTML, JavaScript or XML.
          const url = URL.createObjectURL(
            new Blob([file], { type: "application/octet-stream" }),
          );
          const a = document.createElement("a");
          a.download = file.name;
          a.href = url;
          a.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 30000);
          inform("Unduhan dimulai.");
          return;
        }
        const prior = model.data.files;
        if (prior.length >= config.attachmentLimit)
          throw Error(
            "Lepas salah satu lampiran. Maksimal tiga lampiran per pesan.",
          );
        const remainingPages =
          config.pageLimit -
          prior.reduce((n, f) => n + (f.text?.length || 0), 0);
        const attachment = await readAttachment(file, {
          signal,
          remainingPages,
          progress: (text) => {
            if (!signal.aborted) working(text);
          },
        });
        if (signal.aborted) return;
        const problem = attachmentError([...prior, attachment]);
        if (problem) throw Error(problem);
        if (model.attach([attachment])) {
          close();
          requestAnimationFrame(focusChat);
        }
      },
    );
  }

  const locked = !!busy;
  return (
    <section className="storage-panel" aria-label="Penyimpanan akun">
      <div className="storage-summary">
        <div className="storage-heading">
          <HardDrive size={18} />
          <h3>Penyimpanan</h3>
          <button
            className="icon-btn"
            type="button"
            aria-label="Muat ulang berkas"
            disabled={locked}
            onClick={() => refresh()}
          >
            <RefreshCw />
          </button>
        </div>
        {library && (
          <>
            <meter
              aria-label="Penggunaan penyimpanan"
              aria-valuetext={
                formatBytes(library.used) +
                " dari " +
                formatBytes(library.limit)
              }
              min={0}
              max={library.limit}
              low={library.limit * 0.8}
              high={library.limit * 0.95}
              optimum={0}
              value={library.used}
            />
            <div className="storage-values">
              <span>
                <b>{formatBytes(library.used)}</b> dari{" "}
                {formatBytes(library.limit)}
              </span>
              <span>
                {library.remaining
                  ? "Tersisa " + formatBytes(library.remaining)
                  : "Penuh"}
              </span>
            </div>
          </>
        )}
      </div>
      <input
        type="file"
        hidden
        ref={input}
        accept={storageAccept}
        aria-label="Pilih berkas untuk akun"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) select(file);
        }}
      />
      {candidate ? (
        <div className="storage-confirm">
          <div className="storage-row">
            <FileUp />
            <span>
              <b>{candidate.name}</b>
              <small>{formatBytes(candidate.size)}</small>
            </span>
            <button
              className="icon-btn"
              aria-label="Batalkan pilihan berkas"
              type="button"
              disabled={locked}
              onClick={() => select()}
            >
              <X />
            </button>
          </div>
          <p>
            Berkas asli akan disimpan di akun hingga Anda menghapus berkas atau
            akun. Pastikan isinya boleh disimpan.
          </p>
          {invalid && (
            <div role="alert" className="inline-error">
              {invalid}
            </div>
          )}
          <div className="actions">
            <button
              className="secondary"
              type="button"
              disabled={locked}
              onClick={() => select()}
            >
              Batal
            </button>
            <button
              className="primary"
              type="button"
              disabled={locked || !!invalid || !library}
              onClick={() => upload(candidate)}
            >
              Simpan ke akun
            </button>
          </div>
        </div>
      ) : (
        <div className="storage-add">
          <button
            type="button"
            className="primary"
            onClick={() => input.current?.click()}
            disabled={!library || locked}
          >
            <FileUp size={17} />
            Pilih berkas
          </button>
          <small>
            Foto hingga 5 MB. PDF, DOCX, teks atau kode hingga 10 MB.
          </small>
        </div>
      )}
      <div role="status" className="storage-status">
        {busy || feedback}
      </div>
      {error && (
        <div role="alert" className="inline-error">
          {error}
        </div>
      )}
      {library && (
        <>
          <div className="storage-heading">
            <h3>Tersimpan</h3>
            <span>{library.count} berkas</span>
          </div>
          {library.count === 0 ? (
            <div className="storage-empty">
              <p>Belum ada berkas tersimpan.</p>
              <small>
                Pilih berkas untuk memakainya lagi dari perangkat lain. Lampiran
                biasa tidak disimpan otomatis.
              </small>
            </div>
          ) : (
            <ul className="storage-list">
              {library.files.map((item) => {
                const Icon = storageType(item.name).startsWith("image/")
                  ? FileImage
                  : FileText;
                return (
                  <li key={item.id}>
                    <div className="storage-row">
                      <Icon aria-hidden="true" />
                      <span>
                        <b title={item.name}>{item.name}</b>
                        <small>
                          {formatBytes(item.bytes)} ·{" "}
                          {date.format(new Date(item.createdAt))}
                        </small>
                      </span>
                      <div className="storage-tools">
                        <button
                          type="button"
                          className="icon-btn"
                          title="Lampirkan ke draf"
                          aria-label={"Lampirkan " + item.name}
                          disabled={locked}
                          onClick={() => retrieve(item, true)}
                        >
                          <Paperclip />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          title="Unduh"
                          aria-label={"Unduh " + item.name}
                          disabled={locked}
                          onClick={() => retrieve(item, false)}
                        >
                          <ArrowDownToLine />
                        </button>
                        <button
                          type="button"
                          className="icon-btn danger-text"
                          title="Hapus"
                          aria-expanded={remove === item.id}
                          aria-label={"Hapus " + item.name}
                          disabled={locked}
                          onClick={() => {
                            select();
                            confirm(remove === item.id ? "" : item.id);
                          }}
                        >
                          <Trash2 />
                        </button>
                      </div>
                    </div>
                    {remove === item.id && (
                      <div className="storage-confirm">
                        <p>
                          Hapus “{item.name}” dari akun? Pesan, kutipan dalam
                          chat, dan salinan yang sudah diunduh tetap ada.
                        </p>
                        <div className="actions">
                          <button
                            type="button"
                            className="secondary"
                            disabled={locked}
                            onClick={() => confirm("")}
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            className="danger"
                            disabled={locked}
                            onClick={() => discard(item)}
                          >
                            Hapus berkas
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {library.count > filePageSize && (
            <div className="storage-paging">
              <button
                type="button"
                className="icon-btn"
                aria-label="Halaman sebelumnya"
                disabled={locked || !library.page}
                onClick={() => refresh(library.page - 1)}
              >
                <ChevronLeft />
              </button>
              <small>
                {library.page + 1} dari{" "}
                {Math.ceil(library.count / filePageSize)}
              </small>
              <button
                type="button"
                className="icon-btn"
                aria-label="Halaman berikutnya"
                disabled={
                  locked || (library.page + 1) * filePageSize >= library.count
                }
                onClick={() => refresh(library.page + 1)}
              >
                <ChevronRight />
              </button>
            </div>
          )}
          {library.count > 0 && (
            <small>
              Gunakan ikon penjepit untuk melampirkan berkas ke draf. Menghapus
              chat tidak menghapus berkas akun.
            </small>
          )}
        </>
      )}
    </section>
  );
}
