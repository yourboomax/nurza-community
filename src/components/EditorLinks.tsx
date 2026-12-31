import { useEffect, useState } from "react";
import { CodeXml, Unplug } from "lucide-react";
import { api, errorText, type EditorDevice } from "../services/api";
import "./editor-links.css";

export function EditorLinks({
  owner,
  name,
  initial,
  request = "",
  en = false,
}: {
  en?: boolean;
  owner: string;
  name: string;
  initial: "cli" | "vscode";
  /** A code filled in by the link from the terminal or editor. */
  request?: string;
}) {
  const tr=(id:string,english:string)=>en?english:id
  const [client, choose] = useState(initial);
  const label = client === "cli" ? "CLI" : "VS Code";
  const [code, enter] = useState("");
  const [asked, answer] = useState(request);
  const [links, show] = useState<EditorDevice[]>();
  const [notice, tell] = useState("");
  const [busy, wait] = useState(false);
  const [issue, warn] = useState("");
  const valid = /^[A-HJ-NP-Z2-9]{8}$/.test(code);
  useEffect(() => {
    let active = true;
    api
      .editors(owner)
      .then((list) => {
        if (active) show(list);
      })
      .catch((error) => {
        if (active) warn(errorText(error));
      });
    return () => {
      active = false;
    };
  }, [owner]);
  useEffect(() => {
    if (busy || !links?.some((item) => !item.active)) return;
    let active = true;
    const timer = setTimeout(() => {
      api
        .editors(owner)
        .then((list) => {
          if (!active) return;
          if (!list.some((item) => !item.active)) {
            const ids = links
              .filter((item) => !item.active)
              .map((item) => item.id);
            tell(
              list.some((item) => ids.includes(item.id) && item.active)
                ? tr("Sambungan aktif. Kembali ke aplikasi Anda.", "Connected. Return to your app.")
                : tr("Sambungan dibatalkan atau kode kedaluwarsa.", "Connection canceled or code expired."),
            );
          }
          show(list);
        })
        .catch((error) => {
          if (active) warn(errorText(error));
        });
    }, 5000);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [links, owner, busy]);
  async function change(remove?: string, value = code) {
    if (busy || (!remove && !/^[A-HJ-NP-Z2-9]{8}$/.test(value))) return;
    wait(true);
    warn("");
    tell("");
    try {
      const list = remove
        ? await api.revokeEditor(owner, remove)
        : await api.allowEditor(owner, value, client);
      show(list);
      if (!remove) {
        enter("");
        answer("");
      }
      tell(
        remove
          ? tr("Akses editor dicabut.", "Editor access revoked.")
          : tr("Akses disetujui. Kembali ke aplikasi untuk menyelesaikan sambungan.", "Access approved. Return to your app to finish connecting."),
      );
    } catch (error) {
      warn(errorText(error));
    } finally {
      wait(false);
    }
  }
  const format = (value: string) =>
    new Date(value).toLocaleString(en?"en-US":"id-ID", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  return (
    <div className="editor-links">
      <p>
        {tr('Akun','Account')} <b>{name}</b> {tr('memberi akses ke chat Coding sementara dan agen pemrograman. VS Code dan CLI tidak bisa membaca riwayat, memori, atau berkas akun.','grants access to temporary coding chats and coding agents. VS Code and the CLI cannot read your history, memories or account files.')}
      </p>
      {asked && (
        <section className="editor-request" aria-labelledby="editor-request">
          <h3 id="editor-request">
            {tr('Izinkan','Allow')} {client === "cli" ? "NURZA CLI" : "VS Code"} {tr('masuk?', 'to sign in?')}
          </h3>
          <p>{tr("Pastikan kode ini sama dengan yang tampil di perangkat Anda.", "Make sure this code matches the one on your device.")}</p>
          <output>{asked.slice(0, 4) + "-" + asked.slice(4)}</output>
          <p>
            {tr('Jangan izinkan jika Anda tidak baru saja menjalankan NURZA, atau jika tautan ini dikirim orang lain.','Only approve if you just started NURZA yourself. Never approve a link sent by someone else.')}
          </p>
          <div>
            <button
              className="primary"
              disabled={busy}
              onClick={() => void change(undefined, asked)}
            >
              {tr('Izinkan','Allow')}
            </button>
            <button
              className="secondary"
              disabled={busy}
              onClick={() => answer("")}
            >
              {tr("Bukan saya", "Not me")}
            </button>
          </div>
        </section>
      )}
      <form
        hidden={!!asked}
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault();
          void change();
        }}
      >
        <label htmlFor="editor-client">{tr('Aplikasi','Application')}</label>
        <select
          id="editor-client"
          value={client}
          disabled={busy}
          onChange={(e) => {
            choose(e.target.value === "cli" ? "cli" : "vscode");
            enter("");
            warn("");
            tell("");
          }}
        >
          <option value="vscode">VS Code</option>
          <option value="cli">Terminal (CLI)</option>
        </select>
        <label htmlFor="editor-code">{tr('Kode dari','Code from')} {label}</label>
        <p id="editor-hint">
          {client === "cli" ? (
            <>
              {tr('Jalankan','Run')} <b>nurza login</b> {tr('di terminal.','in your terminal.')}
            </>
          ) : (
            <>
              {tr('Pilih','Select')} <b>NURZA: Masuk</b> {tr('di VS Code.','in VS Code.')}
            </>
          )}{" "}
          {tr('Gunakan kode 8 karakter dari perangkat Anda sendiri dalam 5 menit. Jangan masukkan kode dari orang lain.', 'Use the eight-character code from your own device within five minutes. Never enter a code from someone else.')}
        </p>
        <input
          id="editor-code"
          aria-describedby="editor-hint"
          autoCapitalize="characters"
          spellCheck={false}
          autoComplete="off"
          disabled={busy}
          placeholder="ABCD-EFGH"
          maxLength={9}
          value={
            code.length > 4 ? code.slice(0, 4) + "-" + code.slice(4) : code
          }
          onChange={(e) =>
            enter(
              e.target.value.toUpperCase().replace(/[-\s]/g, "").slice(0, 8),
            )
          }
        />
        <button className="primary" disabled={!valid || busy}>
          <CodeXml size={18} />
          {tr('Hubungkan','Connect')} {label}
        </button>
      </form>
      {notice && <p role="status">{notice}</p>}
      {issue && <p role="alert">{issue}</p>}
      <h3>{tr("Sambungan editor", "Editor connections")}</h3>
      <p>
        {tr('Akses berlaku hingga 30 hari dan berakhir lebih awal jika sesi web yang menyetujuinya berakhir.','Access lasts up to 30 days and ends earlier if the web session that granted it expires.')}
      </p>
      {!links && !issue && <p role="status">{tr("Memuat sambungan…", "Loading connections…")}</p>}
      {links?.length === 0 && <p>{tr("Belum ada editor yang terhubung.", "No editors connected.")}</p>}
      {links?.map((link) => (
        <div className="editor-device" key={link.id}>
          <span>
            <b>
              {link.client === "cli" ? "CLI" : "VS Code"} ·{" "}
              {link.id.slice(0, 6)}
            </b>
            <small>{tr('Disetujui','Approved')} {format(link.createdAt)}</small>
            <small>
              {link.active ? tr("Terhubung", "Connected") : tr("Menunggu editor", "Waiting for the editor")} {tr('hingga','until')}{" "}
              {format(link.expires)}
            </small>
          </span>
          <button
            disabled={busy}
            className="secondary"
            aria-label={
              tr("Cabut akses ", "Revoke access to ") +
              (link.client === "cli" ? "CLI" : "VS Code") +
              " " +
              link.id.slice(0, 6)
            }
            onClick={() => void change(link.id)}
          >
            <Unplug size={16} />
            {tr("Cabut","Revoke")}
          </button>
        </div>
      ))}
    </div>
  );
}
