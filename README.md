<p align="center">
  <a href="https://nurza.ai.id/chat"><img src="docs/assets/nurza.webp" width="100%" alt="NURZA — an AI assistant for research, learning, and code. Universitas Nurdin Hamzah · UNH IT Center initiative"></a>
</p>

<p align="center">
  <strong>NURZA Beta · Still in development</strong><br>
  Features may change and some tools are still being tested. Check the <a href="https://nurza.ai.id/pembaruan">updates</a> to see what you can use today.
</p>

<p align="center">
  <strong>English</strong> · <a href="README.id.md" lang="id">Bahasa Indonesia</a>
</p>
<p align="center">
  <strong><a href="https://nurza.ai.id/chat">Open NURZA</a></strong> &nbsp;·&nbsp;
  <a href="#run-locally">Run locally</a> &nbsp;·&nbsp;
  <a href="docs/README.md">Guide</a> &nbsp;·&nbsp;
  <a href="CONTRIBUTING.md">Contribute</a> &nbsp;·&nbsp;
  <a href="https://github.com/yourboomax/nurza-community/discussions">Discussions</a>
</p>

**NURZA** helps you work through a question, check the sources behind an answer, and understand code. It is a UNH IT Center initiative at [Universitas Nurdin Hamzah](https://unh.ac.id/) in Jambi, Indonesia.

[![NURZA explaining a Rust function on desktop, alongside the mobile home screen](docs/assets/workspace.webp)](https://nurza.ai.id/chat)

*The web app on desktop and mobile. The Rust conversation is a prepared example.*

**Build here.** This is the home of the [React and TypeScript web app](src/App.tsx), [Rust desktop client](desktop/src-tauri/src/main.rs), [Rust CLI](cli/src/main.rs), and [TypeScript VS Code extension](extensions/vscode/src/extension.ts). Fork this repository and send your [pull request](CONTRIBUTING.md) directly to `main`.

[Install NURZA](https://nurza.ai.id/pasang) · [Device instructions](docs/install.md) · [Terminal and VS Code guide](https://nurza.ai.id/docs/terminal) · [Updates](https://nurza.ai.id/pembaruan) · [Account usage](https://nurza.ai.id/settings/usage) · [MCP and permissions](cli/README.md#optional-local-mcp-tools)

## Choose a client

| Client | What you can do | Where to start |
| --- | --- | --- |
| [Web](src/) | Ask follow-ups, compare references, read documents and manage preferences. | [Use the web app](https://nurza.ai.id/chat) · [Develop locally](docs/development.md) |
| [Desktop Beta](desktop/) | Pick a project, review multi-file edits, run tests and undo tracked changes in a native window. | [Try a source build](desktop/README.md) · [Workspace guide](https://nurza.ai.id/docs/desktop) |
| [Terminal](cli/) | Let an agent edit files and run tests in your project, or ask a question from your shell. | [Install the CLI](cli/README.md#install) |
| [VS Code](extensions/vscode/) | Give the agent a task in a side panel, review its changes and undo them. Or edit one selection. | [Build the extension](extensions/vscode/README.md) |

The web app is available today. The CLI and VS Code extension are [preview releases](https://github.com/yourboomax/nurza-community/releases). Desktop Beta is available as source code for testing on Apple Silicon. There is no public native installer yet. **AI requests from the desktop workspace, VS Code and the CLI require a registered account.**

### From your terminal

**macOS and Linux**

```sh
curl -fsSL https://nurza.ai.id/install.sh | sh
```

**Windows PowerShell**

```powershell
irm https://nurza.ai.id/install.ps1 | iex
```

Open a project folder and run `nurza`. The browser opens for [sign-in](cli/README.md#connect-an-account) the first time. The agent shows each change, asks before applying it and can be undone with `nurza undo`.

To edit in VS Code, select a block in a trusted project and run `nurza edit` in your terminal. Describe the change in the editor, check the diff, then choose **Terapkan**.

[Agent modes and access](cli/README.md#let-the-agent-work-on-a-project) · [Sign in and ask a question](cli/README.md#connect-an-account) · [Edit a selection in VS Code](extensions/vscode/README.md#edit-a-selection)

## Explore the features

### Trace an answer to its source

Ask a specific question, then open the relevant passage. Change one assumption and check whether the next answer accounts for it.

> How does the Rust book explain borrowing? Show the relevant section and give me a new example.
>
> What changes if the function needs to modify the value?

[Check a source](docs/README.md#check-a-source) · [Review the Rust example](examples/en/rust-borrowing.json) · [Explore examples in two languages](examples/README.md)

### Work with files and code

<table>
  <tr>
    <th align="left" width="50%">Account files · preview</th>
    <th align="left" width="50%">VS Code · preview</th>
  </tr>
  <tr>
    <td valign="top">Choose which files to keep, reuse them in a draft and delete them to free space. The limit is <strong>200 MB per account</strong>.</td>
    <td valign="top">Read the question and selected code before sending it to a temporary conversation. You decide whether to use the suggestion.</td>
  </tr>
  <tr>
    <td valign="top"><a href="docs/assets/berkas-akun.png"><img src="docs/assets/berkas-akun.png" width="100%" alt="Sample file library with a storage meter, three documents, and download and delete actions"></a></td>
    <td valign="top"><a href="docs/assets/vscode.png"><img src="docs/assets/vscode.png" width="100%" alt="NURZA in VS Code awaiting approval to share a sample Rust function"></a></td>
  </tr>
  <tr>
    <td><a href="docs/README.md#use-an-attachment">Working with files</a></td>
    <td><a href="extensions/vscode/README.md#review-a-sample">Review a selection</a></td>
  </tr>
</table>

*Both previews use sample data. Select an image to see the full-size view.*

## Run locally

With Git and Node.js 24 installed, start the web sandbox.

```sh
git clone https://github.com/yourboomax/nurza-community.git
cd nurza-community
npm ci
npm run demo
```

Open [localhost on port 4185](http://127.0.0.1:4185/chat). Try a question, send `/slow` to test cancellation, or create a local test account with `demo@example.com`. The sandbox serves prepared answers and keeps sample account data in memory. You need no API keys or live account for local web development.

[Development guide](docs/development.md) · [Client architecture](ARCHITECTURE.md) · [Troubleshooting](docs/development.md#troubleshooting)

## Make your first contribution

- **Build a feature.** Pick a [client](#choose-a-client), [propose the change](https://github.com/yourboomax/nurza-community/issues/new?template=feature.yml), and show the before and after in a pull request.
- **Improve answer quality.** [Add an example](CONTRIBUTING.md#add-an-example) or [report a claim](https://github.com/yourboomax/nurza-community/issues/new?template=answer.yml) with a primary source, section and date.
- **Fix a bug.** [Describe the steps](https://github.com/yourboomax/nurza-community/issues/new?template=experience.yml) and add a test for the case you found.
- **Write or translate a guide.** Start with the [English](docs/README.md) or [Indonesian](docs/panduan.md) user guide.

A maintainer reviews pull requests. Merging changes the client source and materials here. Live releases require a separate decision. Submitting an example does not automatically train NURZA.

## License and privacy

The [NURZA Community Contribution License](LICENSE) permits learning, local modifications, testing and contribution forks. It restricts independent redistribution and hosting. Read it before contributing.

**Everything posted here is public.** Use fictional data and keep private conversations, credentials and campus records out of public reports. [Report a security concern privately](SECURITY.md).

---

[Contributing](CONTRIBUTING.md) · [Community standards](CODE_OF_CONDUCT.md) · [Changelog](CHANGELOG.md) · [Privacy](https://nurza.ai.id/privasi.html) · [NURZA](https://nurza.ai.id/)
