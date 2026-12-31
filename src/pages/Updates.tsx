import { useEffect, useState } from "react";
import {
  BookOpen,
  ChevronRight,
  Globe2,
  SquareTerminal,
  CodeXml,
  FileCode2,
  History,
} from "lucide-react";
import type { Session } from "../chat/useSession";
import { Reader, CopyButton } from "../guide/Reader";
import type { ReaderLanguage } from "../guide/language";
import { cli } from "../guide/cli";
import { published } from "../guide/updates";
import {
  isUpdate,
  products,
  timeline,
  type Product,
  type Update,
} from "../../shared/updates.ts";
import "../guide/updates.css";

const repo = "https://github.com/yourboomax/nurza-community/releases";
const icons = { web: Globe2, cli: SquareTerminal, vscode: CodeXml };
const labels = { web: "Web", cli: "NURZA CLI", vscode: "VS Code" };

type Translate = (id: string, en: string) => string;

function TerminalPanel({
  model,
  version,
  t,
}: {
  model: Session;
  version?: string;
  t: Translate;
}) {
  const [choice, choose] = useState<"unix" | "windows" | "update">(() =>
    /Windows/i.test(navigator.userAgent) ? "windows" : "unix",
  );
  const options = {
    unix: "macOS / Linux",
    windows: "Windows",
    update: t("Perbarui", "Update"),
  };
  const shell = choice === "windows" ? "PowerShell" : "Terminal";
  return (
    <aside className="updates-cli" aria-label="NURZA CLI">
      <div className="cli-title">
        <SquareTerminal aria-hidden="true" size={22} />
        <h2>
          NURZA CLI <small>Beta</small>
        </h2>
        {version && <span>v{version}</span>}
      </div>
      <div
        className="cli-options"
        role="group"
        aria-label={t("Cara memasang CLI", "CLI installation")}
      >
        {(["unix", "windows", "update"] as const).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={choice === key}
            onClick={() => choose(key)}
          >
            {options[key]}
          </button>
        ))}
      </div>
      <div className="cli-shell">
        <div>
          <span>{shell}</span>
          <CopyButton
            key={choice}
            model={model}
            text={cli[choice]}
            label={t("Salin perintah", "Copy command")}
          />
        </div>
        <code dir="ltr">{cli[choice]}</code>
      </div>
      <p className="cli-after">
        {choice === "update" ? (
          <>
            {t(
              "Setelah diperbarui, periksa versi dengan",
              "After updating, check the installed version with",
            )}{" "}
            <code>{cli.version}</code>.
          </>
        ) : (
          <>
            {t(
              "Buka terminal baru dan jalankan",
              "Open a new terminal and run",
            )}{" "}
            <code>nurza login</code>.{" "}
            {t(
              "Cocokkan kode di browser, pilih Izinkan, lalu jalankan",
              "Match the code in your browser, approve it, then run",
            )}{" "}
            <code>nurza chat</code>.
          </>
        )}
      </p>
      <div className="cli-base">
        <div>
          <h3>Base URL</h3>
          <CopyButton
            model={model}
            text={cli.baseURL}
            label={t("Salin alamat", "Copy URL")}
          />
        </div>
        <code dir="ltr">{cli.baseURL}</code>
        <p>
          {t(
            "CLI menggunakan alamat ini secara otomatis.",
            "The CLI uses this address automatically.",
          )}
        </p>
      </div>
      <a className="cli-docs" href="/docs/terminal#dasar-cli">
        <BookOpen size={17} aria-hidden="true" />
        {t("Perintah dasar CLI", "CLI basics")}
        <ChevronRight size={16} aria-hidden="true" />
      </a>
      <a
        className="cli-docs"
        href="https://github.com/yourboomax/nurza-community/tree/main/cli"
        target="_blank"
        rel="noreferrer"
      >
        <FileCode2 size={17} aria-hidden="true" />
        {t("Kode sumber CLI (Rust)", "CLI source code in Rust")}
        <ChevronRight size={16} aria-hidden="true" />
      </a>
    </aside>
  );
}

