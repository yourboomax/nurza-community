# Develop a NURZA client

[Overview](../README.md) · [Code map](../ARCHITECTURE.md) · [Contribute](../CONTRIBUTING.md) · [Security](../SECURITY.md)

Start with the web sandbox. It supplies repeatable, fictional data so a change is easy to reproduce on another machine. Keep the local server on loopback. Use a disposable browser profile and sample files.

## Start the web sandbox

Install Git and Node.js 24 with npm. The lockfiles in the root, desktop and extension directories are independent.

```sh
git clone https://github.com/yourboomax/nurza-community.git
cd nurza-community
npm ci
npm run demo
```

Open [the demo](http://127.0.0.1:4185/chat). For hot reload, stop that process using Ctrl+C and run `npm run dev`. The development server uses [port 5174](http://127.0.0.1:5174/chat). No environment file is needed.

### Try a repeatable case

| Input or action | Expected result |
| --- | --- |
| Visit `/#kampus` and reload | The campus illustration and **Buka chat** are visible. The FAQ is at `/#dokumentasi`. |
| Open `/#cerita` and select **Dari kain ke kode** | The third chapter and its video frame appear. The video only loads after a visitor selects a chapter or presses play. |
| Visit `/docs/berkas#batas` and select **EN** | The same section reads **File size limits**. Reload to verify the language choice. |
| Open `/fitur`, choose **Write**, then **Try in chat** | The sample prompt appears as an unsent draft. Return to the guides to check for **Copy prompt**. |
| Send `/sources` | A prepared reply includes a Rust reference. Reload to check the reference remains visible. |
| Send `/slow` | The mock waits six seconds. Select **Hentikan**, then send a new question. |
| Send `/error` | A simulated service failure lets you check recovery. |
| Choose **Coding** | A sample code block exercises rendering and copying. |
| Choose **Buat gambar** | A placeholder exercises the image interface. |

The simulation does not perform live inference or search. External references and links to the official site leave the demo. Do not use real credentials, confidential files or identifying examples.

### Try a signed-in screen

1. Open [the registration page](http://127.0.0.1:4185/daftar) in the demo. Use a fictional name and an address such as `demo@example.com`. Only addresses ending in `@example.com` are accepted.
2. Select **Lanjutkan → Buka tautan uji → Konfirmasi dan lanjutkan**. No email is sent. Choose **Lewati** if prompted.
3. In **Lampiran dan alat → Berkas akun**, choose a small text file and save it. Saving the same bytes twice should count once. Download it, compare it with the original and delete it. The meter should return to its previous value. The limit is 200,000,000 bytes per account.
4. In **Pengaturan → VS Code dan CLI**, use `TEST-2345` to exercise the local approval and revocation screens. This example code only changes the simulated UI. It cannot sign in an extension.
5. Stop the process to discard its in-memory account data. Clear site data in the test profile to remove device preferences and any offline copies.

### Verify settings

Use `/settings/account` after the fictional registration above. Edit the profile name, open the same account in another tab and check that the name updates. Open `/settings/appearance` to try a different theme. Choose **Umum → Bahasa tampilan** to test English. Visit `/settings/usage` to check activity and storage. The browser tests use sample usage totals, including requests that lack token counts.

A service without profile support still accepts the previous display-name action. If usage totals are unavailable, saved chat counts and file storage remain accessible. The sandbox does not issue real credentials or contact other people.

## Test the web client

From the repository root, run the checks and install the browsers for the first test run. Stop any demo already using port 4185. Playwright starts and stops its own server.

```sh
npm run check
npx playwright install chromium webkit
CI=true npm run test:ui
```

In PowerShell set `$env:CI = 'true'` before `npm run test:ui`. On Linux the browser installation may require system dependencies. Local runs with `CI` unset use installed Google Chrome and Playwright WebKit. Run `npm run build` again after changes before running UI tests directly.

`npm run check` validates example structure and local documentation links, runs the Node tests and builds the TypeScript web client. It does not evaluate the truth of an answer. The documentation check uses the Git index, so stage new linked files first. For a documentation-only change, use `node scripts/links.mjs` and `node scripts/examples.mjs`.

## Work on desktop, CLI or VS Code

| Target | Setup and verification |
| --- | --- |
| [Rust desktop](../desktop/README.md) | Install the root and desktop dependencies, Rust and the Tauri prerequisites. A normal launch opens the local coding workspace. The debug `--demo` flag connects the separate chat window to the sandbox. Run the Rust, UI and native smoke tests. |
| [Terminal CLI](../cli/README.md) | Run the Rust tests. Try a local prompt with `nurza ask --preview`. In the web sandbox use `TERM-2345` for terminal approval. |
| [VS Code](../extensions/vscode/README.md) | Install the extension dependencies and run the unit, API and panel checks. The host test uses a disposable profile. A running extension requires an approved registered account and a compatible official service. |

## Prepare a pull request

Describe a real user task using synthetic data. Include one success case and one case that should stay unchanged. Link a test or an authoritative source with a section and date. For UI work, show small and large screens, keyboard navigation and cancellation where relevant. State exactly what you tested and what you could not test. See the [pull request template](../.github/pull_request_template.md).

## Troubleshooting

- **Port already in use.** Stop your previous demo or dev server. Do not terminate another user's process.
- **Old UI after a change.** Rebuild the sandbox, reload, then check for cached site data in the test profile.
- **Editor stays signed out.** The simulated website cannot authorize an installed extension. Use the extension fixtures to test a feature locally.
- **A generated file appears in your diff.** Leave build output, local storage, screenshots of real accounts, and installation packages out of the pull request.
