import { useEffect, useId, useRef, useState } from "react";
import { Folder, FolderOpen, FolderPen, X } from "lucide-react";
import { containsSecret } from "../../../shared/privacy.ts";
import { useText } from "../../guide/language";
import type { Chat } from "../../types";

type ProjectsProps = {
  names: string[];
  selected?: string;
  create: () => void;
  choose: (project?: string) => void;
};
export function Projects({ names, selected, create, choose }: ProjectsProps) {
  const tr=useText()
  return (
    <section className="projects" aria-label={tr("Proyek", "Projects")}>
      <div className="project-heading">
        <h2>{tr("Proyek","Projects")}</h2>
        <button
          type="button"
          title={tr('Buat proyek','Create project')}
          aria-label={tr('Buat proyek','Create project')}
          className="icon-btn"
          onClick={create}
        >
          <FolderPen />
        </button>
      </div>
      {!names.length && (
        <button className="first-project" type="button" onClick={create}>
          {tr("Belum ada proyek", "No projects yet")}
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
  const tr=useText()
  const dlg = useRef<HTMLDialogElement>(null),
    heading = useId();
  const [name, set] = useState("");
  const clean = name.trim().replace(/ {2,}/g, " ");
  const existing = names.find(
    (value) => value.toLocaleLowerCase("id") === clean.toLocaleLowerCase("id"),
  );
  const error =
    /[\p{Cc}\p{Cf}]/u.test(clean) || containsSecret(clean)
      ? tr("Pilih nama tanpa kode akses atau data pribadi.", "Choose a name without access codes or personal information.")
      : existing && !thread
        ? tr("Nama ini sudah dipakai. Pilih proyek tersebut di sidebar.", "That name is already in use. Select the project in the sidebar.")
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
          aria-label={tr("Tutup", "Close")}
          onClick={close}
        >
          <X />
        </button>
        <h2 id={heading}>
          <Folder />
          {thread ? tr("Pindahkan ke proyek", "Move to project") : tr("Buat proyek", "Create project")}
        </h2>
        <p>
          {thread
            ? tr("Pilih proyek yang sudah ada atau tulis nama baru.", "Choose an existing project or enter a new name.")
            : tr("Kelompokkan chat yang berkaitan. Proyek tersimpan setelah pesan pertama dikirim.", "Group related chats. The project is saved after you send the first message.")}
        </p>
        <label>
          {tr("Nama proyek", "Project name")}
          <input
            maxLength={60}
            value={name}
            onChange={(e) => set(e.target.value)}
            placeholder={tr("Misalnya, Riset pasar", "For example, Market research")}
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
            {tr("Batal", "Cancel")}
          </button>
          <button
            className="primary"
            disabled={
              !clean || !!error || (existing === thread?.project && !!existing)
            }
          >
            {thread ? tr("Pindahkan", "Move") : tr("Mulai chat", "Start chat")}
          </button>
        </div>
      </form>
    </dialog>
  );
}
