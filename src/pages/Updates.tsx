import { useEffect, useState } from "react";
import { ArrowUpRight, Globe2, SquareTerminal, CodeXml } from "lucide-react";
import type { Session } from "../chat/useSession";
import { Reader, CopyButton } from "../guide/Reader";
import type { ReaderLanguage } from "../guide/language";
import { published } from "../guide/updates";
import {
  isUpdate,
  products,
  timeline,
  type Product,
} from "../../shared/updates.ts";
import "../guide/updates.css";

const repo = "https://github.com/yourboomax/nurza-community/releases";
const icons = { web: Globe2, cli: SquareTerminal, vscode: CodeXml };
const labels = { web: "Web", cli: "Terminal", vscode: "VS Code" };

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
    "Fitur baru dan perbaikan di web, terminal, dan VS Code.",
    "New features and fixes for the web, terminal and VS Code.",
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
    return () => { active = false; window.clearTimeout(timer); controller.abort(); };
  }, [attempt]);
  const shown = entries.filter(
    (entry) => filter === "all" || entry.product === filter,
  );
  const latestCLI = entries.find((entry) => entry.product === "cli");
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
          <h1 tabIndex={-1}>{title}</h1>
          <p>{description}</p>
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
              {product === "all" ? t("Semua", "All") : labels[product]}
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
        <div className="update-list">
          {shown.map((entry) => {
            const Icon = icons[entry.product];
            const note = entry[lang];
            return (
              <article key={`${entry.product}:${entry.version ?? entry.date}`}>
                <div className="update-meta">
                  <time dateTime={entry.date}>
                    {date.format(new Date(entry.date))}
                  </time>
                  <span>
                    <Icon size={16} aria-hidden="true" />
                    {labels[entry.product]} {entry.version}
                  </span>
                </div>
                <div className="update-content">
                  <h2>{note.title}</h2>
                  <p>{note.detail}</p>
                  {entry === latestCLI && (
                    <div className="update-command">
                      <code>nurza update</code>
                      <CopyButton
                        model={model}
                        text="nurza update"
                        label={t("Salin perintah", "Copy command")}
                      />
                    </div>
                  )}
                  {entry.tag && (
                    <a
                      href={`${repo}/tag/${entry.tag}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {t("Lihat rilis", "View release")} {entry.tag}
                      <ArrowUpRight size={16} aria-hidden="true" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
        <footer>
          <a href="/pasang">{language.labels.install}<ArrowUpRight size={16} aria-hidden="true"/></a>
          <a href="/docs/terminal">{t('Panduan terminal dan VS Code','Terminal and VS Code guide')}<ArrowUpRight size={16} aria-hidden="true"/></a>
          <a href={repo} target="_blank" rel="noreferrer">
            {t("Semua rilis di GitHub", "All releases on GitHub")}
            <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </footer>
      </main>
    </Reader>
  );
}
