# NURZA Desktop Beta

**0.2.0-beta.1 · Still in development.** The native workspace is available as source code to test on Apple Silicon Macs. There is no public native installer. You can [install the web app](https://nurza.ai.id/pasang) to use chat without granting project access.

[Petunjuk bahasa Indonesia](../docs/desktop.md) · [Web guide](https://nurza.ai.id/docs/desktop) · [Terminal agent](../cli/README.md)

![A sample project open in the native coding workspace](../docs/assets/desktop-workspace.png)

## Try a project

1. Open **Ruang kode** and select **Pilih folder proyek** or press ⌘O. Pick a small test project under version control. Confirm the displayed path. The app starts each new folder in **Tanya dulu**.
2. Select **Hubungkan akun**. The agent uses a registered NURZA account and the same device sign-in and usage limits as the CLI. An existing CLI login is reused only when you connect. Otherwise match the short code in your browser and approve it. Never share the code.
3. Search the file list and select a file to preview it. **Sebut di tugas** adds the relative name to the draft. Browsing locally does not send a task.
4. Try this request in a test project with an addition function.

   > Fix the addition function, add a test for negative numbers in a new file, run the tests and summarize the changes.

5. Inspect the diff. **Izinkan sekali** accepts this edit. **Izinkan semua edit tugas ini** allows direct text edits, creation and deletion in the selected project until this request finishes, fails or is stopped. Command execution, importing command results and MCP tools still need their own approval. **Tolak** refuses.
6. Check **Perubahan** and review the result in Git. Use **Urungkan perubahan sesi terakhir** or `/undo` to review the file list before restoring the last tracked session. This can cover several tasks. Anything you edited again is skipped. Untracked effects of commands, large or ignored files and external operations may not be reversible.

[Review example](../src/assets/desktop-beta.png) · [Compact dark window](../docs/assets/desktop-review-dark.png)

## Permissions

| Mode in the app | Files | Commands |
| --- | --- | --- |
| Baca saja | Read and plan | Unavailable, including MCP |
| Tanya dulu | Review direct changes, with an optional one-task grant | Review each command and its proposed imports |
| Edit langsung | Apply directly while selected | Ask before running |
| Otomatis | Apply directly | Available with a working sandbox. Run ordinary commands in a test copy |

**Full-access commands always ask.** They can run in your real project, use the network and affect other files on your computer. Review the complete command. MCP is off by default. Only servers in [your own CLI configuration](../cli/README.md) are eligible. Each discovery or tool call asks separately and runs with the rights of your operating-system account. A server in a project cannot register itself.

When you submit a task, NURZA and its model provider may process the folder name, visible file list, project instructions, code excerpts, tool results and command output. Filtering can miss secrets. Use only projects you may share. **Lepas dari ruang kode** clears the workspace conversation, draft and automatic permissions. The CLI device credential remains stored. Revoke it in account settings to end device access. Desktop does not create CLI conversation history. Local backups for undo are separate.

## Controls

| Action | Control |
| --- | --- |
| Choose or switch a project | ⌘O or `/folder` |
| Start a fresh task | ⌘N or `/new` |
| Check usage while the agent works | `/usage` or **Pemakaian akun** |
| Inspect permissions or MCP | `/permissions`, `/status`, `/mcp` |
| Change reasoning effort | `/effort low`, `/effort medium`, `/effort high` |
| Preview a local app or static site | `/preview` and confirm. Use `/preview logs` for diagnostics and `/preview stop` to stop the server. |
| Stop a task | Square button, or Esc with no menu or dialog open |
| Open web chat or return to the workspace | ⌘⇧C or ⌘⇧P |
| Refresh files or zoom | ⌘R, ⌘=, ⌘−, ⌘0 |

Esc dismisses account usage first, including while loading. A review arriving at the same time waits behind it. When a review is visible, Esc declines it. A stopped task leaves changes already written on disk. The [local preview](../cli/README.md#preview-a-local-app) detects Laravel, React with Vite, Next.js and other supported frameworks. Check the separate command review before allowing real project code to run with your account access. Other local programs may reach the preview. Refresh static snapshots after edits.

## Build on a Mac

Install Node.js 24, stable Rust with rustfmt and Clippy, and the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/). Run these commands from the root of the **complete** repository. The app links the Rust agent from `cli/` and uses the root frontend dependencies. No separately installed CLI binary is required.

```sh
npm ci
npm --prefix desktop ci
npm --prefix desktop run dev
```

The first window is the local workspace. **Obrolan NURZA** opens the official web chat in a separate window with no folder or shell capability. The chat profile is separate from your browser. Use the browser for Google sign-in and device-specific authentication.

For a local chat demo, run `npm run demo` from the root. In another terminal run `npm --prefix desktop run ui` followed by `cargo run --locked --manifest-path desktop/src-tauri/Cargo.toml -- --demo`. Choose **Obrolan NURZA**. The debug flag affects only the chat window. Connecting the coding workspace still uses the official service.

## Verify a change

Stop the demo to release port 4185. Run the following from the root. The UI suite needs Google Chrome and Playwright WebKit on the development Mac. Install the WebKit test runtime with `npx playwright install webkit` if needed.

```sh
npm run build
npm --prefix desktop run check
npm --prefix desktop run test:ui
npm --prefix desktop run smoke
cargo test --manifest-path cli/Cargo.toml --locked
```

Community CI runs these workspace checks on macOS for pull requests that change Desktop, the shared CLI agent, their dependencies or the CI job. The job uses local fixtures and does not sign or publish an app.

The UI tests exercise light and dark layouts, the permission dialog, delayed usage, keyboard handling and accessibility with a simulated event source. The hidden macOS smoke test drives the native webview with a temporary project and scripted model. It edits, creates and removes files, refuses a separate full-access command and checks undo. It also checks offline startup and chat isolation. Neither test requires a real account. The fixture is excluded from release builds.

## Test a local bundle

```sh
npm --prefix desktop run build -- --bundles app --no-sign -- --locked
app="${CARGO_TARGET_DIR:-desktop/src-tauri/target}/release/bundle/macos/NURZA.app"
codesign --force --sign - --timestamp=none "$app"
codesign --verify --deep --strict --verbose=2 "$app"
open "$app"
```

The ad hoc signature is for testing on the build Mac. Do not distribute this bundle or disable operating system protections. Public Mac distribution still needs a reviewed package, [Developer ID signing and notarization](https://v2.tauri.app/distribute/sign/macos/) and installation tests. No Windows or Linux installer has been validated for this Beta.
