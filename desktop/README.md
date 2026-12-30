# NURZA desktop

The Rust and Tauri client opens the NURZA web experience in a dedicated window, with a local connection screen, native menus, zoom shortcuts and a browser fallback. The desktop profile is separate from your browser. Use the browser for Google sign-in, device-specific authentication and microphone features.

## Run a local demo

Use Node.js 24, stable Rust with rustfmt and Clippy, and the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for your platform. The native tests have been run on macOS with Apple Silicon.

From the repository root, start the local web sandbox.

```sh
npm ci
npm run demo
```

In a second terminal, from the same root, run the debug build with the local demo flag.

```sh
cd desktop
npm ci
cargo run --locked --manifest-path src-tauri/Cargo.toml -- --demo
```

**Without `--demo` the app opens the official service.** The demo option is available only in debug builds.

## Test a change

Stop the demo first so the test can use port 4185. From the repository root, with both sets of dependencies installed, run the following commands.

```sh
npm run build
npm --prefix desktop run check
npm --prefix desktop run smoke
```

The smoke test checks the offline screen and sends a synthetic prompt to the local sandbox. Keep the supported navigation rules in [policy.rs](src-tauri/src/policy.rs) and the empty webview capabilities in [tauri.conf.json](src-tauri/tauri.conf.json) intact when working on UI.

## Find the project

Choose **NURZA → NURZA Community di GitHub…** to open the project in your default browser. The address is fixed and contains no chat or account information.

## Shortcuts on Mac

| Action | Shortcut |
| --- | --- |
| New chat | ⌘ ⇧ O |
| Find a chat | ⌘ K |
| Refresh | ⌘ R |
| Open the web app | ⌘ ⇧ B |
| Zoom in, out or reset | ⌘ =, ⌘ −, ⌘ 0 |

A source build is for testing. No signed public installer is distributed here. [Return to NURZA](../README.md).
