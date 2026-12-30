# NURZA for Visual Studio Code

**Preview 0.4.1 · A registered NURZA account is required.** Let the agent work through a task in your project, or ask about one selection. You can also explain a function, review code or suggest tests.

## Let the agent work on a project

The agent uses the [NURZA CLI](https://github.com/yourboomax/nurza-community/tree/main/cli#install) 0.3.0 or newer. Install it first. The extension finds the standard install folder on each system, `~/.cargo/bin` and Homebrew. Set **NURZA: Cli Path** in your user settings for another location. A project cannot change this setting, and a CLI inside the project is refused.

1. Commit your work. Open a trusted project folder on your computer.
2. Select the NURZA icon in the Activity Bar, or run **NURZA: Buka agen**.
3. Describe the task and choose **Kirim**. The name and selected lines of the active file are included unless you clear the checkbox.
4. The first time, choose **Masuk**, compare the code in your browser and choose **Izinkan**. Then decide whether to trust the folder.
5. Review each step in the panel. **Buka perbandingan** opens the change in the diff editor.

| Mode | Edits | Commands |
| --- | --- | --- |
| Tanya dulu | Ask | Ask |
| Edit otomatis | Applied and shown | Ask |
| Otomatis | Applied and shown | Run in a disposable copy (macOS) |
| Rencana saja | None | None |

**Hentikan** stops the current step. **Undo** restores the latest agent session in this folder and skips files you changed afterwards. Closing the window stops the agent. Full access to the real project, such as installing packages or committing, always asks. Linux and Windows have no sandbox, so every command asks.

Parts of the files it reads and command output are sent to NURZA and its model provider. `.env` files and keys are skipped, but the filter is not perfect. Read [what the agent can access](https://github.com/yourboomax/nurza-community/tree/main/cli#what-it-can-access). Remote and virtual workspaces are not supported.

## Connect an account for selections

1. Use VS Code desktop 1.110 or newer. Open a trusted workspace. In the Command Palette, run **NURZA: Masuk**.
2. Choose **Buka NURZA** and sign in or create your NURZA account in your browser.
3. In **Pengaturan → VS Code dan CLI**, type the eight-character code from your editor. The code expires after five minutes. Never enter a code supplied by someone else.
4. Choose **Hubungkan VS Code**. Return to the editor and wait for the confirmation. If the official service does not support account linking yet, the extension stays signed out.

## Review a sample

Select a small example such as `const count = 4;` and choose a NURZA command from the context menu. Check the preview. **Batal** cancels without sharing the code. **Kirim ke NURZA** sends the displayed text to the official service for a temporary coding conversation. **Hentikan** stops reading the answer. Only the dedicated edit command can replace selected text. These commands never execute a response.

The extension accepts one selection up to 16,000 characters and a question up to 1,000 characters. Only share code you may disclose. Check for private comments, identifiers and secrets yourself. Detection cannot catch every secret.

## Edit a selection

1. Select one block in a trusted workspace. Choose **NURZA → Ubah kode pilihan** and describe the change. For example, request a checked multiplication that returns an optional value.
2. Review the exact question and snippet. Choose **Kirim ke NURZA**. **Hentikan** cancels the request.
3. Review **Sebelum** and **Sesudah**. Choose **Buka perbandingan** to inspect the two read-only snippets in the native diff editor.
4. Choose **Terapkan** to replace the original range in one undoable edit. The extension does not call Save. Your editor's Auto Save setting still applies. Use Undo in the original file to restore the selection.

The extension refuses incomplete or ambiguous code blocks. It checks the current document version, workspace trust and account connection again. If the document changed, select the code again. Closing the panel discards the proposal. It never edits another file or runs the generated code.

### Start from your terminal

With the [NURZA CLI](https://github.com/yourboomax/nurza-community/tree/main/cli) installed, select code in the active VS Code window and run `nurza edit`. Approve the request only if you just started it. This opens the same edit command with no attached text or credential. The editor uses its own account connection. If you have several windows open, check the active selection before continuing.

## Disconnect

The agent shares its connection with the terminal. **NURZA: Keluar** disconnects the editor, stops the agent and offers to sign out of the CLI too.

Choose **NURZA: Keluar** in the editor or **Pengaturan → VS Code dan CLI → Cabut** on the web. VS Code stores the connection in SecretStorage. The grant expires after at most 30 days or when the approving web session ends, whichever comes first. It cannot read saved chats, memories or account files. **Buka NURZA di browser** opens the website without forwarding a selection.

## Find the project

Run **NURZA: Buka NURZA Community di GitHub** to view the source or submit a change. The command opens a fixed project address. It reads no selection and includes no account data. A registered account is still required for every AI command.

## Build and verify

Run `npm ci` at the repository root first. Then run these commands from `extensions/vscode` with Node.js 24.

```sh
npm ci --ignore-scripts
npm test
npm run test:api
npm run test:panel
npm run test:host
npm run package
```

The API test uses an in-memory transport. The panel tests use Chrome or Playwright Chromium with `CI=true`. The optional host test opens an isolated VS Code profile and simulates authentication. Set `NURZA_TEST_CODE` to a trusted VS Code executable if needed. No real account is required for these tests.

To test the package, use **Extensions: Install from VSIX…** in a disposable profile. Select `artifacts/NURZA.vsix` at the repository root. This preview is not a Marketplace release. The installed extension only uses the official service.

[Project](https://github.com/yourboomax/nurza-community) · [Privacy](https://nurza.ai.id/privasi.html)
