# Changelog

## Unreleased

### Client previews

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
