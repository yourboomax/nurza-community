# Contribute to NURZA

**English** · [Bahasa Indonesia](docs/kontribusi.md) · [User guide](docs/README.md) · [Examples](examples/README.md)

You can improve the web client, the Rust desktop app, the [terminal CLI](cli/README.md), the VS Code extension, documentation, translations and answer examples. For a new feature, explain the user problem and your proposed behavior. Small, focused pull requests are easier to test.

Start with the [local sandbox](docs/development.md) and the [client code map](ARCHITECTURE.md). For a desktop or editor change, follow the [Rust](desktop/README.md) or [VS Code](extensions/vscode/README.md) test instructions.

## Where your change goes

All four clients use this repository. Target `yourboomax/nurza-community:main`, including for a feature that spans multiple clients. Include a minimal example in the sandbox for new data or behavior. No access to another repository is required to contribute. If a change also needs service support, document what the client should do while support is unavailable.

## Send a pull request

1. Fork this repository and create a branch from the latest `main`.
2. Reproduce the current behavior with fictional data. Write down what should change and what must keep working.
3. Make a focused change and add a test or a short, repeatable verification procedure. For a visual change, include a small-screen and wide-screen capture with sample data.
4. Update the relevant guide. English is the primary documentation language. Indonesian is welcome in translations, examples, issues and pull requests.
5. Open a pull request against `main`. Include references, test results and known limits. Describe failures and skipped checks. A maintainer may ask for another revision.

A merged pull request changes the files in this repository. Publishing an app update is a separate decision. An example does not automatically change a live answer or train a model.

## Add an example

Copy one JSON file from [examples](examples/README.md). Change the question, expected result and contrast case. For facts, include the public source, exact section and date checked. For a calculation, give the reproducible reasoning. Run `node scripts/examples.mjs` with Node.js 24. The checker does not visit submitted URLs or decide whether the claim is true.

## Before posting

- Use your own material or material you have permission to submit. Credit sources with links. Avoid copying whole articles.
- Do not include keys, real user conversations, private documents, campus records or identifiable screenshots. Use [private reporting](SECURITY.md) for security issues.
- Read the [contribution license](LICENSE) and [community standards](CODE_OF_CONDUCT.md). Keep changes within the scope of this project.

[Start a feature proposal](https://github.com/yourboomax/nurza-community/issues/new?template=feature.yml) · [Report an answer](https://github.com/yourboomax/nurza-community/issues/new?template=answer.yml)
