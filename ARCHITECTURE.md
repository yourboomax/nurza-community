# Client architecture

[Build locally](docs/development.md) · [Desktop](desktop/README.md) · [VS Code](extensions/vscode/README.md) · [Contribute](CONTRIBUTING.md)

This repository contains four clients and a development sandbox. A web contributor can exercise the interface without live credentials. A desktop contributor can point a debug build at the same demo. Extension tests use a separate simulated connection.

## Follow a message

1. The [composer](src/components/chat/Composer.tsx) collects a draft and the attachments a person selected.
2. [Session state](src/chat/useSession.ts) manages the active chat, sending, cancellation and updates. The [web API client](src/services/api.ts) reads the response stream.
3. The [thread](src/components/chat/Thread.tsx) displays the reply. [Rich text](src/components/chat/RichText.tsx) renders formatted content. Check long code blocks, citations and narrow screens.
4. In local development, [Vite](vite.config.ts) mounts a [loopback simulator](sandbox/api.mjs). The [stream fixture](sandbox/chat.mjs) supplies deterministic content. [Browser tests](tests/client.spec.ts) exercise it with external requests blocked.

## Find a feature

| Area | Entry points | Check before submitting |
| --- | --- | --- |
| Chat and navigation | [App](src/App.tsx), [chat page](src/pages/Chat.tsx), [dialogs](src/components/Dialogs.tsx) | Keyboard focus, loading, stop, retry and reload |
| Attachments | [Files](src/services/files.ts), [PDF](src/services/pdf.ts), [OCR](src/services/ocr.ts), [archive](src/services/archive.ts) | Type, size, readable errors and explicit selection |
| Account storage | [File library](src/components/Storage.tsx), [limits](shared/storage.ts), [local fixture](sandbox/library.mjs) | Explicit save, duplicate bytes, quota, download and deletion |
| Preferences | [Settings](src/components/Preferences.tsx), [memory card](src/components/chat/MemoryCard.tsx), [offline copies](src/services/offline.ts) | Temporary chats, opt-in, cancellation and removal |
| Desktop | [Window lifecycle](desktop/src-tauri/src/main.rs), [workspace worker](desktop/src-tauri/src/workspace/mod.rs), [event bridge](desktop/workspace/bridge.ts), [navigation](desktop/src-tauri/src/policy.rs) | Local-only capabilities, folder choice, scoped permissions, rendering, cancellation, isolation from remote chat and undo |
| CLI | [Main](cli/src/main.rs), [transport](cli/src/api.rs), [validation](cli/src/lib.rs) | Device login, confirmation, streaming and revocation |
| Agent | [Loop](cli/src/agent/mod.rs), [access rules](cli/src/agent/guard.rs), [files and undo](cli/src/agent/project.rs), [sandbox](cli/src/agent/shell.rs), [editor bridge](cli/src/agent/bridge.rs), [tests](cli/tests/agent.rs) | Paths outside the project, private files, stale edits, refusal, interruption, undo and sandbox escapes |
| Agent in VS Code | [View](extensions/vscode/src/agent.ts), [panel](extensions/vscode/src/agentPanel.ts), [CLI process](extensions/vscode/src/runner.ts) | CLI location, stale answers, unsaved files, stop, closing the window and text-only output |
| VS Code | [Entry point](extensions/vscode/src/extension.ts), [selection](extensions/vscode/src/selection.ts), [review](extensions/vscode/src/review.ts), [selection edits](extensions/vscode/src/editor.ts), [panel](extensions/vscode/src/panel.ts) | Signed-out state, workspace trust, selected text, explicit approval, cancellation and revocation |
| Examples | [Bilingual cases](examples/README.md), [checker](scripts/examples.mjs) | Public reference, date and a case where the answer should change |

## Native project access

The packaged `workspace.html` window and remote chat are separate webviews. Only the local workspace can subscribe to the Rust worker and send typed actions. The capability, label and URL checks all apply. Rust chooses the folder through a native picker, resolves file previews by index and issues single-use review IDs. There is no frontend action for an arbitrary shell string, filesystem path or URL.

The workspace links the [CLI agent](cli/src/agent/mod.rs), [device storage](cli/src/store.rs) and [editor API](cli/src/api.rs). A device grant stays in Rust. A serial worker owns one project and conversation. Usage can load independently. The shared agent owns the lifetime of a one-task grant. Closing the workspace cancels outstanding work. [Native tests](desktop/src-tauri/src/workspace/tests.rs) and a [hidden rendering test](desktop/tests/workspace-exercise.js) exercise this boundary using fictional data.

## What stays local

The sandbox stores fictional account state in process memory. A browser may retain preferences and offline copies. Tests should use fresh profiles. The sandbox account does not authorize the official web app or the installed extension.

Keep changes to the service interface reproducible with a minimal fixture. Describe expected input, output, errors and cancellation using fictional values. Never commit credentials, personal records, an exported account, or a captured live session. Follow the [security policy](SECURITY.md) for confidential reports.
