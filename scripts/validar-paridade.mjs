// Compara os pacotes destinados ao jogador. Os controles mudam em tempo de execução.
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { esculturas } from "../src/game/esculturas.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
const web = root + "dist-solo/";
const pc = root + "desktop/game/";
const { version } = JSON.parse(await readFile(root + "desktop/package.json", "utf8"));
const manifest = JSON.parse(await readFile(web + "versao.json", "utf8"));
assert.equal(manifest.version, version + "-solo.1");
assert.equal(manifest.edition, "solo");
assert.equal(manifest.models, Object.keys(esculturas).length);

async function compare(path = "") {
  const files = (await readdir(web + path)).sort();
  assert.deepEqual((await readdir(pc + path)).sort(), files, "Arquivos diferentes em " + path);
  let total = 0;
  for (const entry of await readdir(web + path, { withFileTypes: true })) {
    const file = path + entry.name;
    if (entry.isDirectory()) {
      total += await compare(file + "/");
      continue;
    }
    const [a, b] = await Promise.all([readFile(web + file), readFile(pc + file)]);
    if (file === "index.html") {
      // O Electron confere a versão do aplicativo contra a tag do HTML.
      const tag = v => 'name="game-revision" content="' + v + '"';
      assert.ok(a.toString().includes(tag(manifest.version)));
      assert.equal(a.toString().replace(tag(manifest.version),tag(version)), b.toString());
    } else assert.ok(a.equals(b), "Pacotes divergentes em " + file);
    total++;
  }
  return total;
}

const count = await compare();
const offline = await readFile(root + "Nascente.html", "utf8");
assert.ok(offline.includes('name="game-revision" content="' + version + '"'), "Atualize o HTML com npm run offline:repo");
const loot=[];
for (const [, part] of offline.matchAll(/<script src="(offline\/caca-\d+\.js)"/g)) {
  loot.push(await readFile(root+part,"utf8"));
}
for(const name of (await readdir(root+"public/caca")).filter(n=>n.endsWith(".glb"))){
  const asset=await readFile(root+"public/caca/"+name);
  assert.ok(asset.equals(await readFile(web+"caca/"+name)));
  const bytes=asset.toString("base64");
  assert.ok(loot.some(data=>data.includes(bytes)),"Peça offline ausente "+name);
}
const embedded = [offline];
for (const [, part] of offline.matchAll(/<script src="(offline\/chefes-\d+\.js)"/g)) {
  embedded.push(await readFile(root + part, "utf8"));
}
for (const name of Object.values(esculturas)) {
  const source = await readFile(root + "public/modelos/" + name);
  assert.ok(source.equals(await readFile(web + "modelos/" + name)), "Escultura desatualizada em " + name);
  const encoded = source.toString("base64");
  assert.ok(embedded.some(data => data.includes(encoded)), "Atualize a escultura offline de " + name);
}
console.log("Paridade PC e web", version, count, "arquivos,", manifest.models, "esculturas.");
