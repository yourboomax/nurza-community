import { randomUUID } from "node:crypto";
import {
  accountBytes,
  storageProblem,
  filePageSize,
} from "../shared/storage.ts";

// Small, disposable file library. All data stays in the local process.
export function library() {
  const rows = new Map();
  let used = 0;
  return {
    list(page = 0) {
      const start = page * filePageSize;
      const files = Array.from(rows.values())
        .reverse()
        .slice(start, start + filePageSize)
        .map((row) => row.file);
      return {
        used,
        count: rows.size,
        files,
        page,
        limit: accountBytes,
        remaining: accountBytes - used,
      };
    },
    store(name, data) {
      const issue = storageProblem(name, data.length);
      if (issue) return { status: 422, message: issue };
      for (const row of rows.values())
        if (row.data.equals(data)) return { file: row.file, duplicate: true };
      if (data.length + used > accountBytes)
        return {
          status: 413,
          code: "storage_full",
          message: "Batas 200 MB terlampaui.",
        };
      const file = {
        id: randomUUID(),
        name,
        bytes: data.length,
        createdAt: new Date().toISOString(),
      };
      rows.set(file.id, { file, data });
      used += data.length;
      return { file, duplicate: false };
    },
    find: (id) => rows.get(id),
    remove(id) {
      if (!rows.has(id)) return false;
      used -= rows.get(id).data.length;
      return rows.delete(id);
    },
  };
}
