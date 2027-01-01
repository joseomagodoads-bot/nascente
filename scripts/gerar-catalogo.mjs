// Gera um guia independente a partir das mesmas texturas, receitas e plantas do jogo.
import { build } from "vite";
import { chromium } from "playwright";
import { writeFile, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const local = p => fileURLToPath(new URL("../" + p, import.meta.url));
const result = await build({
  configFile: false, publicDir: false, resolve: { alias: { "@": local("src") } },
  define: { __NASCENTE_OWNER__: "false", __NASCENTE_SOLO__: "true" },
  build: { write: false, lib: { entry: local("scripts/catalogo/dados.ts"), formats: ["iife"], name: "DataGen" } }
});
const js = (Array.isArray(result) ? result[0] : result).output[0].code;
const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined});
try {
  const page = await browser.newPage();
  await page.addScriptTag({content:js});
  const data = await page.evaluate(() => globalThis.catalog);
  if (data.rows.length !== 25 || data.wood.length !== 7 || !data.rows.every(row=>row.plans.length===3)) throw Error("Catálogo incompleto");
  const font = async name => (await readFile(local("desktop/web/fonts/"+name+".woff2"))).toString("base64");
  const license = name => readFile(local("desktop/web/fonts/"+name+"-LICENSE.txt"),"utf8");
  const licenses = [await license("outfit"), await license("fraunces")];
  const source = await readFile(local("scripts/catalogo/oficina.html"), "utf8");
  const html = source.replace("__CATALOG__",()=>JSON.stringify(data).replaceAll("<","\\u003c"))
    .replace("__OUTFIT__",await font("outfit-latin-wght-normal"))
    .replace("__FRAUNCES__",await font("fraunces-latin-opsz-normal"))
    .replace("</html>",()=> "\n<!--\n" + licenses.join("\n") + "\n-->\n</html>");
  const output = resolve(process.argv[2] ?? "Catalogo.html");
  await writeFile(output,html);
  console.log("Catálogo gerado em",output);
} finally {
  await browser.close();
}
