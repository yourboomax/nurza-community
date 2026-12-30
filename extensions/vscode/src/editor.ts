import * as vscode from "vscode";
import { randomUUID } from "node:crypto";
import { ensureCurrent } from "./changes";
import { checkContext, Notice } from "./selection";

export function comparisons(context: vscode.ExtensionContext) {
  const documents = new Map<string, string>();
  const scheme = "nurza-change";
  context.subscriptions.push(
    vscode.workspace.registerTextDocumentContentProvider(scheme, {
      provideTextDocumentContent(uri) {
        return documents.get(uri.toString()) ?? "";
      },
    }),
    new vscode.Disposable(() => documents.clear()),
  );
  /** A file name lets the editor pick the language of the comparison. */
  return function pair(name = "") {
    const id = randomUUID();
    const left = vscode.Uri.from({
      scheme,
      path: "/" + id + "/sebelum/" + name,
    });
    const right = vscode.Uri.from({
      scheme,
      path: "/" + id + "/sesudah/" + name,
    });
    let closed = false;
    const closeDiff = () => {
      const tabs = vscode.window.tabGroups.all
        .flatMap((group) => group.tabs)
        .filter(
          (tab) =>
            tab.input instanceof vscode.TabInputTextDiff &&
            tab.input.original.toString() === left.toString() &&
            tab.input.modified.toString() === right.toString(),
        );
      if (tabs.length)
        void vscode.window.tabGroups
          .close(tabs, true)
          .then(undefined, () => {});
    };
    return {
      async open(
        before: string,
        after: string,
        language: string | undefined,
        column?: vscode.ViewColumn,
      ) {
        if (closed) return;
        documents.set(left.toString(), before);
        documents.set(right.toString(), after);
        for (const uri of [left, right]) {
          const doc = await vscode.workspace.openTextDocument(uri);
          if (closed) return;
          if (language && doc.languageId !== language)
            await vscode.languages.setTextDocumentLanguage(doc, language);
        }
        if (closed) return;
        await vscode.commands.executeCommand(
          "vscode.diff",
          left,
          right,
          name ? `NURZA · ${name}` : "NURZA · Sebelum ↔ Sesudah",
          { preview: true, preserveFocus: true, viewColumn: column },
        );
        if (closed) closeDiff();
      },
      dispose() {
        closed = true;
        closeDiff();
        documents.delete(left.toString());
        documents.delete(right.toString());
      },
    };
  };
}

export function capture(editor: vscode.TextEditor) {
  const { document, selection, viewColumn } = editor;
  if (!["file", "untitled", "vscode-remote"].includes(document.uri.scheme))
    throw new Notice(
      "Buka file kode biasa atau dokumen baru untuk menerapkan perubahan.",
    );
  checkContext(
    vscode.workspace.isTrusted,
    document.uri.path,
    editor.selections.length,
  );
  const source = document.getText(selection);
  const version = document.version;
  function verify(valid: () => boolean) {
    checkContext(vscode.workspace.isTrusted, document.uri.path, 1);
    ensureCurrent(
      {
        isClosed: document.isClosed,
        version: document.version,
        getText: () => document.getText(selection),
      },
      version,
      source,
      valid(),
    );
  }
  return {
    source,
    viewColumn,
    verify,
    async apply(code: string, valid: () => boolean) {
      verify(valid);
      const target = await vscode.window.showTextDocument(document, {
        viewColumn,
        preserveFocus: true,
      });
      verify(valid);
      if (target.document !== document)
        throw new Notice("Dokumen berubah. Pilih ulang kode.");
      const text =
        document.eol === vscode.EndOfLine.CRLF
          ? code.replaceAll("\n", "\r\n")
          : code;
      // VS Code rejects a version conflict between edit and commit.
      const success = await target.edit(
        (edit) => edit.replace(selection, text),
        { undoStopBefore: true, undoStopAfter: true },
      );
      if (!success)
        throw new Notice(
          "Editor tidak dapat mengubah pilihan. Periksa apakah file hanya-baca.",
        );
    },
  };
}
