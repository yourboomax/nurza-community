import { useEffect, useRef, useState } from "react";
import { useLabels } from "../../guide/language";
import { Current } from "../Current";
import { Mic, AudioLines, X } from "lucide-react";
import { focusChat } from "../../lib/actions";
import type { Session } from "../../chat/useSession";

interface SpeechEngine {
  lang: string;
  interimResults: boolean;
  onresult: (e: {
    results: ArrayLike<ArrayLike<{ transcript: string }>>;
  }) => void;
  onerror: (e: { error: string }) => void;
  onend: () => void;
  start(): void;
  stop(): void;
  abort(): void;
}
type VoiceBrowser = Window & {
  SpeechRecognition?: new () => SpeechEngine;
  webkitSpeechRecognition?: new () => SpeechEngine;
};
const browser = window as VoiceBrowser;
const Speech = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;

// Nothing starts on mount. A separate, explicit action is required before
// requesting microphone permission. A result only changes the draft.
export function Dictation({
  model: m,
  voicePanel,
}: {
  model: Session;
  voicePanel: boolean;
}) {
  const en = useLabels().lang === "en";
  const dictate = en ? "Dictation" : "Dikte suara";
  const stop = en ? "Stop dictation" : "Hentikan dikte";
  const [panel, showPanel] = useState(false);
  const [transcript, write] = useState("");
  const confirm = useRef<HTMLDialogElement>(null);
  const active = useRef<SpeechEngine | null>(null);
  const [listening, setListening] = useState(false);
  const draft = useRef(m.data.draft);
  draft.current = m.data.draft;
  useEffect(() => {
    setListening(false);
    showPanel(false);
    write("");
    confirm.current?.close();
    return () => {
      const current = active.current;
      active.current = null;
      current?.abort();
    };
  }, [m.account?.id, m.data.current, m.privateChat]);
  function open(expanded: boolean) {
    showPanel(expanded);
    write("");
    confirm.current?.showModal();
  }
  function leave() {
    if (panel && active.current) {
      const current = active.current;
      active.current = null;
      current.abort();
      setListening(false);
    }
    confirm.current?.close();
    showPanel(false);
    focusChat();
  }
  function start() {
    if (!panel) confirm.current?.close();
    if (!Speech || active.current) return;
    try {
      const engine = new Speech();
      active.current = engine;
      engine.lang = m.device.speech === "auto" ? (en ? "en-US" : "id-ID") : m.device.speech;
      engine.interimResults = false;
      engine.onresult = (event) => {
        if (active.current !== engine) return;
        const text = Array.from(event.results, (row) => row[0]?.transcript)
          .filter(Boolean)
          .join(" ");
        if (text && panel)
          write((prev) =>
            [prev.trimEnd(), text].filter(Boolean).join(" ").slice(0, 20000),
          );
        else if (text)
          m.update({
            draft: [draft.current.trimEnd(), text.trim()]
              .filter(Boolean)
              .join(" ")
              .slice(0, 20000),
          });
      };
      engine.onerror = (event) => {
        if (active.current !== engine) return;
        m.notify(
          event.error === "not-allowed"
            ? en ? "Microphone access is blocked. You can still type." : "Mikrofon tidak diizinkan. Anda tetap bisa mengetik."
            : en ? "Couldn’t hear you. Try again or type your message." : "Suara belum terbaca. Coba lagi atau ketik pesan Anda.",
        );
      };
      engine.onend = () => {
        if (active.current === engine) {
          active.current = null;
          setListening(false);
          if (!panel) focusChat();
        }
      };
      engine.start();
      setListening(true);
    } catch {
      active.current = null;
      setListening(false);
      m.notify(en ? "Dictation is unavailable in this browser." : "Dikte belum tersedia di browser ini.");
    }
  }
  return (
    <>
      {Speech && (
        <button
          className="icon-btn voice"
          type="button"
          aria-pressed={listening}
          aria-label={listening ? stop : dictate}
          title={listening ? stop : dictate}
          onClick={() => (listening ? active.current?.stop() : open(false))}
        >
          {listening ? <AudioLines /> : <Mic />}
        </button>
      )}
      {voicePanel && !listening && (
        <button
          type="button"
          className="voice-circle"
          title="Masukan suara"
          aria-label="Masukan suara"
          onClick={() => open(true)}
        >
          <AudioLines size={20} />
        </button>
      )}
      <dialog
        ref={confirm}
        className="pop-window voice-info"
        aria-label={panel ? "Masukan suara" : dictate}
        onCancel={leave}
        onClick={(e) => {
          if (e.target === confirm.current) leave();
        }}
      >
        <div className="pop-content">
          <button
            className="close icon-btn"
            aria-label={en ? "Close" : "Tutup"}
            type="button"
            onClick={leave}
          >
            <X />
          </button>
          {panel ? (
            <div className="speech-panel">
              <Current sphere />
              <h2>
                {listening
                  ? "Sedang mendengarkan…"
                  : transcript
                    ? "Periksa hasil dikte"
                    : "Masukan suara"}
              </h2>
              {Speech ? (
                <p>
                  Browser dapat memproses audio melalui layanan pengenalan
                  suaranya. Anda bisa memperbaiki hasilnya sebelum mengirim
                  pesan.
                </p>
              ) : (
                <p>
                  Browser ini belum mendukung dikte. Gunakan mikrofon pada papan
                  ketik perangkat Anda di kolom pesan.
                </p>
              )}
              {transcript && (
                <textarea
                  rows={3}
                  aria-label="Hasil dikte"
                  value={transcript}
                  maxLength={20000}
                  onChange={(event) => write(event.target.value)}
                />
              )}
              <div className="actions">
                {!Speech ? (
                  <button type="button" className="primary" onClick={leave}>
                    Kembali ke chat
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className={transcript ? "secondary" : "primary"}
                      onClick={() =>
                        listening ? active.current?.stop() : start()
                      }
                    >
                      {listening
                        ? "Berhenti"
                        : transcript
                          ? "Tambah suara"
                          : "Mulai bicara"}
                    </button>
                    {!!transcript.trim() && (
                      <button
                        type="button"
                        className="primary"
                        disabled={listening}
                        onClick={() => {
                          m.update({ draft: transcript.trim() });
                          leave();
                        }}
                      >
                        Gunakan teks
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          ) : (
            <>
              <h2>{dictate}</h2>
              <p>
                {en
                  ? "Your browser will ask for microphone access and may use its speech recognition service to process audio. Try a phrase without personal details."
                  : "Browser akan meminta akses mikrofon dan dapat memproses suara melalui layanan pengenalan suara miliknya. Gunakan kalimat contoh tanpa informasi pribadi."}
              </p>
              <p>
                {en ? "Check the transcript in your draft before sending it." : "Hasil dikte masuk ke draf. Periksa teksnya sebelum menekan Kirim."}
              </p>
              <div className="actions">
                <button
                  className="secondary"
                  type="button"
                  onClick={() => confirm.current?.close()}
                >
                  {en ? "Cancel" : "Batal"}
                </button>
                <button type="button" className="primary" onClick={start}>
                  {en ? "Start dictation" : "Mulai dikte"}
                </button>
              </div>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
