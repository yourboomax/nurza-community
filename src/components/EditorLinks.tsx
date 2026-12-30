import { useEffect, useState } from "react";
import { CodeXml, Unplug } from "lucide-react";
import { api, errorText, type EditorDevice } from "../services/api";
import "./editor-links.css";

export function EditorLinks({
  owner,
  name,
  initial,
}: {
  owner: string;
  name: string;
  initial: "cli" | "vscode";
}) {
  const [client, choose] = useState(initial);
  const label = client === "cli" ? "CLI" : "VS Code";
  const [code, enter] = useState("");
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
                ? "Sambungan aktif. Kembali ke aplikasi Anda."
                : "Sambungan dibatalkan atau kode kedaluwarsa.",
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
  async function change(remove?: string) {
    if (busy || (!remove && !valid)) return;
    wait(true);
    warn("");
    tell("");
    try {
      const list = remove
        ? await api.revokeEditor(owner, remove)
        : await api.allowEditor(owner, code, client);
      show(list);
      if (!remove) enter("");
      tell(
        remove
          ? "Akses editor dicabut."
          : "Akses disetujui. Kembali ke aplikasi untuk menyelesaikan sambungan.",
      );
    } catch (error) {
      warn(errorText(error));
    } finally {
      wait(false);
    }
  }
  const format = (value: string) =>
    new Date(value).toLocaleString("id-ID", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  return (
    <div className="editor-links">
      <p>
        Akun <b>{name}</b> hanya memberi akses ke chat Coding sementara. VS Code
        dan CLI tidak bisa membaca riwayat, memori, atau berkas akun.
      </p>
      <form
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault();
          void change();
        }}
      >
        <label htmlFor="editor-client">Aplikasi</label>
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
        <label htmlFor="editor-code">Kode dari {label}</label>
        <p id="editor-hint">
          {client === "cli" ? (
            <>
              Jalankan <b>nurza login</b> di terminal.
            </>
          ) : (
            <>
              Pilih <b>NURZA: Masuk</b> di VS Code.
            </>
          )}{" "}
          Gunakan kode 8 karakter dari perangkat Anda sendiri dalam 5 menit.
          Jangan masukkan kode dari orang lain.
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
          Hubungkan {label}
        </button>
      </form>
      {notice && <p role="status">{notice}</p>}
      {issue && <p role="alert">{issue}</p>}
      <h3>Sambungan editor</h3>
      <p>
        Akses berlaku hingga 30 hari dan berakhir lebih awal jika sesi web yang
        menyetujuinya berakhir.
      </p>
      {!links && !issue && <p role="status">Memuat sambungan…</p>}
      {links?.length === 0 && <p>Belum ada editor yang terhubung.</p>}
      {links?.map((link) => (
        <div className="editor-device" key={link.id}>
          <span>
            <b>
              {link.client === "cli" ? "CLI" : "VS Code"} ·{" "}
              {link.id.slice(0, 6)}
            </b>
            <small>Disetujui {format(link.createdAt)}</small>
            <small>
              {link.active ? "Terhubung" : "Menunggu editor"} hingga{" "}
              {format(link.expires)}
            </small>
          </span>
          <button
            disabled={busy}
            className="secondary"
            aria-label={
              "Cabut akses " +
              (link.client === "cli" ? "CLI" : "VS Code") +
              " " +
              link.id.slice(0, 6)
            }
            onClick={() => void change(link.id)}
          >
            <Unplug size={16} />
            Cabut
          </button>
        </div>
      ))}
    </div>
  );
}
