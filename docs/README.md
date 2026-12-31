# Using NURZA

[English](README.md) · [Bahasa Indonesia](panduan.md) · [Open NURZA](https://nurza.ai.id/chat) · [Contribute](../CONTRIBUTING.md)

NURZA is an AI assistant from Universitas Nurdin Hamzah in Jambi, Indonesia. Chat uses Indonesian labels. You can ask questions in English or Indonesian.

## Install the app

Choose **Install app** on the home page or above your profile in the chat sidebar. [Install on this device](https://nurza.ai.id/pasang) or [see the steps for your browser](install.md). The browser installs the web app, which opens in its own window on supported devices. The [native Desktop Beta](../desktop/README.md) lets you open one project folder, approve multi-file edits and run tests from a source build.

## Explore features and guides

Select **EN** in the header to switch the home page, **Features** and **Guides** to English. Your browser remembers the choice. On the home page, select **Automatic** next to the paperclip to choose a chat mode. Open **Story** to play the Angso Duo film or read a chapter. **About** takes you to the university campus illustration.

Open **Features** (`/fitur`) for sample conversations. **Try in chat** opens an editable draft. If a draft or attachment is already present, use **Copy prompt** to keep your work intact.

Open **Guides** (`/docs`) to browse topics. Select the search button or press Ctrl and K (⌘ and K on Mac). Use the arrow keys and Enter to jump to a section. Press Esc to close search.

[Home on a phone](assets/beranda-ponsel.png) · [Guides on desktop](assets/panduan.png)

## Terminal, usage and MCP

Read the [complete terminal reference](../cli/README.md) or [interactive web guide](https://nurza.ai.id/docs/terminal). In full-screen chat, select a project with `/folder ~/work/shop`. Check permissions with `/permissions`, then use `/usage` and `/effort medium` separately. Account usage is also in [Settings](https://nurza.ai.id/settings/usage). Local MCP tool calls need individual approval. See [release history](https://nurza.ai.id/pembaruan) for supported versions.

## Find the project

Choose **Pengaturan → NURZA Community** to open the [public repository](https://github.com/yourboomax/nurza-community) in a new tab. The link includes no chat content. Keep personal information out of public issues and pull requests.

## Start a conversation

Open **Obrolan baru** and describe the result you need. Add a date, audience, or length if it changes the answer. Ask a follow-up in the same chat to keep the context. Start a new chat for an unrelated question.

| In the app | When to use it |
| --- | --- |
| **Otomatis** | Everyday questions and drafts |
| **Coding** | Explain code or suggest a test |
| **Reasoning** | Work through a multi-step problem |
| **Riset** | Look for sources and compare claims |
| **Buat gambar** | Request an image when the feature is available |

## Check a source

1. Ask a question with a clear scope. For example, ask how the Rust book describes borrowing.
2. Open the reference under the answer. Match the statement to a specific section, date and version.
3. Check a second case where the answer should change. Use the [borrowing example](../examples/en/rust-borrowing.json) to try this.
4. If the source is missing or inconsistent, report the claim and the relevant public passage. Never assume that an accessible page proves the claim.

## Use an attachment

Choose **Lampiran dan alat** (the paperclip) and select a photo, document, code sample or individual entries from a ZIP. Review the selection before sending it. Scanned PDF pages may take longer to read. Check names and numbers against the original document.

In builds with **Berkas akun**, sign in and select **Lampiran dan alat → Berkas akun → Pilih berkas → Simpan ke akun**. Storage is opt-in. Each account shares 200 MB across devices. Remove a stored file with the trash icon to free space. Deleting a chat and deleting a file are separate actions.

## Manage your profile and settings

Open the user menu in chat and select **Profile** to change your display name, username, picture or initials color. Changing your profile username leaves your sign-in details intact. A guest display name stays in the current browser.

Choose **Settings → General** to switch between Indonesian and English. To find an option, press `/` and type a phrase like “edit profile” or “warna aksen”. On mobile, open the menu in the upper left. **Back to chat** returns you to your draft.

In **Personalization**, add a nickname, occupation, response style or custom instructions. Turn on **Use personalization** to use these details in ordinary text chats. Temporary chats, research, images and attachments are excluded. Open **Data controls** to archive chats or save a JSON copy of your data. Keep exported files on a trusted device.

**Usage** shows your saved chats and storage. Where available, the account summary compares today with the last 30 calendar days, including today, in Jakarta time. Reported tokens, estimates and requests with no token count appear separately. Expand a row to inspect a specific app and reasoning level. **Security and login** lets you review sessions. Changing an account password signs out other sessions and disconnects editor access.

Family settings apply in this browser. A trusted contact stays in the current tab and you decide whether to send an email.

## Control what is remembered

Open **Settings → Personalization → Memory and offline access** to review notes. Choose **Tanya dulu** to review a suggested note first, **Simpan otomatis** to save recognized preferences, or **Nonaktif** to stop using memory. Use **Chat sementara** for a conversation without account history or memory.

## Use VS Code

The editor preview requires a registered account. Select **NURZA: Masuk** in the Command Palette and approve the code on your own device in **Pengaturan → VS Code dan CLI**. If that menu is unavailable on the live site, pairing is not enabled there yet. Never share a code or approve someone else's device.

To give the agent a whole task, open the [NURZA side panel](../extensions/vscode/README.md#let-the-agent-work-on-a-project).

Select **NURZA: Ubah kode pilihan** to [review an edit](../extensions/vscode/README.md#edit-a-selection). Check the comparison before selecting **Terapkan**. Use Undo in the source file to revert.

With the extension installed, select code and run `nurza edit` from a local terminal to [start the same edit in VS Code](../cli/README.md#start-an-edit-in-vs-code). The extension asks for your approval before accessing the selected text.

## Use the CLI

[Install the terminal client](../cli/README.md), then run `nurza` in a project folder. Compare the code in your browser and choose **Izinkan**. Use `nurza ask --preview` to check text locally before sending it.

Run `nurza agent` in a project folder to [work through a task](../cli/README.md#let-the-agent-work-on-a-project). It asks before each change unless you choose another mode. `nurza undo` restores the latest session.

## Report an answer

Use the flag below a reply for a private in-app report. Review any optional excerpt before sending it. Public GitHub issues should contain a short fictional example and a reference, without original chats or identifying details.

[Examples](../examples/README.md) · [Privacy](https://nurza.ai.id/privasi.html) · [Private security reporting](../SECURITY.md)
