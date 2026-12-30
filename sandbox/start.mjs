import { preview } from "vite";

const server = await preview({
  preview: { host: "127.0.0.1", port: 4185, strictPort: true },
});
console.log("NURZA · local simulation only · http://127.0.0.1:4185/chat");
console.log("Use a fictional address ending in @example.com and sample files.");
async function stop() {
  await server.close();
  process.exit(0);
}
process.once("SIGTERM", stop);
process.once("SIGINT", stop);
