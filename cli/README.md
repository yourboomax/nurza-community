# NURZA CLI

Ask coding questions from a terminal, or let `nurza agent` work through a task in your project. The agent reads the code, edits files, runs your tests and tries again until it is done. Other commands only see the question and text you pipe to them. For reviewed changes inside an editor, use [NURZA for VS Code](../extensions/vscode/README.md#edit-a-selection).

**Source preview 0.3.0.** Sending a question or a task requires a registered NURZA account and a service that supports terminal pairing and the agent. The help, version and preview commands work offline.

## Install from this repository

Use stable Rust 1.92 or later with Cargo. Run from the repository root.

```sh
cargo install --locked --path cli
nurza --version
nurza --help
```

Cargo normally places the executable under `$HOME/.cargo/bin`. Use `cargo uninstall nurza-cli` to remove a Cargo installation. Sign out before uninstalling.

## Try it offline

```sh
printf '%s\n' 'fn double(x: u32) -> u32 { x * 2 }' | nurza ask --preview "What happens on overflow?"
```

The command prints the exact prompt. No account check or network request occurs. Use sample data. Shell history, terminal scrollback and process arguments may be visible to other tools on your device.

## Connect an account

1. Run `nurza login`. Use `nurza login --open` to also open the official site in your default browser.
2. Visit [NURZA](https://nurza.ai.id/chat#cli), sign in and open **Pengaturan → VS Code dan CLI**. Select **Terminal (CLI)**. Enter only the code from your own terminal within five minutes. Never approve a code sent by someone else.
3. Run `nurza status` and match the six-character connection identifier on the web. Each terminal login has its own grant. The CLI does not reuse an editor or browser credential.
4. Run `nurza logout` to revoke access and clear your local credential. If offline, also revoke the connection from web settings. A link ends when its approving web session expires or is revoked, and after at most 30 days.

The CLI uses the operating system credential store through [keyring](https://docs.rs/keyring/3.6.3/keyring/). macOS uses Keychain. Windows uses Credential Manager. Linux uses its kernel keyring, which can clear credentials when a session ends. The macOS Apple Silicon build has been tested. No plaintext fallback is provided. If account linking is unavailable, the client remains signed out.

## Let the agent work on a project

```sh
cd your-project
nurza agent
nurza agent "Fix the failing test and explain the cause"
nurza agent --auto "Add input validation to the signup form and test it"
```

| Mode | Edits | Commands |
| --- | --- | --- |
| `nurza agent` | Shows a diff and asks | Asks |
| `--edit` | Applied after showing the diff | Asks |
| `--auto` | Applied after showing the diff | Run without asking in a disposable copy (macOS) |
| `--plan` | None. Reads and proposes a plan | None |

In a session, switch with `/auto`, `/edit`, `/tanya` (ask) or `/rencana` (plan). `/undo` restores the changes, `/baru` starts a new conversation and `/exit` leaves. Ctrl+C stops the current step. Without an interactive terminal, use `--auto --yes "task"`.

`nurza undo` restores the files from the latest agent session in the current folder. It skips a file you changed afterwards. Large files, ignored files and the effects of full-access commands outside your source files cannot be restored, so commit your work first.

To use the agent in a side panel, install [NURZA for VS Code](../extensions/vscode/README.md#let-the-agent-work-on-a-project). It starts `nurza agent --bridge`, which exchanges one JSON object per line. The CLI still performs every check.

### What it can access

- The agent sends file names, the parts of files it reads and command output to NURZA and its model provider. The first run in a folder asks for permission. Use it only with code you are allowed to share.
- `.env` files, keys, credentials and `.git` are never read or changed by its file tools. Likely secrets in other files and in output are masked. This filter is not perfect.
- On macOS, commands run in a temporary copy inside a system sandbox. They have no internet, cannot read your other folders or usual database ports, and cannot write to the project or `.git`. Changed source files are shown as a diff and then copied back. Local servers on other ports remain reachable.
- Installing packages, Git writes and local databases need full access to the real project. NURZA asks every time, even with `--auto`. Read the command before you approve it.
- Linux and Windows have no sandbox yet. Every command asks and runs in the real project. Only Apple Silicon has been tested.
- `NURZA.md`, `AGENTS.md` or `CLAUDE.md` in the project root can describe your conventions.

The model can be wrong. Review the result with `git diff` before you commit.

## Start an edit in VS Code

With the [NURZA extension](../extensions/vscode/README.md) installed in VS Code desktop, select a block in a trusted project. In a local terminal, run the following command without arguments.

```sh
nurza edit
```

Confirm the request in the correct VS Code window. Describe your change there. Review the snippet and instruction before sending, compare the result and choose **Terapkan** to apply it. Undo in the source file reverses the edit.

This command opens a fixed [VS Code link](https://code.visualstudio.com/api/references/activation-events#onuri). It ignores stdin and passes no text, file names, paths or account data. The command itself never writes a file. The extension requires its own registered account connection, even if the terminal is signed in. If your desktop has no handler or opens the wrong window, cancel and run **NURZA: Ubah kode pilihan** from the intended window instead.

## Ask a question

```sh
nurza ask "Explain borrowing in Rust with a small example"
cat example.rs | nurza ask "Suggest a boundary test"
nurza
```

In interactive mode each question starts a fresh temporary conversation. Type `/exit` to leave or press Ctrl+C to stop. Piped input is shown for confirmation before sending. Type `y`, `yes` or `ya` and press Enter to confirm. A blank line cancels. `--yes` permits sending piped input without a second prompt. Use it only for material you have already reviewed. `--preview` always takes priority. Limit the question to 1,000 characters and a snippet to 16,000 UTF-16 code units. The client accepts UTF-8 text. Remove secrets and personal information yourself.

## Verify a change

```sh
cargo fmt --manifest-path cli/Cargo.toml --check
cargo clippy --manifest-path cli/Cargo.toml --locked --all-targets -- -D warnings
cargo test --manifest-path cli/Cargo.toml --locked
cargo build --manifest-path cli/Cargo.toml --locked --release
```

The suite uses local fixtures for device approval, streaming and revocation. The tests make no live account changes. [Public contribution guide](../CONTRIBUTING.md) · [License](../LICENSE)
