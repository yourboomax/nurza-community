// These are the official installer commands and the endpoint compiled into
// cli/src/api.rs. Never interpret installer commands from a release note.
export const cli = {
  unix: "curl -fsSL https://nurza.ai.id/install.sh | sh",
  windows: "irm https://nurza.ai.id/install.ps1 | iex",
  update: "nurza update",
  version: "nurza --version",
  baseURL: "https://nurza.ai.id/api/editor",
} as const;
