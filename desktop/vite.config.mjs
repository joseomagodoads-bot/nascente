import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const at = (p) => fileURLToPath(new URL(p, import.meta.url));

/** Só o jogo, sem o servidor: páginas prontas que o aplicativo abre do disco. */
export default defineConfig(({ mode }) => ({
  define: { __NASCENTE_OWNER__: JSON.stringify(mode === "owner") },
  root: at("./web"),
  publicDir: false,
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": at("../src") } },
  build: { outDir: at("./game"), emptyOutDir: true, chunkSizeWarningLimit: 4000 },
}));
