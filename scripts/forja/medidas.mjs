/** Exporta para a oficina do Blender o corpo de cada classe na pose de repouso.
 * Uso: node scripts/forja/medidas.mjs <pasta>. As peças são modeladas sobre estas medidas. */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { runnerImport } from "vite";

const out = process.argv[2];
if (!out) throw Error("Informe a pasta de saída.");
await mkdir(out, { recursive: true });
const game = async (id) => (await runnerImport("./src/game/" + id + ".ts", {
  resolve: { alias: { "@": resolve("src") } },
})).module;
const { ROSTER } = await game("roster");
const { decodeHD } = await game("hd-model");
const { partition } = await game("hd-parts");
const { BONES, buildSkeleton, dimsOf } = await game("hero-body");
const { classById } = await game("classes");
const { raceById } = await game("races");

const list = [];
for (const [i, soul] of ROSTER.entries()) {
  const id = i + 1;
  const file = await readFile(`src/game/hd/${String(id).padStart(2, "0")}.n3d`);
  const { body } = decodeHD(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
  const { position, skinIndex, skinWeight, hdSurface } = body.attributes;
  const chunks = [position.array, new Uint32Array(body.index.array), new Uint8Array(skinIndex.array),
    skinWeight.array, hdSurface.array, partition(body, id)];
  await writeFile(join(out, id + ".bin"), Buffer.concat(chunks.map(a => Buffer.from(a.buffer, a.byteOffset, a.byteLength))));
  const dims = dimsOf(soul);
  const c = classById(soul.cls);
  list.push({ id, cls: soul.cls, race: soul.race, look: soul.look, dims, rest: buildSkeleton(dims).rest,
    n: position.count, tris: body.index.count / 3, hue: c.hue, outfit: c.outfit, body: raceById(soul.race).body });
}
await writeFile(join(out, "elenco.json"), JSON.stringify({ bones: BONES, list }));
