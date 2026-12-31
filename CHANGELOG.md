# Changelog

## Unreleased

### Web installation

- [Install NURZA](https://nurza.ai.id/pasang) from the home page or chat sidebar. Confirm a supported browser prompt or use the [device instructions](docs/install.md). The native Mac client remains a local preview.
- Desktop previews now open public updates from the app menu and hide the web installation prompt.
- Terminal tests supply input before launching the child process to avoid a broken pipe if a command exits immediately.

### Client previews

- In CLI 0.8 Beta and the Desktop workspace, [local previews](cli/README.md#preview-a-local-app) run Laravel with Vite, React, Next.js, Vue, Svelte, Astro, Angular, Django and PHP. Review the local commands once, then keep working while the server runs. Use `/preview logs` to inspect output and `/preview stop` to shut it down.

- CLI 0.7.0 saves agent conversations per project on your computer. Continue with `nurza --continue`, `nurza --resume` or `/resume`. New commands: `/rename`, `/compact`, `/context`, `/diff`, `/export`, `/review`, `/init` and `/clear`. Set `NURZA_NO_HISTORY=1` to save nothing. `nurza logout` now deletes the saved conversations too. See [the CLI guide](cli/README.md#continue-a-conversation).
- CLI 0.7.0 can allow all text edits for one task. Commands still ask separately.
- CLI 0.6.0: switch folders from full-screen chat, check account usage and permissions, select reasoning effort, and approve optional local MCP tools. See [the guide](https://nurza.ai.id/docs/terminal).
- [Updates](https://nurza.ai.id/pembaruan) collects public web changes and stable releases in English and Indonesian.

- CLI 0.5.0 adds a full-screen agent and chat, a plain fallback and Indonesian or English based on your region. Use `nurza lang` to check.

- CLI 0.4.2 keeps Enter and Ctrl+C working in a terminal that another program left in raw mode.
- Install the CLI with one command on macOS, Linux and Windows. `nurza` opens the agent and signs in through the browser when needed.
- VS Code 0.4.0 adds a panel for the agent. It uses the installed CLI through `nurza agent --bridge`, new in CLI 0.3.0.
- CLI 0.2.0 adds `nurza agent`. It reads a project, edits several files, runs tests and continues until the task is finished. It asks before changes by default. `--auto` runs commands in a disposable, sandboxed copy on macOS. `nurza undo` restores the latest session.
- Run `nurza edit` from a terminal to open a reviewed edit in VS Code. The handoff carries no code, instruction, path or credential. The editor asks for confirmation and checks its own account.
- A terminal confirmation now requires a complete affirmative reply. VS Code discards its temporary comparison with the panel and refuses a selection that changed during sign-in.
- Rust terminal client with local preview, device authorization and temporary coding requests.
- VS Code 0.3.0 adds reviewed selection edits with native comparisons and Undo.
- Web authorization identifies the CLI and VS Code separately. Each connection can be revoked independently.

- Open the same public contribution repository from web settings, the desktop menu or the VS Code Command Palette without sending the current chat or selection.
- The React and TypeScript web client includes a local simulation, account file storage with a 200 MB limit, and tests for Chromium and mobile WebKit.
- The Rust and Tauri desktop client adds a dedicated window with native menus and keyboard shortcuts.
- The VS Code extension requires a registered account, previews the selected code before sending it, and supports disconnecting from the editor or the web.

### Community

- English and Indonesian guides for using NURZA and proposing changes.
- Six sample questions with contrasting cases and an offline structure checker.
- Separate issue forms for answer corrections, client bugs and feature proposals.

This log describes repository changes. Availability in the live service depends on a separate release.
