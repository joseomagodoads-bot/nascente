// Build the desktop React entry with fonts and terrain worker embedded.
import { build } from "vite";
import { writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const path = (name) => fileURLToPath(new URL(`../${name}`, import.meta.url));
const result = await build({
  configFile: path("desktop/vite.config.mjs"),
  base: "./",
  build: { write: false, assetsInlineLimit: 2500000 },
});
const files = (Array.isArray(result) ? result : [result]).flatMap((r) => r.output);
const scripts = files.filter((f) => f.type === "chunk");
const styles = files.filter((f) => f.fileName.endsWith(".css"));
if (
  scripts.length !== 1 ||
  !styles.length ||
  files.some((f) => f.type === "asset" && !/\.(css|html)$/.test(f.fileName))
) {
  throw new Error("Unexpected external assets. Review the build before publishing.");
}
const css = styles.map((s) => s.source).join("\n");
let js = scripts[0].code.replace(/<\/script/gi, "<\\/script");
// Optional size-optimized download. Keep every mesh, texture dimension and UV.
// The normal build embeds the source bytes without re-encoding.
if (process.argv.includes("--compact")) {
  const sharp = createRequire(import.meta.url)("sharp");
  const models = /data:application\/octet-stream;base64,(TkhE[A-Za-z0-9+/]+=*)/g;
  const parts = [];
  let cursor = 0;
  for (const match of js.matchAll(models)) {
    const input = Buffer.from(match[1], "base64");
    if (!["NHD1", "NHD2"].includes(input.toString("ascii", 0, 4))) continue;
    const offset = 16 + input.readUInt32LE(12);
    const jpeg = await sharp(input.subarray(offset))
      .jpeg({ quality: 72, chromaSubsampling: "4:2:0", mozjpeg: true })
      .toBuffer();
    parts.push(js.slice(cursor, match.index + match[0].length - match[1].length));
    parts.push(Buffer.concat([input.subarray(0, offset), jpeg]).toString("base64"));
    cursor = match.index + match[0].length;
  }
  if (!cursor) throw new Error("No embedded HD models found");
  js = parts.join("") + js.slice(cursor);
  const { packCast } = await import("./pack-cast.mjs");
  js = packCast(js);
}
const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<title>Nascente · Caminhos de Valdória</title><style>${css}</style></head>
<body><div id="root"></div><script type="module">${js}</script></body></html>`;
await writeFile(path("Nascente.html"), html);
console.log("Offline HTML:", Buffer.byteLength(html), "bytes");
