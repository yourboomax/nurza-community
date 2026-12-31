import { build } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

const local = (name) => fileURLToPath(new URL(name, import.meta.url));
await build({
  configFile: false,
  root: local("./workspace"),
  publicDir: local("./shell"),
  plugins: [react()],
  build: {
    emptyOutDir: true,
    outDir: local("./dist"),
    rollupOptions: { input: local("./workspace/workspace.html") },
    target: "safari15",
  },
});
