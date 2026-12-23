// Gera o jogo a partir da entrada React de desktop, com fontes e worker incorporados.
import { build } from "vite";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const path = (name) => fileURLToPath(new URL(`../${name}`, import.meta.url));
const result = await build({
  configFile: path("desktop/vite.config.mjs"),
  base: "./",
  build: { write: false, assetsInlineLimit: 1000000 },
});
const files = (Array.isArray(result) ? result : [result]).flatMap((r) => r.output);
const scripts = files.filter((f) => f.type === "chunk");
const styles = files.filter((f) => f.fileName.endsWith(".css"));
if (scripts.length !== 1 || !styles.length || files.some((f) => f.type === "asset" && !/\.(css|html)$/.test(f.fileName))) {
  throw new Error("O pacote contém dependências externas. Revise a saída antes de publicar.");
}
const css = styles.map((s) => s.source).join("\n");
const js = scripts[0].code.replace(/<\/script/gi, "<\\/script");
const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<title>Nascente · Caminhos de Valdória</title><style>${css}</style></head>
<body><div id="root"></div><script type="module">${js}</script></body></html>`;
await writeFile(path("Nascente_Valdoria.html"), html);
console.log("HTML offline:", Buffer.byteLength(html), "bytes");