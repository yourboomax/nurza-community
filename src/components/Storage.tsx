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
  en?: boolean;
  onAttached?: () => void;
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

export function Storage({ model, owner, initialFile, close, onAttached, en=false }: Props) {
  const tr=(id:string,english:string)=>en?english:id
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
    void run(tr("Memuat berkas…", "Loading files…"), (signal) => load(signal, page));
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
    void run(tr("Menyimpan berkas…", "Saving file…"), async (signal) => {
      const saved = await api.storeFile(owner, file, signal);
      if (signal.aborted) return;
      writeLocal(changeKey, uid());
      pick(undefined);
      inform(
        saved.duplicate
          ? tr("Berkas yang sama sudah tersimpan sebagai ", "This file is already saved as ") +
              saved.file.name +
              tr(". Kuota tidak bertambah.", ". No additional storage was used.")
          : tr("Berkas disimpan di akun.", "File saved to your account."),
      );
      await load(signal, 0);
    });
  }
  function discard(item: StoredFile) {
    void run(tr("Menghapus berkas…", "Deleting file…"), async (signal) => {
      await api.deleteFile(owner, item.id, signal);
      if (signal.aborted) return;
      writeLocal(changeKey, uid());
      confirm("");
      inform(tr("Berkas dihapus dari akun.", "File deleted from your account."));
      await load(signal, currentPage.current);
    });
  }
  function retrieve(item: StoredFile, attach: boolean) {
    void run(
      attach ? tr("Menyiapkan lampiran…", "Preparing attachment…") : tr("Mengunduh berkas…", "Downloading file…"),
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
          inform(tr("Unduhan dimulai.", "Download started."));
          return;
        }
        const prior = model.data.files;
        if (prior.length >= config.attachmentLimit)
          throw Error(
            tr("Lepas salah satu lampiran. Maksimal tiga lampiran per pesan.", "Remove an attachment. Up to three per message."),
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
          onAttached?.()
          requestAnimationFrame(focusChat);
        }
      },
    );
  }

  const locked = !!busy;
  return (
    <section className="storage-panel" aria-label={tr("Penyimpanan akun", "Account storage")}>
      <div className="storage-summary">
        <div className="storage-heading">
          <HardDrive size={18} />
          <h3>{tr('Penyimpanan','Storage')}</h3>
          <button
            className="icon-btn"
            type="button"
            aria-label={tr("Muat ulang berkas", "Reload files")}
            disabled={locked}
            onClick={() => refresh()}
          >
            <RefreshCw />
          </button>
        </div>
        {library && (
          <>
            <meter
              aria-label={tr("Penggunaan penyimpanan", "Storage usage")}
              aria-valuetext={
                formatBytes(library.used) +
                tr(" dari ", " of ") +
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
                <b>{formatBytes(library.used)}</b> {tr("dari","of")}{" "}
                {formatBytes(library.limit)}
              </span>
              <span>
                {library.remaining
                  ? tr("Tersisa ", "Available ") + formatBytes(library.remaining)
                  : tr("Penuh", "Full")}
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
        aria-label={tr("Pilih berkas untuk akun", "Choose a file for your account")}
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
              aria-label={tr("Batalkan pilihan berkas", "Clear file selection")}
              type="button"
              disabled={locked}
              onClick={() => select()}
            >
              <X />
            </button>
          </div>
          <p>
            {tr('Berkas asli akan disimpan di akun hingga Anda menghapus berkas atau akun. Pastikan isinya boleh disimpan.','The original will stay in your account until you delete the file or account. Make sure you have permission to store its contents.')}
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
              {tr('Batal','Cancel')}
            </button>
            <button
              className="primary"
              type="button"
              disabled={locked || !!invalid || !library}
              onClick={() => upload(candidate)}
            >
              {tr('Simpan ke akun','Save to account')}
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
            {tr('Pilih berkas','Choose file')}
          </button>
          <small>
            {tr("Foto hingga 5 MB. PDF, DOCX, teks atau kode hingga 10 MB.", "Images up to 5 MB. PDFs, DOCX, text or code up to 10 MB.")}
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
            <h3>{tr("Tersimpan", "Saved")}</h3>
            <span>{library.count} {tr('berkas',library.count===1?'file':'files')}</span>
          </div>
          {library.count === 0 ? (
            <div className="storage-empty">
              <p>{tr("Belum ada berkas tersimpan.", "No saved files yet.")}</p>
              <small>
                {tr('Pilih berkas untuk memakainya lagi dari perangkat lain. Lampiran biasa tidak disimpan otomatis.','Choose a file to reuse it on other devices. Regular attachments are not saved automatically.')}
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
                          {en?new Date(item.createdAt).toLocaleDateString("en-US",{dateStyle:'medium'}):date.format(new Date(item.createdAt))}
                        </small>
                      </span>
                      <div className="storage-tools">
                        <button
                          type="button"
                          className="icon-btn"
                          title={tr("Lampirkan ke draf", "Attach to draft")}
                          aria-label={tr("Lampirkan ", "Attach ") + item.name}
                          disabled={locked}
                          onClick={() => retrieve(item, true)}
                        >
                          <Paperclip />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          title="Unduh"
                          aria-label={tr("Unduh ", "Download ") + item.name}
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
                          aria-label={tr("Hapus ", "Delete ") + item.name}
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
                          {tr('Hapus','Delete')} “{item.name}” {tr('dari akun? Pesan, kutipan dalam chat, dan salinan yang sudah diunduh tetap ada.','from your account? Messages, chat excerpts and downloaded copies will remain.')}
                        </p>
                        <div className="actions">
                          <button
                            type="button"
                            className="secondary"
                            disabled={locked}
                            onClick={() => confirm("")}
                          >
                            {tr('Batal','Cancel')}
                          </button>
                          <button
                            type="button"
                            className="danger"
                            disabled={locked}
                            onClick={() => discard(item)}
                          >
                            {tr("Hapus berkas", "Delete file")}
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
                aria-label={tr("Halaman sebelumnya", "Previous page")}
                disabled={locked || !library.page}
                onClick={() => refresh(library.page - 1)}
              >
                <ChevronLeft />
              </button>
              <small>
                {library.page + 1} {tr("dari","of")}{" "}
                {Math.ceil(library.count / filePageSize)}
              </small>
              <button
                type="button"
                className="icon-btn"
                aria-label={tr("Halaman berikutnya", "Next page")}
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
              {tr('Gunakan ikon penjepit untuk melampirkan berkas ke draf. Menghapus chat tidak menghapus berkas akun.','Use the paperclip to attach files to a draft. Deleting a chat leaves account files in place.')}
            </small>
          )}
        </>
      )}
    </section>
  );
}
