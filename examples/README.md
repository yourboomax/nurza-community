# Community examples

Each case has a question, an observable outcome and a contrast question. A useful contrast changes one assumption and shows where the answer must change. These are test cases for review, not measurements of live model quality.

| English | Bahasa Indonesia |
| --- | --- |
| [Rust ownership and borrowing](en/rust-borrowing.json) | [Mengenali React dan TSX](id/react-tsx.json) |
| [JavaScript array mapping](en/array-map.json) | [Hitungan pensil dengan informasi yang hilang](id/jumlah-pensil.json) |
| [Tied and missing values in a table](en/reading-a-table.json) | [Batas penyimpanan dalam byte](id/satuan-data.json) |

## Write an example

Use a lowercase filename with hyphens under `en/` or `id/`. Copy a file from the table above. Supply exactly one kind of evidence.

| Field | Content |
| --- | --- |
| `question` | A self-contained, fictional question |
| `expected` | The behavior a reviewer can observe |
| `contrast.question` and `contrast.expected` | A different assumption and the corresponding result |
| `reference` | For factual claims, an HTTPS `url` with no query string, the `section` and `checked` date in YYYY-MM-DD format |
| `reason` | For self-contained examples, the calculation or explanation instead of a reference |

Run `node scripts/examples.mjs` from the repository root. This checks structure locally. Open the source yourself and confirm it supports the claim. Never include original user messages, secret tokens or personal data.

[Submit a contribution](../CONTRIBUTING.md) · [Panduan kontribusi](../docs/kontribusi.md)
