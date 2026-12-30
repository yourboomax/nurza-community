/** Preferences displayed to the user. */
export type MemoryMode = "ask" | "auto" | "off";
export type MemoryNote = { id: string; text: string };
export type MemoryNotice = { text: string } & (
  | { kind: "ask"; previous?: MemoryNote }
  | { kind: "saved"; id: string }
  | { kind: "full" }
);
