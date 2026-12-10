// SPDX-License-Identifier: AGPL-3.0-only
import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const root = path.dirname(fileURLToPath(import.meta.url));
export default defineConfig({
  base: "./",
  publicDir: false,
  plugins: [react()],
  resolve: { preserveSymlinks: true, alias: { "@": path.join(root, "src") } },
  build: {
    modulePreload: { polyfill: false },
    license: { fileName: "vite-licenses.json" },
    rolldownOptions: {
      input: path.join(root, "app.html"),
      output: { codeSplitting: { groups: [
        { name: "react-runtime", test: /node_modules[\\/](?:react|react-dom|scheduler)[\\/]/ },
      ] } },
    },
  },
});
