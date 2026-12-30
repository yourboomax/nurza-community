import { execFile, spawn } from "node:child_process";
import { accessSync, constants, realpathSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join, relative, sep } from "node:path";
import { Notice } from "./selection";

// The Rust CLI owns every check: file access, sandbox, approval and undo.
// This module only starts it and passes one JSON object per line.
export const protocol = 1;
export type Mode = "plan" | "ask" | "edit" | "auto";
export type Choice = "yes" | "always" | "no";
export type Input =
  | { type: "task"; text: string }
  | { type: "answer"; id: number; choice: Choice }
  | { type: "mode"; mode: Mode }
  | { type: "stop" | "undo" | "new" | "login" };
export type Output = { type: string; [key: string]: unknown };

const longest = 24 * 1024 * 1024;
export const missing =
  "NURZA CLI belum terpasang. Pasang dulu, lalu coba lagi.";
export const outdated =
  "NURZA CLI perlu diperbarui untuk memakai agen di VS Code.";

const inside = (folder: string, path: string) => {
  const rest = relative(folder, path);
  return (
    rest === "" ||
    (rest !== ".." && !rest.startsWith(".." + sep) && !isAbsolute(rest))
  );
};
/** A project must never be able to supply the program that guards it. */
export function locate(
  configured: string,
  folders: string[],
  home = homedir(),
  windows = process.platform === "win32",
) {
  const name = windows ? "nurza.exe" : "nurza";
  if (configured && !isAbsolute(configured))
    throw new Notice("Pengaturan nurza.cliPath harus berupa jalur lengkap.");
  const options = configured
    ? [configured]
    : [
        join(home, ".local", "bin", name),
        ...(windows
          ? [join(home, "AppData", "Local", "Programs", "nurza", name)]
          : []),
        join(home, ".cargo", "bin", name),
        ...(windows ? [] : ["/opt/homebrew/bin/nurza", "/usr/local/bin/nurza"]),
      ];
  for (const option of options) {
    let real;
    try {
      real = realpathSync(option);
      if (!statSync(real).isFile()) continue;
      accessSync(real, constants.X_OK);
    } catch {
      continue;
    }
    const projects = folders.map((folder) => {
      try {
        return realpathSync(folder);
      } catch {
        return folder;
      }
    });
    if (
      projects.some((p) => inside(p, real)) ||
      folders.some((p) => inside(p, option))
    )
      throw new Notice(
        "NURZA CLI berada di dalam folder proyek. Pasang di luar proyek.",
      );
    return real;
  }
  throw new Notice(missing);
}

export function start(
  program: string,
  folder: string,
  receive: (event: Output) => void,
  ended: (problem?: string) => void,
) {
  const env = { ...process.env };
  // Editor internals would change how the project's own tools behave.
  for (const name of Object.keys(env))
    if (name.startsWith("VSCODE_") || name.startsWith("ELECTRON_"))
      delete env[name];
  const child = spawn(program, ["agent", "--bridge"], {
    cwd: folder,
    env,
    shell: false,
    windowsHide: true,
    stdio: ["pipe", "pipe", "pipe"],
  });
  let buffer = "",
    errors = "",
    over = false,
    closing = false;
  const finish = (problem?: string) => {
    if (over) return;
    over = true;
    ended(closing ? undefined : problem);
  };
  const end = () => {
    if (closing) return;
    closing = true;
    // Closing the pipe lets the CLI stop its commands. Force only if needed.
    child.stdin.end();
    const timer = setTimeout(() => child.kill("SIGKILL"), 5000);
    timer.unref();
    child.once("exit", () => clearTimeout(timer));
  };
  child.stdin.on("error", () => {});
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (text: string) => {
    errors = (errors + text).slice(-2000);
  });
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (text: string) => {
    if (closing) return;
    buffer += text;
    if (buffer.length > longest) {
      finish("Balasan NURZA CLI terlalu besar.");
      return end();
    }
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      let event: Output;
      try {
        event = JSON.parse(line);
        if (!event || typeof event.type !== "string") throw Error();
      } catch {
        finish("Balasan NURZA CLI tidak dikenal.");
        return end();
      }
      if (event.version !== undefined && event.version !== protocol) {
        finish(outdated);
        return end();
      }
      receive(event);
      if (closing) return;
    }
  });
  child.on("error", () => finish("NURZA CLI tidak dapat dijalankan."));
  child.on("close", (code) =>
    finish(
      /Opsi tidak dikenal|Perintah tidak dikenal/.test(errors)
        ? outdated
        : code === 0
          ? undefined
          : "NURZA CLI berhenti.",
    ),
  );
  return {
    send(message: Input) {
      if (!closing && !over) child.stdin.write(JSON.stringify(message) + "\n");
    },
    end,
  };
}
export const signOut = (program: string) =>
  new Promise<boolean>((resolve) => {
    execFile(program, ["logout"], { timeout: 20000 }, (error) =>
      resolve(!error),
    );
  });
