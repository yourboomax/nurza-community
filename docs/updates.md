# Publishing updates

[Public changelog](https://nurza.ai.id/pembaruan) · [Panduan](panduan.md)

For every user-facing web change, add the Indonesian and English title and description to `published` in `src/guide/updates.ts` in the same PR. Use an ISO UTC timestamp, without milliseconds. Web notes ship with the web bundle. Do not include internal changes, personal data or unreleased promises.

Before tagging a CLI release, include a block like this in `docs/releases/vX.Y.Z.md`. Use the actual version. Include VS Code separately only when the extension changes. The release workflow validates the block before publication. The web service checks stable releases on demand, at most once every 15 minutes. Earlier releases have locally reviewed summaries. A draft, prerelease or invalid block is not a public update.

```text
<!-- nurza-updates
[{"product":"cli","version":"1.2.3","id":{"title":"Judul singkat","detail":"Apa yang berubah dan cara menggunakannya."},"en":{"title":"Short title","detail":"What changed and how to use it."}}]
-->
```

Run `node scripts/release-notes.mjs vX.Y.Z` with Node 24. Titles are limited to 100 characters, descriptions to 500. Use plain text without markup. The page links directly to the corresponding public release.

For an offline CLI summary, copy the validated note from the stable release and use its GitHub tag and UTC publication time. The page groups dates in Jakarta time and shows each product version once. The API base URL and copy buttons come from [the local CLI constants](../src/guide/cli.ts). Check these against the [CLI client](../cli/src/api.rs) and the [installers](../public/) whenever setup changes. Release notes only supply display text.
