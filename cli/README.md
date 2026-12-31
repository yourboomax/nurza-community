# NURZA CLI

**Beta.** This terminal client is in active development.

Ask coding questions from a terminal, or let `nurza agent` work through a task in your project. The agent reads the code, edits files, runs your tests and tries again until it is done. Other commands only see the question and text you pipe to them. For reviewed changes inside an editor, use [NURZA for VS Code](../extensions/vscode/README.md#edit-a-selection).

## Install

**macOS and Linux**

```sh
curl -fsSL https://nurza.ai.id/install.sh | sh
```

**Windows PowerShell**

```powershell
irm https://nurza.ai.id/install.ps1 | iex
```

Then open a new terminal in a project folder and run `nurza`. Press Enter on the sign-in screen to open your browser.

| System | Builds |
| --- | --- |
| macOS | Apple Silicon and Intel |
| Linux | x86-64 and ARM64, static binary for any distribution |
| Windows 10, 11 and Server | x86-64 and ARM64 |

Every release is installed on each of these systems in GitHub Actions with the same command before it becomes the latest version. The installer checks the SHA-256 checksum and needs no administrator rights. It installs to `~/.local/bin`, or `%LOCALAPPDATA%\Programs\nurza` on Windows, and adds the folder to your PATH. Set `NURZA_VERSION`, `NURZA_INSTALL_DIR` or `NURZA_NO_MODIFY_PATH=1` to change that. The files also have [build provenance](https://docs.github.com/actions/security-for-github-actions/using-artifact-attestations). Windows builds are not code signed, so a manual download can show a SmartScreen warning.

Update with `nurza update`. To uninstall, run `nurza logout` and delete the `nurza` program and the `.nurza` folder in your home folder.

### Build from source

With Rust 1.92 or newer, run `cargo install --locked --path cli` from the repository root. On Linux you also need a C compiler, `pkg-config` and the OpenSSL headers.

## Screen and language

`nurza` and `nurza chat` open a separate full-screen terminal view. Press Enter to send, Ctrl+J to insert a newline, PgUp/PgDn to scroll, and Esc to stop. Type `/` to open the command menu. Use ↑ and ↓ to select a command and Enter to run it. The first choice is `/usage`, so `/` followed by Enter shows your account usage. Use ↑, ↓ or PgUp/PgDn to scroll the usage panel and Esc to close it. You can check usage while a task runs. Its contents stay out of the conversation and copied transcript. Tab completes a name, Esc closes the menu and Shift+Tab switches agent modes. Type `/exit` to return to your shell. `nurza --plain` and `nurza chat --plain` keep the line-by-line interface. Pipes and the editor bridge do not open the full-screen interface.

The CLI and installer use Indonesian for Indonesia and English otherwise. Detection stays on the device: macOS region, Windows home region, or Unix locale and time zone. No IP or geolocation service is used. Your messages and source files are not translated. The language setting controls the CLI, not the language of the website or model responses.

| Command | Effect |
| --- | --- |
| `nurza lang` | Print the current language, without signing in |
| `nurza lang id` / `nurza lang en` | Remember a language in `~/.nurza/language` |
| `nurza lang auto` | Clear the saved preference |
| `nurza --lang en chat` | Override for this run only |

The `--lang` option comes first. It overrides `NURZA_LANG`, then the saved preference, then region detection. Set `NURZA_LANG` to `id` or `en` to override the installer as well.

## Try it offline

```sh
printf '%s\n' 'fn double(x: u32) -> u32 { x * 2 }' | nurza ask --preview "What happens on overflow?"
```

The command prints the exact prompt. No account check or network request occurs. Use sample data. Shell history, terminal scrollback and process arguments may be visible to other tools on your device.

## Connect an account

1. Run `nurza` and press Enter on the sign-in screen, or run `nurza login` directly. The browser opens with the code filled in.
2. Sign in or create an account. Compare the code with your terminal and choose **Izinkan**. Never approve a code someone else sent you.
3. Return to the terminal. It continues by itself.

Over SSH, open the address shown on any device. `nurza login --no-browser` never opens a browser. `nurza status` shows the connection and `nurza logout` revokes it. You can also revoke it in **Pengaturan → VS Code dan CLI** on the web. A connection ends with the web session that approved it, and after at most 30 days.

The sign-in is stored in the macOS Keychain, Windows Credential Manager, or on Linux in `~/.nurza/credentials`, readable only by your user.

## Local commands and account usage

- `/folder ~/work/shop` opens one project from chat or a different project. Use a path without shell quotes, including for spaces. The agent starts fresh in ask mode. A new folder needs approval before its contents are read. Your home directory and drive roots cannot be projects.
- `/usage` or `nurza usage` reads the signed-in account’s totals today and over 30 calendar days (Jakarta time), agent step limits and reset times. The limits are 300 steps in one hour and 1,200 in 24 hours per account. Each window starts at its first step. Reported tokens, estimates and requests without token data are separate. You and authorized administrators can see account aggregates, not prompts or file names in the report. [Usage on the web](https://nurza.ai.id/settings/usage). A single task may use many steps; these numbers are not a bill. Historical data starts when the service enables accounting.
- `/effort low`, `/effort medium`, `/effort high` select the requested reasoning level for subsequent turns in the current session. Model support varies. This never changes file or command permissions.
- `/status` and `/permissions` show the current mode, folder, and command restrictions. `/mcp` shows the local configuration, not a list of running processes.

### Continue a conversation

Agent conversations are saved per project folder, so you can close the terminal and go on later.

| Command | Effect |
| --- | --- |
| `nurza --continue` or `-c` | Open the latest conversation of this folder |
| `nurza --resume` or `-r` | Choose one from a list. Add an ID to open it directly |
| `nurza sessions` | List the conversations of this folder with their IDs |
| `nurza sessions clear` | Delete the saved conversations of every folder, after a question. `--yes` skips it |
| `/resume` | Choose a conversation. Type to search, Enter to open, Ctrl+D twice to delete |
| `/rename name` | Name the current conversation |
| `/new` or `/clear` | Start a new conversation. The previous one stays in `/resume` |
| `/compact` | Replace a long history with a summary. This uses one agent step. The full version stays in `/resume` |
| `/context` | Show how full the history is |
| `/diff` | Show the files changed in this session |
| `/export` | Write the conversation to `nurza-ID.md` in the project, without file contents or command output |
| `/review` | Review uncommitted Git changes. NURZA sends the diff, shortened if it is long. The agent can read files but cannot edit or run anything during the review. Uses agent steps |
| `/init` | Ask the agent to write or improve `AGENTS.md`. This is an ordinary task and uses agent steps |

`nurza --continue "task"` opens the latest conversation and starts the task. Files may have changed since then. Permissions do not come back with a conversation. `/resume` also returns from `/edit` or `/auto` to ask mode, and plan mode stays read-only. Add `--edit`, `--auto` or `--plan` on the command line to start in another mode.

The history is stored in `~/.nurza/sessions` on this computer, in a folder that only your user can open on macOS and Linux. It holds your messages, the answers, and the parts of files and command output the agent used, with likely secrets masked. The filter is not perfect. NURZA keeps the 30 latest conversations per folder for up to 30 days. Set `NURZA_NO_HISTORY=1` to save nothing. The history belongs to the sign-in on this computer. A new sign-in, also with the same account, starts with an empty list. `nurza logout` deletes the history. After a sign-in expires or is revoked on the web, its history is deleted within the 30 days. Questions in `nurza chat` and the VS Code panel are not saved here.

## Preview a local app

Open `nurza` in the app directory and enter `/preview` or **run locally**. Review the commands, approve once, then open the displayed `http://127.0.0.1` address with its port. Keep using the agent while the server runs. The new framework support is in the 0.8 beta. Earlier versions preview static files only.

| Project | What NURZA starts |
| --- | --- |
| Laravel | PHP via Artisan. A project using `laravel-vite-plugin` also gets a Vite server for assets. Open the Laravel address. |
| React, Vue or Svelte with Vite | The local Vite development server, even when the folder contains `index.html` |
| Next.js, Astro, Angular or Create React App | The project's local Next, Astro, Angular CLI or `react-scripts` executable |
| Django | `manage.py runserver` with Python from the project’s `.venv` or `venv` when available |
| PHP | PHP's development server with `public/` as the document root. It requires `public/index.php`. |
| Static HTML | An in-memory copy of visible HTML and web assets up to 64 MiB. Run `/preview` again after edits, then reload the page. |

Choose the app directory with `/folder` if your repository holds several projects. Install the runtime and project dependencies first. For Laravel, prepare the local environment, application key and any database your project needs. A Laravel project with prebuilt assets can use `public/build/manifest.json` when Vite is absent. NURZA leaves an existing `public/hot` alone. Check for another Vite process before retrying.

| Command | Effect |
| --- | --- |
| `/preview status` | Show the current URL or whether the server stopped |
| `/preview logs` | Show recent output locally. Review it for secrets before sharing. |
| `/preview stop` | Stop the servers started for this preview. Switching folders or exiting also closes them. |
| `/preview static` | Explicitly serve the static snapshot only. Stop any running framework preview first. |

A preview uses a free loopback port. Other local programs can reach it. During startup, press Esc to cancel in the full-screen terminal. If the server fails to listen within 20 seconds, NURZA stops it. A listening port confirms startup. Check the page and logs for application errors.

To preview an existing build, the agent can propose `vite preview`, `astro preview` or `next start`. The corresponding `npm run preview` or `npm start` scripts are recognized by their framework entry. Build the project first. The interactive `/preview` command uses development mode.

Only approve projects you trust. Development servers run as your user in the real folder and may read `.env`, contact a database, or write caches. Even automatic mode requires a separate approval. Plan mode cannot start a preview. Recognized agent requests such as `npm run dev`, `php artisan serve` and `python3 -m http.server` use the same supervised preview. NURZA displays the commands it will actually use. It skips custom package scripts, dependency installation, migrations and queue workers.

## Optional local MCP tools

The agent supports local stdio MCP tools. Only add servers you trust to `~/.nurza/mcp.json` yourself. For example, replace the path below with an installed standalone program outside the project:

```json
{"mcpServers":{"docs":{"command":"/absolute/path/to/docs-server","args":[]}}}
```

Restart the agent to reload the file. Each discovery or call asks first, even in automatic mode. Plan mode cannot run an MCP server. A server runs as your user, outside the command sandbox, in an empty temporary directory with a minimal environment. Configured aliases, tool schemas and filtered text results can reach the model. Do not include secrets in names or arguments. This preview does not support remote HTTP servers, OAuth, persistent sessions, resources or prompts.

## Let the agent work on a project

```sh
cd your-project
nurza
nurza "Fix the failing test and explain the cause"
nurza --auto "Add input validation to the signup form and test it"
```

| Mode | Edits | Commands |
| --- | --- | --- |
| `nurza` | Shows a diff and asks | Asks |
| `--edit` | Applied after showing the diff | Asks |
| `--auto` | Applied after showing the diff | Run without asking in a disposable copy (macOS) |
| `--plan` | None. Reads and proposes a plan | None |

In ask mode, review the first proposed text edit. Press **1** to approve once, **2** to allow all edits for this task, or **3** or **Esc** to refuse. The second option covers creating, editing and deleting text files in the approved project. It expires when that task ends, fails or is stopped. A queued request asks again. Commands, importing their results from a test copy and MCP still need separate permission. In `--plain`, enter `k` for this task only. The existing `s` option there is for the session.

In a session, switch with `/auto`, `/edit`, `/tanya` (ask) or `/rencana` (plan). `/undo` restores the changes, `/baru` starts a new conversation and `/exit` leaves. Ctrl+C stops the current step. Without an interactive terminal, use `--auto --yes "task"`.

`nurza undo` restores the files from the latest agent session in the current folder. It skips a file you changed afterwards. Large files, ignored files and the effects of full-access commands outside your source files cannot be restored, so commit your work first.

To use the agent in a side panel, install [NURZA for VS Code](../extensions/vscode/README.md#let-the-agent-work-on-a-project). It starts `nurza agent --bridge`, which exchanges one JSON object per line. The CLI still performs every check.

### What it can access

- The agent sends file names, the parts of files it reads and command output to NURZA and its model provider. The first run in a folder asks for permission. Use it only with code you are allowed to share.
- `.env` files, keys, credentials and `.git` are never read or changed by its file tools. Likely secrets in other files and in output are masked. This filter is not perfect.
- On macOS, commands run in a temporary copy inside a system sandbox. They have no internet, cannot read your other folders or usual database ports, and cannot write to the project or `.git`. Changed source files are shown as a diff and then copied back. Local servers on other ports remain reachable.
- Installing packages, Git writes and local databases need full access to the real project. NURZA asks every time, even with `--auto`. Read the command before you approve it.
- Linux and Windows have no sandbox yet. Every command asks and runs in the real project, even with `--auto`.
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
nurza chat
```

In `nurza chat` each question starts a fresh temporary conversation. Type `/exit` to leave or press Ctrl+C to stop. Piped input is shown for confirmation before sending. Type `y`, `yes` or `ya` and press Enter to confirm. A blank line cancels. `--yes` permits sending piped input without a second prompt. Use it only for material you have already reviewed. `--preview` always takes priority. Limit the question to 1,000 characters and a snippet to 16,000 UTF-16 code units. The client accepts UTF-8 text. Remove secrets and personal information yourself.

## Verify a change

```sh
cargo fmt --manifest-path cli/Cargo.toml --check
cargo clippy --manifest-path cli/Cargo.toml --locked --all-targets -- -D warnings
cargo test --manifest-path cli/Cargo.toml --locked
cargo build --manifest-path cli/Cargo.toml --locked --release
```

The suite uses local fixtures for device approval, streaming and revocation. The tests make no live account changes. [Public contribution guide](../CONTRIBUTING.md) · [License](../LICENSE)
