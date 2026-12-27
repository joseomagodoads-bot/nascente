// node scripts/test-chefes.mjs
// Carrega os arquivos empacotados pelo Vite e usa o GLTFLoader e o mixer do jogo.
// O teste roda sem GPU. O substituto de ImageBitmap lê o cabeçalho PNG e registra o descarte.
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gunzipSync } from "node:zlib";
import { build } from "vite";

const root = fileURLToPath(new URL("../", import.meta.url));
const { output } = await build({
  root,
  configFile: false,
  logLevel: "warn",
  resolve: { alias: { "@": join(root, "src") } },
  build: {
    write: false,
    assetsInlineLimit: 0,
    target: "es2022",
    minify: false,
    rollupOptions: {
      input: join(root, "src/game/boss-model.ts"),
      preserveEntrySignatures: "strict",
    },
  },
});
const assets = new Map(
  output.filter((item) => item.type === "asset").map((item) => ["/" + item.fileName, item.source]),
);
const entry = output.find((item) => item.type === "chunk" && item.isEntry);
const fetchLocal = globalThis.fetch;
const requests = [];
const openImages = new Set();
globalThis.window = globalThis.self = globalThis;
globalThis.ImageBitmap = class {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    openImages.add(this);
  }
  close() {
    openImages.delete(this);
  }
};
globalThis.createImageBitmap = async (blob) => {
  const png = Buffer.from(await blob.arrayBuffer());
  assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.equal(png.subarray(12, 16).toString(), "IHDR");
  assert.equal(png.subarray(-8, -4).toString(), "IEND");
  const width = png.readUInt32BE(16),
    height = png.readUInt32BE(20);
  assert(width && height);
  return new ImageBitmap(width, height);
};
globalThis.fetch = async (url, opts) => {
  if (url.startsWith("blob:")) return fetchLocal(url, opts);
  const bytes = assets.get(url);
  assert(bytes, "Arquivo ausente no pacote " + url);
  requests.push(url);
  // Também exercita a resposta de servidores que já descomprimiram o arquivo.
  return new Response(url.includes("06B_") ? gunzipSync(bytes) : bytes);
};

function layers(actor) {
  const meshes = [];
  actor.group.traverse((node) => {
    if (node.isSkinnedMesh) meshes.push(node);
  });
  return meshes;
}

function inspect(meshes) {
  const names = new Set();
  const parts = new Set();
  let mixed = 0;
  for (const mesh of meshes) {
    const { name, geometry, material, skeleton } = mesh;
    const [part, label] = name.split("__");
    assert(part && label && !names.has(name), "Camada inválida " + name);
    assert.equal(material.name, label);
    assert(openImages.has(material.map.image), "Textura ausente em " + name);
    names.add(name);
    parts.add(part);
    const { position, normal, uv, skinWeight, skinIndex } = geometry.attributes;
    assert(position.count && geometry.index.count && geometry.index.count % 3 === 0);
    for (const a of [normal, uv, skinWeight, skinIndex]) assert.equal(a.count, position.count);
    for (const a of [position, normal, uv]) assert(a.array.every(Number.isFinite), name);
    assert(geometry.index.array.every((j) => j < position.count));
    for (let i = 0; i < position.count; i++) {
      let sum = 0,
        first = -1,
        multi = false;
      for (let j = 0; j < 4; j++) {
        const weight = skinWeight.getComponent(i, j);
        const bone = skinIndex.getComponent(i, j);
        assert(weight >= 0 && weight <= 1 && skeleton.bones[bone], name);
        sum += weight;
        if (weight > 0) {
          if (first === -1) first = bone;
          else if (first !== bone) multi = true;
        }
      }
      assert(Math.abs(sum - 1) < 1e-5, name);
      if (multi) mixed++;
    }
  }
  assert(parts.has("Corpo") && parts.has("Face"));
  assert(mixed > 0, "Modelo sem articulações com pesos mistos");
  return { mixed, parts };
}

// Com o mesmo relógio nas duas instâncias, o golpe deve sair da espera e
// voltar a ela. Comparamos cada vértice das duas malhas em coordenadas do mundo.
function poseTest(rest, strike, meshes, other) {
  const p = rest.group.position.clone(),
    q = p.clone();
  const bones = meshes[0].skeleton.bones;
  let baseline,
    idleMoves = false,
    attackMoves = false;
  for (let step = 0; step <= 32; step++) {
    rest.animate(1 / 30, null);
    strike.animate(1 / 30, step / 32);
    for (const actor of [rest, strike]) actor.group.updateMatrixWorld(true);
    for (const layer of ["Fagulhas", "Rastros"]) {
      const fx = strike.group.getObjectByName(layer);
      const { attributes, drawRange } = fx.geometry;
      const count = drawRange.count;
      assert(count <= attributes.position.count);
      if (layer === "Fagulhas" || step === 15) assert(count > 0, layer + " sem emissão");
      for (const attr of Object.values(attributes))
        assert(attr.array.subarray(0, count * attr.itemSize).every(Number.isFinite));
    }
    if (!step) baseline = bones.map((b) => b.quaternion.clone());
    else if (bones.some((b, i) => b.quaternion.angleTo(baseline[i]) > 1e-4)) idleMoves = true;
    for (const [i, a] of meshes.entries()) {
      const b = other[i];
      const count = a.geometry.attributes.position.count;
      const context = a.name + " na pose " + step;
      for (let j = 0; j < count; j++) {
        a.getVertexPosition(j, p).applyMatrix4(a.matrixWorld);
        b.getVertexPosition(j, q).applyMatrix4(b.matrixWorld);
        const d = p.distanceToSquared(q);
        assert(Number.isFinite(d), context);
        if (step === 0 || step === 32) assert(d < 1e-9, context);
        else if (d > 1e-7) attackMoves = true;
      }
    }
  }
  assert(idleMoves && attackMoves, "Animação parada");
}

