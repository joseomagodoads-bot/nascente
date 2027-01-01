// Build the desktop React entry with fonts and terrain worker embedded.
import { build } from "vite";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const path = (name) => fileURLToPath(new URL(`../${name}`, import.meta.url));
const { version } = JSON.parse(await readFile(path("desktop/package.json"), "utf8"));
// O pacote do repositório sempre usa a edição pública da campanha.
const owner = process.argv.includes("--owner");
const solo = owner || process.argv.includes("--solo");
if (owner && process.argv.includes("--parts"))
  throw Error("A edição de desenvolvedor é sempre um HTML separado.");
const { esculturas } = solo ? await import("../src/game/esculturas.ts") : { esculturas: {} };
const modelData = async key => "data:application/gzip;base64," +
  (await readFile(path("public/modelos/" + esculturas[key]))).toString("base64");
const embedded = new Set();
if (owner) await mkdir(path("privado"), { recursive: true });
const dest = name => path(owner ? "privado/" + name : name);
const result = await build({
  mode: owner ? "owner" : "production",
  configFile: path("desktop/vite.config.mjs"),
  base: "./",
  define: solo ? { __NASCENTE_SOLO__: "true", __SOLO_VERSION__: JSON.stringify(version + (owner ? "-developer" : "-solo.1")) } : {},
  plugins: solo ? [{
    name: "nascente-solo-modelos",
    enforce: "pre",
    async load(id) {
      const key = id.match(/\/bosses\/([^/]+)\.glb\.gz\?url/)?.[1];
      if (!key || !esculturas[key]) return null;
      embedded.add(key);
      return "export default " + JSON.stringify(await modelData(key));
    }
  }] : [],
  build: { write: false, assetsInlineLimit: 3350000 },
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
// Keep the model archives outside the Zstandard cast archive. Recompressing
// strings of gzipped GLBs would inflate startup memory on phones. The normal
// distribution is a single HTML. --parts uses adjacent classic scripts so
// the repository download still works from file:// without a server or CORS.
const split = process.argv.includes("--parts");
const bosses = [];
js = js.replace(
  /(["'`])(data:application\/(?:gzip|octet-stream);base64,H4sI[A-Za-z0-9+/]+=*)\1/g,
  (_, quote, url) => "globalThis.nascenteBosses[" + (bosses.push(url) - 1) + "]",
);
if (bosses.length !== 18) throw Error("Expected all 18 boss models in the build");
let prelude = "";
if (solo) {
  if (embedded.size !== 17) throw Error("Faltam esculturas no jogo Solo.");
  const skins = { "18_Canglong": await modelData("18_Canglong"), "19_Orvath": await modelData("19_Orvath") };
  prelude = "<script>globalThis.nascenteGiants=" + JSON.stringify(skins) + "</script>";
}
if (split) await mkdir(dest("offline"), { recursive: true });
// O navegador bloqueia GLB via fetch em file://. Empacotar as mesmas
// peças que a campanha web usa, sem converter ou trocar a geometria.
if (solo) {
  const names=(await readdir(path("public/caca"))).filter(name=>name.endsWith(".glb")).sort();
  const icons={};
  for(let start=0;start<names.length;start+=21) {
    const items={};
    for(const name of names.slice(start,start+21)) {
      const key=name.slice(0,-4);
      items[key]="data:model/gltf-binary;base64,"+(await readFile(path("public/caca/"+name))).toString("base64");
      if(!split) icons[key]="data:image/png;base64,"+(await readFile(path("public/caca/icones/"+key+".png"))).toString("base64");
    }
    const code="globalThis.nascenteLoot ??= {};Object.assign(globalThis.nascenteLoot,"+JSON.stringify(items)+");\n";
    if(split) {
      const file="offline/caca-"+(1+start/21)+".js";
      await writeFile(dest(file),code);
      prelude+='<script src="'+file+'"></script>';
    } else prelude+="<script>"+code+"</script>";
  }
  if(!split) prelude+="<script>globalThis.nascenteIcons="+JSON.stringify(icons)+"</script>";
}
for (let start = 0; start < bosses.length; start += 6) {
  const payload = JSON.stringify(bosses.slice(start, start + 6));
  const source =
    "globalThis.nascenteBosses ??= [];\nglobalThis.nascenteBosses.splice(" +
    start +
    ", 0, ..." +
    payload +
    ");\n";
  if (split) {
    const file = "offline/chefes-" + (start / 6 + 1) + ".js";
    await writeFile(dest(file), source);
    prelude += '<script src="' + file + '"></script>';
  } else {
    prelude += "<script>" + source + "</script>";
  }
}
let check = split
  ? `
if (globalThis.nascenteBosses?.length !== ${bosses.length}) {
  document.body.innerHTML = '<main style="padding:8vw;color:#efe2c0;background:#07131f;min-height:100vh;font:18px/1.5 system-ui"><h1>Nascente</h1><p>Faltam os arquivos dos chefes. Extraia o ZIP completo e mantenha a pasta offline ao lado de Nascente.html.</p><a style="color:#f6c475" href="https://github.com/joseomagodoads-bot/nascente/archive/refs/heads/main.zip">Baixar o jogo completo</a></main>';
  throw Error("Missing offline boss data");
}`
  : "";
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
  const cast = [];
  js = packCast(js, split ? cast : undefined);
  for (const [index, data] of cast.entries()) {
    const file = "offline/elenco-" + (index + 1) + ".js";
    await writeFile(dest(file), `globalThis.nascenteCast ??= [];\nglobalThis.nascenteCast[${index}] = "${data}";\n`);
    prelude += '<script src="' + file + '"></script>';
  }
  if (split) {
    const lengths = JSON.stringify(cast.map((data) => data.length));
    check += `
if (!${lengths}.every((size, i) => globalThis.nascenteCast?.[i]?.length === size)) {
  document.body.innerHTML = '<main style="padding:8vw;color:#efe2c0;background:#07131f;min-height:100vh;font:18px/1.5 system-ui"><h1>Nascente</h1><p>Faltam os arquivos do elenco. Mantenha a pasta offline completa junto de Nascente.html.</p></main>';
  throw Error("Missing offline character data");
}`;
  }
}
const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta name="game-revision" content="${version}">
<meta name="theme-color" content="#07131f">
<title>Nascente · Caminhos de Valdória</title><style>${css}</style></head>
<body><div id="root"></div>${prelude}<script type="module">${check}
${js}</script></body></html>`;
await writeFile(dest(owner ? "Nascente-Gata-do-Brasil.html" : "Nascente.html"), html);
console.log("Offline HTML:", Buffer.byteLength(html), "bytes");
