import { useEffect, useId, useRef, useState } from "react";
import { Folder, FolderOpen, FolderPlus, Plus, X } from "lucide-react";
import { containsSecret } from "../../../shared/privacy.ts";
import type { Chat } from "../../types";

type ProjectsProps = {
  names: string[];
  selected?: string;
  create: () => void;
  choose: (project?: string) => void;
};
export function Projects({ names, selected, create, choose }: ProjectsProps) {
  return (
    <section className="projects" aria-label="Proyek">
      <div className="project-heading">
        <h2>Proyek</h2>
        <button
          type="button"
          title="Buat proyek"
          aria-label="Buat proyek"
          className="icon-btn"
          onClick={create}
        >
          <Plus />
        </button>
      </div>
      {!names.length && (
        <button className="first-project" type="button" onClick={create}>
          Belum ada proyek
        </button>
      )}
      {names.map((name) => (
        <button
          key={name}
          type="button"
          className="project-row"
          aria-pressed={selected === name}
          onClick={() => choose(selected === name ? undefined : name)}
          title={name}
        >
          {selected === name ? <FolderOpen /> : <Folder />}
          <span dir="auto">{name}</span>
        </button>
      ))}
    </section>
  );
}
type EditorProps = {
  names: string[];
  thread?: Chat;
  accept: (value: string) => void;
  close: () => void;
};
export function ProjectEditor({ names, thread, accept, close }: EditorProps) {
  const dlg = useRef<HTMLDialogElement>(null),
    heading = useId();
  const [name, set] = useState("");
  const clean = name.trim().replace(/ {2,}/g, " ");
  const existing = names.find(
    (value) => value.toLocaleLowerCase("id") === clean.toLocaleLowerCase("id"),
  );
  const error =
    /[\p{Cc}\p{Cf}]/u.test(clean) || containsSecret(clean)
      ? "Pilih nama tanpa kode akses atau data pribadi."
      : existing && !thread
        ? "Nama ini sudah dipakai. Pilih proyek tersebut di sidebar."
        : "";
  useEffect(() => {
    const el = dlg.current!;
    el.showModal();
    el.querySelector("input")?.focus();
    return () => el.close();
  }, []);
  return (
    <dialog
      className="pop-window project-editor"
      ref={dlg}
      aria-labelledby={heading}
      onCancel={close}
      onClick={(e) => {
        if (e.target === dlg.current) close();
      }}
    >
      <form
        className="pop-content"
        onSubmit={(e) => {
          e.preventDefault();
          if (clean && !error) accept(existing || clean);
        }}
      >
        <button
          type="button"
          className="icon-btn close"
          aria-label="Tutup"
          onClick={close}
        >
          <X />
        </button>
        <h2 id={heading}>
          <FolderPlus />
          {thread ? "Pindahkan ke proyek" : "Buat proyek"}
        </h2>
        <p>
          {thread
            ? "Pilih proyek yang sudah ada atau tulis nama baru."
            : "Kelompokkan chat yang berkaitan. Proyek tersimpan setelah pesan pertama dikirim."}
        </p>
        <label>
          Nama proyek
          <input
            maxLength={60}
            value={name}
            onChange={(e) => set(e.target.value)}
            placeholder="Misalnya, Riset pasar"
            autoComplete="off"
          />
        </label>
        {error && (
          <p className="inline-error" role="alert">
            {error}
          </p>
        )}
        {thread &&
          names
            .filter((n) => n !== thread.project)
            .map((n) => (
              <button
                type="button"
                key={n}
                onClick={() => accept(n)}
                className="project-row"
              >
                <Folder size={18} />
                <span dir="auto">{n}</span>
              </button>
            ))}
        <div className="actions">
          <button type="button" className="secondary" onClick={close}>
            Batal
          </button>
          <button
            className="primary"
            disabled={
              !clean || !!error || (existing === thread?.project && !!existing)
            }
          >
            {thread ? "Pindahkan" : "Mulai chat"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
