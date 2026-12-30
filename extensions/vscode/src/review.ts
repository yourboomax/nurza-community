import { replacement } from "./changes";
import { userMessage } from "./client";
import { type Preview } from "./selection";

type Answer = { answer: string };
export type ReviewState = {
  phase: "review" | "pending" | "done" | "stopped" | "failed";
  message: string;
  answer: string;
  proposal?: { before: string; after: string };
};
type Options = {
  change?: {
    before: string;
    apply(code: string, signal: AbortSignal): Promise<void>;
    compare(code: string): Promise<void>;
  };
  preview: Preview;
  trusted(): boolean;
  render(next: ReviewState): void;
  close(): void;
  send(
    value: Preview,
    signal: AbortSignal,
    update: (text: string) => void,
  ): Promise<Answer>;
};

// The webview can signal actions. It cannot choose a prompt, endpoint or token.
export function review(options: Options) {
  let state: ReviewState = {
    phase: "review",
    message: "Belum dikirim",
    answer: "",
  };
  let closed = false,
    acting = false;
  const request = new AbortController();
  const set = (next: ReviewState) => {
    if (!closed) {
      state = next;
      options.render(next);
    }
  };
  const dispose = () => {
    closed = true;
    request.abort();
    state = { phase: "stopped", message: "", answer: "" };
  };
  const handle = async (action: unknown) => {
    if (closed) return;
    if (action === "ready") {
      options.render(state);
      return;
    }
    if (action === "close") {
      dispose();
      options.close();
      return;
    }
    if (action === "stop" && state.phase === "pending") {
      request.abort();
      set({
        ...state,
        phase: "stopped",
        message: "Dihentikan. Jawaban mungkin belum lengkap.",
      });
      return;
    }
    if (
      (action === "apply" || action === "compare") &&
      options.change &&
      state.phase === "done" &&
      state.proposal
    ) {
      if (acting || !options.trusted()) return;
      acting = true;
      const { after } = state.proposal;
      try {
        if (action === "compare") {
          await options.change.compare(after);
        } else {
          set({ phase: "done", message: "Memeriksa dokumen…", answer: "" });
          await options.change.apply(after, request.signal);
          set({
            phase: "done",
            message:
              "Perubahan diterapkan. Gunakan Undo di editor untuk membatalkan.",
            answer: "",
          });
        }
      } catch (error) {
        set({ phase: "failed", message: userMessage(error), answer: "" });
      } finally {
        acting = false;
      }
      return;
    }
    if (action !== "confirm" || state.phase !== "review") return;
    if (!options.trusted()) {
      set({
        phase: "failed",
        message: "Ruang kerja tidak lagi tepercaya. Tidak ada kode dikirim.",
        answer: "",
      });
      return;
    }
    set({ phase: "pending", message: "Menunggu NURZA…", answer: "" });
    try {
      const result = await options.send(
        options.preview,
        request.signal,
        (text) => {
          if (!request.signal.aborted)
            set({
              phase: "pending",
              message: "NURZA sedang menjawab…",
              answer: text,
            });
        },
      );
      if (request.signal.aborted) return;
      if (options.change) {
        const { before } = options.change;
        const after = replacement(result.answer, before);
        set({
          phase: "done",
          message: "Tinjau usulan sebelum menerapkannya ke pilihan awal.",
          answer: "",
          proposal: { before, after },
        });
        return;
      }
      const message = "Selesai. Periksa jawaban sebelum menerapkannya.";
      set({ phase: "done", message, answer: result.answer });
    } catch (e) {
      if (!request.signal.aborted)
        set({ ...state, phase: "failed", message: userMessage(e) });
    }
  };
  return { handle, dispose };
}