export default function Updates({
  model,
  language,
}: {
  model: Session;
  language: ReaderLanguage;
}) {
  const [filter, select] = useState<Product | "all">("all");
  const [entries, setEntries] = useState(() => timeline(published));
  const [offline, setOffline] = useState(false);
  const [attempt, retry] = useState(0);
  const { lang } = language;
  const t = (id: string, en: string) => (lang === "id" ? id : en);
  const title = t("Pembaruan NURZA", "NURZA updates");
  const description = t(
    "Riwayat rilis web, CLI, dan VS Code.",
    "Release notes for the web, NURZA CLI and the VS Code extension.",
  );
  const date = new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-GB", {
    dateStyle: "long",
    timeZone: "Asia/Jakarta",
  });
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 6000);
    let active = true;
    setOffline(false);
    fetch("/api/updates", {
      credentials: "omit",
      mode: "same-origin",
      redirect: "error",
      headers: { "X-Nurza": "chat" },
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw Error();
        const data = await response.json();
        if (!Array.isArray(data) || !data.every(isUpdate)) throw Error();
        if (!controller.signal.aborted)
          setEntries(timeline([...data, ...published]));
      })
      .catch(() => {
        if (active) setOffline(true);
      });
    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [attempt]);
  const shown = entries.filter(
    (entry) => filter === "all" || entry.product === filter,
  );
  const latestCLI = entries.find((entry) => entry.product === "cli");
  const dates = new Map<string, Update[]>();
  for (const entry of shown) {
    const label = date.format(new Date(entry.date));
    const group = dates.get(label) ?? [];
    group.push(entry);
    dates.set(label, group);
  }
  const showCLI = filter === "all" || filter === "cli";
  return (
    <Reader
      model={model}
      language={language}
      route="/pembaruan"
      hash=""
      title={title}
      description={description}
    >
      <main id="isi" tabIndex={-1} className="updates">
        <header>
          <div>
            <h1 tabIndex={-1}>{title}</h1>
            <p>{description}</p>
          </div>
          <a href={repo} target="_blank" rel="noreferrer">
            <History size={17} aria-hidden="true" />
            {t("Rilis di GitHub", "GitHub releases")}
          </a>
        </header>
        <div
          className="update-filter"
          role="group"
          aria-label={t("Pilih aplikasi", "Filter by app")}
        >
          {(["all", ...products] as const).map((product) => (
            <button
              key={product}
              type="button"
              aria-pressed={filter === product}
              onClick={() => select(product)}
            >
              {product === "all"
                ? t("Semua", "All")
                : product === "cli"
                  ? "CLI"
                  : labels[product]}
            </button>
          ))}
        </div>
        {offline && (
          <p className="update-notice" role="status">
            {t(
              "Menampilkan catatan tersimpan. Rilis terbaru belum dapat diperiksa.",
              "Showing saved notes. Unable to check for new releases.",
            )}{" "}
            <button type="button" onClick={() => retry(attempt + 1)}>
              {t("Coba lagi", "Try again")}
            </button>
          </p>
        )}
        <div className={showCLI ? "updates-layout" : "updates-layout filtered"}>
          {showCLI && (
            <TerminalPanel model={model} version={latestCLI?.version} t={t} />
          )}
          <div className="update-list">
            {Array.from(dates, ([day, notes]) => (
              <section className="update-day" key={day}>
                <h2>
                  <time dateTime={notes[0].date}>{day}</time>
                </h2>
                {notes.map((entry) => {
                  const Icon = icons[entry.product];
                  const note = entry[lang];
                  return (
                    <article
                      key={entry.product + ":" + (entry.version ?? entry.date)}
                    >
                      <div className="update-meta">
                        <Icon size={16} aria-hidden="true" />
                        <span>
                          {labels[entry.product]} {entry.version}
                        </span>
                      </div>
                      <h3>{note.title}</h3>
                      <p>
                        {note.detail
                          .split(
                            /(\/(?:resume|review|context|compact|diff|init|rename|export|usage|folder|effort|exit|preview(?: stop)?)\b|\bnurza (?:update|lang|usage|chat|login)\b|Shift\+Tab|Ctrl\+C|index\.html|\b(?:Enter|Esc|Tab)\b|\/(?!\S))/g,
                          )
                          .map((part, i) =>
                            i % 2 ? <code key={i}>{part}</code> : part,
                          )}
                      </p>
                      {entry.tag && (
                        <a
                          href={repo + "/tag/" + entry.tag}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {t("Lihat rilis", "View release")} {entry.tag}
                          <ChevronRight size={16} aria-hidden="true" />
                        </a>
                      )}
                    </article>
                  );
                })}
              </section>
            ))}
          </div>
        </div>
        <footer>
          <a href="/pasang">
            {language.labels.install}
            <ChevronRight size={16} aria-hidden="true" />
          </a>
          <a href="/docs/desktop">
            {t("Panduan Desktop Beta", "Desktop Beta guide")}
            <ChevronRight size={16} aria-hidden="true" />
          </a>
          <a href="/docs/terminal">
            {t("Panduan terminal dan VS Code", "Terminal and VS Code guide")}
            <ChevronRight size={16} aria-hidden="true" />
          </a>
          <a href={repo} target="_blank" rel="noreferrer">
            {t("Semua rilis di GitHub", "All releases on GitHub")}
            <ChevronRight size={16} aria-hidden="true" />
          </a>
        </footer>
      </main>
    </Reader>
  );
}