const temp = await mkdtemp(join(tmpdir(), "nascente-chefes-"));
try {
  const path = join(temp, "boss.mjs");
  await writeFile(path, entry.code);
  const { bossList, loadBoss, hasBossModel, clearBossModels, strikeTime } = await import(
    pathToFileURL(path)
  );
  assert.equal(bossList.length, 18);
  assert.equal(new Set(bossList.map((b) => b.file)).size, 18);
  assert.equal(strikeTime(0.3, 0, 0.3, 1), 0.47);
  let mixed = 0,
    meshCount = 0;
  for (const { kind, veil, file, height } of bossList) {
    assert(hasBossModel(kind));
    const before = requests.length;
    const [rest, strike] = await Promise.all([loadBoss(kind, veil), loadBoss(kind, veil)]);
    assert.equal(requests.length, before + 1, "Carga duplicada de " + file);
    assert(requests[before].includes("/" + file + "."), "Modelo incorreto para " + file);
    assert.equal(rest.height, height);
    assert([rest.width, rest.height, rest.depth].every((n) => Number.isFinite(n) && n > 0));
    const meshes = layers(rest),
      other = layers(strike);
    const stats = inspect(meshes);
    assert.equal(meshes.length, other.length);
    const disposed = new Set();
    for (const [i, a] of meshes.entries()) {
      const b = other[i];
      assert.equal(a.geometry, b.geometry);
      assert.equal(a.material.map, b.material.map);
      assert.notEqual(a.material, b.material);
      assert.notEqual(a.skeleton.bones[0], b.skeleton.bones[0]);
      for (const resource of [a.material, b.material, a.material.map, a.geometry])
        resource.addEventListener("dispose", () => disposed.add(resource));
    }
    poseTest(rest, strike, meshes, other);
    // A emissão sai da mandíbula animada e acompanha o chefe ao atravessar a arena.
    const start = rest.mouthWorld(rest.group.position.clone());
    if (["bossPantano", "bossVulcao", "secretoDragao", "fornalha"].includes(kind)) {
      assert(start && Number.isFinite(start.length()), "Mandíbula ausente em " + file);
      rest.group.position.x += 2;
      const moved = rest.mouthWorld(start.clone());
      assert(Math.abs(moved.x - start.x - 2) < 1e-5, "Emissão fora do corpo em " + file);
      rest.group.position.x -= 2;
    } else {
      assert.equal(start, undefined, "Mandíbula inesperada em " + file);
    }
    const dust = rest.group.getObjectByName("Fagulhas");
    rest.effectsVisible(0);
    rest.animate(1 / 30, 0.47);
    assert.equal(dust.geometry.drawRange.count, 0);
    assert(!dust.visible);
    rest.effectsVisible(1);
    rest.animate(1 / 30, null);
    assert(dust.visible);
    for (const resource of [dust.material, dust.geometry])
      resource.addEventListener("dispose", () => disposed.add(resource));
    const mount = rest.group.clone(false);
    mount.add(rest.group, strike.group);
    rest.dispose();
    rest.dispose();
    clearBossModels();
    assert.equal(rest.group.parent, null);
    assert(disposed.has(dust.material) && disposed.has(dust.geometry));
    for (const [i, a] of meshes.entries()) {
      assert(disposed.has(a.material) && !disposed.has(other[i].material));
      assert(!disposed.has(a.geometry) && openImages.has(a.material.map.image));
    }
    strike.dispose();
    clearBossModels();
    assert.equal(mount.children.length, 0);
    for (const b of other)
      assert(disposed.has(b.geometry) && disposed.has(b.material.map) && disposed.has(b.material));
    assert.equal(openImages.size, 0, "Texturas pendentes em " + file);
    mixed += stats.mixed;
    meshCount += meshes.length;
    console.log(
      file,
      meshes.length,
      "malhas,",
      stats.mixed,
      "vértices com pesos mistos,",
      [...stats.parts].join(", "),
    );
  }
  console.log(
    "OK",
    bossList.length,
    "modelos,",
    meshCount,
    "malhas,",
    mixed,
    "vértices com pesos mistos. 33 poses de espera e 33 de ataque por modelo. Cache e descarte verificados.",
  );
} finally {
  await rm(temp, { recursive: true, force: true });
}
