import * as vscode from "vscode";
import { relative } from "node:path";
import { agentHtml } from "./agentPanel";
import { community, home, userMessage } from "./client";
import type { comparisons } from "./editor";
import {
  locate,
  missing,
  outdated,
  signOut,
  start,
  type Choice,
  type Mode,
  type Output,
} from "./runner";
import { Notice } from "./selection";

const modes: Mode[] = ["ask", "edit", "auto", "plan"];
const choices: Choice[] = ["yes", "always", "no"];
type Change = { name: string; before: string; after: string };

export function agentView(
  context: vscode.ExtensionContext,
  comparison: ReturnType<typeof comparisons>,
) {
  let view: vscode.WebviewView | undefined;
  let process: ReturnType<typeof start> | undefined;
  let folder: vscode.WorkspaceFolder | undefined;
  let ready = false,
    busy = false,
    starting = false;
  let mode: Mode = "ask";
  let waiting: string | undefined;
  let question: { id: number; always: boolean } | undefined;
  let pair: ReturnType<typeof comparison> | undefined;
  let count = 0;
  const changes = new Map<number, Change>();

  const show = (message: object) => {
    void view?.webview.postMessage(message).then(undefined, () => {});
  };
  const state = () => {
    show({ type: "state", busy: busy || starting, ready, mode });
    if (view)
      view.badge = question
        ? { value: 1, tooltip: "NURZA menunggu izin" }
        : undefined;
  };
  const problem = (text: string) =>
    show({
      type: "problem",
      text,
      install: text === missing || text === outdated,
    });
  function reset() {
    process = undefined;
    ready = busy = starting = false;
    waiting = undefined;
    question = undefined;
    show({ type: "closed" });
    state();
  }
  function stop() {
    const current = process;
    reset();
    current?.end();
  }

  const localFolders = () =>
    (vscode.workspace.workspaceFolders ?? []).filter(
      (f) => f.uri.scheme === "file",
    );
  async function chooseFolder() {
    const all = localFolders();
    if (!all.length)
      throw new Notice("Buka folder proyek di komputer ini lebih dulu.");
    if (all.length === 1) return all[0];
    return vscode.window.showWorkspaceFolderPick({
      placeHolder: "Agen bekerja di satu folder. Pilih folder.",
    });
  }
  /** Name and line numbers only. The agent reads the file itself. */
  function activeFile(root = folder ?? localFolders()[0]) {
    const editor = vscode.window.activeTextEditor;
    if (!editor || editor.document.uri.scheme !== "file" || !root) return;
    if (
      vscode.workspace
        .getWorkspaceFolder(editor.document.uri)
        ?.uri.toString() !== root.uri.toString()
    )
      return;
    const path = relative(
      root.uri.fsPath,
      editor.document.uri.fsPath,
    ).replaceAll("\\", "/");
    const { start: from, end: to, isEmpty } = editor.selection;
    return isEmpty ? path : `${path}, baris ${from.line + 1}–${to.line + 1}`;
  }
  const showActive = () => show({ type: "active", file: activeFile() });

  const unsaved = (root: vscode.WorkspaceFolder) =>
    vscode.workspace.textDocuments.filter(
      (d) =>
        d.isDirty &&
        d.uri.scheme === "file" &&
        vscode.workspace.getWorkspaceFolder(d.uri)?.uri.toString() ===
          root.uri.toString(),
    );
  async function saved(root: vscode.WorkspaceFolder) {
    const open = unsaved(root);
    if (!open.length) return true;
    const action = "Simpan dan lanjutkan";
    const choice = await vscode.window.showWarningMessage(
      `${open.length} berkas belum disimpan.`,
      {
        modal: true,
        detail:
          "Agen membaca dan mengubah berkas di disk. Simpan dulu supaya suntinganmu ikut terbaca.",
      },
      action,
    );
    if (choice !== action) return false;
    for (const document of open)
      if (!(await document.save()))
        throw new Notice("Ada berkas yang tidak dapat disimpan.");
    return true;
  }

  async function task(text: string, withFile: boolean) {
    if (busy || starting || !text.trim()) return;
    starting = true;
    state();
    let accepted = false;
    try {
      const root = folder && process ? folder : await chooseFolder();
      if (!root || !(await saved(root))) return;
      const file = withFile ? activeFile(root) : undefined;
      const full =
        text.trim() + (file ? `\n\n(Berkas aktif di editor: ${file})` : "");
      if (full.length > 20000)
        throw new Notice("Tulis tugas maksimal 20.000 karakter.");
      if (!vscode.workspace.isTrusted || !view) return;
      waiting = full;
      if (!process) launch(root);
      else if (ready) next();
      accepted = true;
      show({ type: "task", text: text.trim(), file });
    } catch (error) {
      waiting = undefined;
      problem(userMessage(error));
    } finally {
      starting = false;
      if (!accepted) show({ type: "restore", text });
      state();
    }
  }
  function next() {
    if (!process || waiting === undefined) return;
    process.send({ type: "mode", mode });
    process.send({ type: "task", text: waiting });
    waiting = undefined;
    busy = true;
  }
  const cli = () =>
    locate(
      vscode.workspace
        .getConfiguration("nurza")
        .inspect<string>("cliPath")
        ?.globalValue?.trim() ?? "",
      localFolders().map((f) => f.uri.fsPath),
    );
  function launch(root: vscode.WorkspaceFolder) {
    const program = cli();
    folder = root;
    show({ type: "folder", name: root.name });
    const current = start(
      program,
      root.uri.fsPath,
      (event) => {
        if (process === current) receive(event);
      },
      (text) => {
        if (process !== current) return;
        reset();
        if (text) problem(text);
      },
    );
    process = current;
    busy = true;
  }

  function receive(event: Output) {
    switch (event.type) {
      case "ready":
        ready = true;
        busy = false;
        next();
        break;
      case "signin":
        break;
      case "code":
        void approveCode(String(event.code));
        break;
      case "ask":
        question = { id: Number(event.id), always: !!event.always };
        break;
      case "change": {
        const id = ++count;
        changes.set(id, {
          name: String(event.name),
          before: String(event.before),
          after: String(event.after),
        });
        // Only recent comparisons stay available.
        if (changes.size > 60) changes.delete(changes.keys().next().value!);
        const { before: _before, after: _after, ...rest } = event;
        show({ ...rest, id });
        const name = String(event.name);
        if (
          folder &&
          unsaved(folder).some(
            (d) =>
              d.uri.toString() ===
              vscode.Uri.joinPath(folder!.uri, ...name.split("/")).toString(),
          )
        )
          show({
            type: "problem",
            text:
              name +
              " punya suntingan yang belum disimpan. VS Code akan memintamu memilih versi saat menyimpan.",
          });
        return state();
      }
      case "done":
        busy = false;
        question = undefined;
        if (modes.includes(event.mode as Mode)) mode = event.mode as Mode;
        break;
      case "undone":
        busy = false;
        break;
      case "failed":
        problem(String(event.message));
        return stop();
    }
    show(event);
    state();
  }
  async function approveCode(code: string) {
    const current = process;
    if (!/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/.test(code)) return stop();
    const action = "Buka NURZA";
    const choice = await vscode.window.showInformationMessage(
      "Hubungkan agen NURZA · " + code,
      {
        modal: true,
        detail:
          "Masuk melalui browser, lalu masukkan kode ini di Pengaturan → VS Code dan CLI. Pilih Terminal (CLI). Kode berlaku 5 menit. Jangan bagikan kepada siapa pun.",
      },
      action,
    );
    if (process !== current) return;
    if (choice === action)
      await vscode.env.openExternal(vscode.Uri.parse(home + "#cli"));
    else stop();
  }

  async function undo() {
    if (!process || !ready || busy) return;
    const action = "Kembalikan";
    const choice = await vscode.window.showWarningMessage(
      "Kembalikan perubahan sesi agen terakhir?",
      {
        modal: true,
        detail:
          "Berkas yang sudah kamu ubah setelahnya tidak disentuh. Percakapan agen dimulai lagi dari awal.",
      },
      action,
    );
    if (choice !== action || !process || !ready || busy) return;
    process.send({ type: "undo" });
  }
  async function compare(id: number) {
    const change = changes.get(id);
    if (!change) return;
    pair?.dispose();
    pair = comparison(change.name);
    await pair.open(
      change.before,
      change.after,
      undefined,
      vscode.ViewColumn.One,
    );
  }
  async function open(id: number) {
    const change = changes.get(id);
    if (!change || !folder) return;
    await vscode.window.showTextDocument(
      vscode.Uri.joinPath(folder.uri, ...change.name.split("/")),
      { preview: true },
    );
  }

  async function handle(message: unknown) {
    if (!message || typeof message !== "object") return;
    const m = message as Record<string, unknown>;
    switch (m.type) {
      case "ready":
        // A reloaded page lost its history, so its task cannot continue.
        if (process) stop();
        else state();
        if (folder) show({ type: "folder", name: folder.name });
        return showActive();
      case "task":
        if (typeof m.text === "string") await task(m.text, m.file === true);
        return;
      case "answer": {
        const choice = m.choice as Choice;
        if (!question || m.id !== question.id || !choices.includes(choice))
          return;
        if (choice === "always" && !question.always) return;
        process?.send({ type: "answer", id: question.id, choice });
        question = undefined;
        return state();
      }
      case "mode":
        if (busy || !modes.includes(m.mode as Mode)) return state();
        mode = m.mode as Mode;
        return state();
      case "stop":
        // Before the first step there is nothing to keep.
        if (!ready) return stop();
        process?.send({ type: "stop" });
        question = undefined;
        return state();
      case "login":
        process?.send({ type: "login" });
        return;
      case "new":
        if (busy) return;
        changes.clear();
        if (ready) process?.send({ type: "new" });
        else show({ type: "new" });
        return;
      case "undo":
        return undo();
      case "compare":
        return compare(Number(m.id));
      case "open":
        return open(Number(m.id));
      case "install":
        await vscode.env.openExternal(
          vscode.Uri.parse(community + "/blob/main/cli/README.md"),
        );
    }
  }

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      "nurza.agentView",
      {
        resolveWebviewView(created) {
          // A new page cannot show or answer the previous page's question.
          view = undefined;
          if (process) stop();
          view = created;
          created.webview.options = {
            enableScripts: true,
            enableCommandUris: false,
            enableForms: false,
            localResourceRoots: [],
          };
          const received = created.webview.onDidReceiveMessage((m) => {
            if (view !== created) return;
            handle(m).catch((error) => problem(userMessage(error)));
          });
          created.onDidDispose(() => {
            received.dispose();
            if (view !== created) return;
            // Nobody can approve the next step once the view is gone.
            view = undefined;
            stop();
          });
          created.webview.html = agentHtml();
        },
      },
      { webviewOptions: { retainContextWhenHidden: true } },
    ),
    vscode.commands.registerCommand("nurza.agent", () =>
      vscode.commands.executeCommand("nurza.agentView.focus"),
    ),
    vscode.window.onDidChangeActiveTextEditor(showActive),
    vscode.window.onDidChangeTextEditorSelection(showActive),
    vscode.workspace.onDidChangeWorkspaceFolders(() => {
      if (
        folder &&
        !localFolders().some((f) => f.uri.fsPath === folder!.uri.fsPath)
      ) {
        stop();
        folder = undefined;
      }
      showActive();
    }),
    new vscode.Disposable(() => {
      pair?.dispose();
      stop();
    }),
  );
  /** The agent and the terminal share the CLI connection. Ask separately. */
  return async function leave() {
    stop();
    let program;
    try {
      program = cli();
    } catch {
      void vscode.window.showInformationMessage("Editor sudah keluar.");
      return;
    }
    const action = "Keluar dari CLI juga";
    const choice = await vscode.window.showInformationMessage(
      "Editor sudah keluar. Agen dan terminal memakai sambungan NURZA CLI yang terpisah.",
      action,
    );
    if (choice !== action) return;
    if (await signOut(program))
      void vscode.window.showInformationMessage("NURZA CLI sudah keluar.");
    else
      void vscode.window.showWarningMessage(
        "NURZA CLI belum keluar. Jalankan nurza logout, atau cabut sambungan di Pengaturan NURZA.",
      );
  };
}
