import * as vscode from "vscode";
import {
  ask,
  home,
  community,
  userMessage,
  connectPage,
  session as signedIn,
  link,
  logout,
  loginMessage,
} from "./client";
import { panelHtml } from "./panel";
import { review } from "./review";
import { capture, comparisons } from "./editor";
import { editorLink } from "./changes";
import { agentView } from "./agent";
import {
  tasks,
  type Task,
  checkContext,
  prepare,
  questionLimit,
  sectionLimit,
  Notice,
} from "./selection";

export function activate(context: vscode.ExtensionContext) {
  const comparison = comparisons(context);
  const leaveAgent = agentView(context, comparison);
  let opened: vscode.WebviewPanel | undefined;
  let choosing = false;
  let signing: AbortController | undefined;
  let leaving = false;
  let epoch = 0;
  const offerLogin = () => {
    void vscode.window
      .showInformationMessage(loginMessage, "Masuk")
      .then((action) => {
        if (action === "Masuk")
          void vscode.commands.executeCommand("nurza.signIn");
      });
  };
  async function signIn() {
    if (signing || leaving || choosing) return;
    const controller = new AbortController();
    signing = controller;
    try {
      try {
        const id = await signedIn(context.secrets, controller.signal);
        void vscode.window.showInformationMessage(
          "VS Code sudah terhubung ke NURZA · " +
            id.slice(0, 6) +
            ". Keluar untuk mengganti akun.",
        );
        return;
      } catch (error) {
        if (userMessage(error) !== loginMessage) throw error;
      }
      const id = await vscode.window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: "NURZA",
          cancellable: true,
        },
        async (progress, stop) => {
          const sub = stop.onCancellationRequested(() => controller.abort());
          try {
            return await link(
              context.secrets,
              async (code) => {
                if (controller.signal.aborted) return false;
                progress.report({
                  message:
                    "Masukkan kode " +
                    code +
                    " di Pengaturan → VS Code. Berlaku 5 menit.",
                });
                const choice = await vscode.window.showInformationMessage(
                  "Masuk ke NURZA · " + code,
                  {
                    modal: true,
                    detail:
                      "Masuk atau daftar melalui browser. Masukkan kode ini di Pengaturan → VS Code. Jangan bagikan kepada siapa pun.",
                  },
                  "Buka NURZA",
                );
                if (choice !== "Buka NURZA" || controller.signal.aborted)
                  return false;
                return vscode.env.openExternal(
                  vscode.Uri.parse(connectPage + "/" + code),
                );
              },
              controller.signal,
            );
          } finally {
            sub.dispose();
          }
        },
      );
      void vscode.window.showInformationMessage(
        "NURZA terhubung · " + id.slice(0, 6) + ". Pilih kode untuk memulai.",
      );
    } catch (error) {
      if (!controller.signal.aborted)
        void vscode.window.showWarningMessage(userMessage(error));
    } finally {
      signing = undefined;
    }
  }
  async function signOut() {
    if (leaving) return;
    leaving = true;
    epoch++;
    signing?.abort();
    opened?.dispose();
    try {
      await logout(context.secrets);
      void leaveAgent();
    } catch (error) {
      void vscode.window.showWarningMessage(userMessage(error));
    } finally {
      leaving = false;
    }
  }

  async function start(task: Task) {
    if (opened) {
      opened.reveal();
      void vscode.window.showInformationMessage(
        "Tutup panel NURZA sebelum membuka pilihan baru.",
      );
      return;
    }
    if (choosing || signing || leaving) return;
    const stamp = epoch;
    choosing = true;
    try {
      const editor = vscode.window.activeTextEditor;
      if (!editor || editor.selection.isEmpty)
        throw new Notice("Sorot satu potongan kode terlebih dahulu.");
      const { document, selection } = editor;
      const version = document.version;
      const connection = await signedIn(
        context.secrets,
        AbortSignal.timeout(15000),
      );
      if (stamp !== epoch || !vscode.workspace.isTrusted) return;
      if (
        vscode.window.activeTextEditor !== editor ||
        document.isClosed ||
        document.version !== version ||
        !editor.selection.isEqual(selection)
      )
        throw new Notice(
          "Pilihan berubah saat memeriksa akun. Sorot ulang kode.",
        );
      checkContext(
        vscode.workspace.isTrusted,
        document.uri.path,
        editor.selections.length,
      );
      if (
        document.offsetAt(selection.end) - document.offsetAt(selection.start) >
        sectionLimit
      )
        throw new Notice("Sorot maksimal 16.000 karakter.");
      // Capture only what was selected at the time the command was chosen.
      const edit = task === "edit" ? capture(editor) : undefined;
      const source = edit?.source ?? document.getText(selection);
      let question: string | undefined;
      if (task === "ask" || task === "edit") {
        question = await vscode.window.showInputBox({
          title:
            task === "edit"
              ? "NURZA · Ubah kode pilihan"
              : "NURZA · Tanya tentang kode pilihan",
          prompt: "Anda bisa meninjau semuanya sebelum mengirim.",
          placeHolder:
            task === "edit"
              ? "Misalnya, tangani nilai kosong tanpa mengubah tipe hasil."
              : "Apa penyebab hasilnya kosong?",
          validateInput: (value) =>
            value.trim() && value.length <= questionLimit
              ? undefined
              : "Tulis pertanyaan singkat, maksimal 1.000 karakter.",
        });
        if (!question) return;
      }
      if (stamp !== epoch || !vscode.workspace.isTrusted) return;
      const preview = prepare(task, source, document.languageId, question);
      const panel = vscode.window.createWebviewPanel(
        "nurza.review",
        "NURZA",
        vscode.ViewColumn.Beside,
        {
          enableScripts: true,
          enableCommandUris: false,
          enableForms: false,
          localResourceRoots: [],
        },
      );
      opened = panel;
      panel.iconPath = vscode.Uri.joinPath(
        context.extensionUri,
        "media",
        "nurza.png",
      );
      const pair = edit ? comparison() : undefined;
      const valid = () =>
        stamp === epoch &&
        vscode.workspace.isTrusted &&
        opened === panel &&
        panel.visible;
      const session = review({
        change:
          edit && pair
            ? {
                before: edit.source,
                compare: async (after) => {
                  edit.verify(valid);
                  await pair.open(
                    edit.source,
                    after,
                    document.languageId,
                    edit.viewColumn,
                  );
                },
                apply: async (after, signal) => {
                  edit.verify(valid);
                  const current = await signedIn(context.secrets, signal);
                  if (current !== connection || signal.aborted)
                    throw new Notice(
                      "Sambungan berubah. Buka ulang pilihan kode.",
                    );
                  await edit.apply(after, () => valid() && !signal.aborted);
                },
              }
            : undefined,
        preview,
        trusted: valid,
        close: () => panel.dispose(),
        send: (value, signal, update) => {
          edit?.verify(valid);
          return ask(
            value,
            context.secrets,
            signal,
            update,
            connection,
            fetch,
            () => {
              edit?.verify(valid);
              return valid();
            },
          );
        },
        render: (state) => {
          if (opened === panel && panel.visible)
            void panel.webview.postMessage(state).then(undefined, () => {});
        },
      });
      const receive = panel.webview.onDidReceiveMessage(
        (action: unknown) => void session.handle(action),
      );
      panel.onDidDispose(() => {
        session.dispose();
        pair?.dispose();
        receive.dispose();
        if (opened === panel) opened = undefined;
      });
      panel.webview.html = panelHtml(preview);
    } catch (err) {
      if (userMessage(err) === loginMessage) offerLogin();
      else void vscode.window.showWarningMessage(userMessage(err));
    } finally {
      choosing = false;
    }
  }

  for (const task of Object.keys(tasks) as Task[])
    context.subscriptions.push(
      vscode.commands.registerCommand("nurza." + task, () => start(task)),
    );
  context.subscriptions.push(
    vscode.window.registerUriHandler({
      handleUri: editorLink(
        () =>
          vscode.workspace.isTrusted &&
          !leaving &&
          !signing &&
          !choosing &&
          !opened,
        async () => {
          const action = "Ubah kode pilihan";
          return (
            (await vscode.window.showInformationMessage(
              "Buka NURZA untuk kode yang dipilih di jendela ini?",
              {
                modal: true,
                detail:
                  "Lanjutkan hanya jika Anda baru menjalankan nurza edit. Periksa jendela dan pilihan kode sebelum mengirim.",
              },
              action,
            )) === action
          );
        },
        () => start("edit"),
      ),
    }),
    vscode.commands.registerCommand("nurza.signIn", signIn),
    vscode.commands.registerCommand("nurza.signOut", signOut),
    vscode.commands.registerCommand("nurza.community", () =>
      vscode.env.openExternal(vscode.Uri.parse(community)),
    ),
    vscode.commands.registerCommand("nurza.open", () =>
      vscode.env.openExternal(vscode.Uri.parse(home)),
    ),
    new vscode.Disposable(() => {
      signing?.abort();
      opened?.dispose();
    }),
  );
}
