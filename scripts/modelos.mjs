/** Executar na raiz com node scripts/modelos.mjs. --check não grava GLBs. */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { runnerImport } from "vite";
import * as T from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";

const game = async (id) => (await runnerImport("./src/game/" + id + ".ts", {
  resolve: { alias: { "@": resolve("src") } },
})).module;
const { ROSTER } = await game("roster");
const { Hero } = await game("hero");
const { CLASSES, classById } = await game("classes");
const { RACES, raceById } = await game("races");
const { fitLook } = await game("looks");
const { TravelersView } = await game("travelers-view");
const { PEOPLE } = await game("crossroads");
const checking = process.argv.includes("--check");
const folder = "Personagens";
const number = (i) => String(i + 1).padStart(2, "0");

assert.deepEqual(ROSTER.map(r => r.cls), CLASSES.map(c => c.id));
assert.deepEqual(new Set(ROSTER.map(r => r.race)), new Set(RACES.map(r => r.id)));
assert.equal(PEOPLE.length, 11);

function verify(root) {
  root.updateMatrixWorld(true);
  let triangles = 0;
  root.traverse(o => {
    assert(o.matrixWorld.elements.every(Number.isFinite), "Transformação inválida em " + o.name);
    if (!o.isMesh) return;
    const g = o.geometry, a = g.attributes;
    assert(g.index?.count > 0);
    triangles += g.index.count / 3;
    for (const attr of Object.values(a)) {
      assert.equal(attr.count, a.position.count);
      assert(attr.array.every(Number.isFinite));
    }
    for (const index of g.index.array) assert(index < a.position.count);
    if (o.isSkinnedMesh) {
      const sw = a.skinWeight.array, si = a.skinIndex.array;
      for (let i = 0; i < sw.length; i += 4) {
        assert(Math.abs(sw[i] + sw[i+1] + sw[i+2] + sw[i+3] - 1) < 1e-5);
        for (let j = 0; j < 4; j++) assert(si[i+j] < o.skeleton.bones.length);
      }
    }
  });
  assert(triangles > 0);
  return triangles;
}

// O conversor do Three usa FileReader para unir os blocos binários também no Node.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then(data => { this.result = data; this.onloadend?.(); });
  }
};

// A malha de jogo usa um shader único com a superfície em cada vértice.
// No GLB, separar índices por acabamento conserva cores, juntas e pesos sem esse shader.
function portable(root) {
  const batches = new Map();
  root.traverse(o => {
    if (!o.isMesh) return;
    if (batches.has(o.geometry)) {
      o.material = batches.get(o.geometry);
      return;
    }
    const g = o.geometry, idx = g.index.array, surface = g.getAttribute("surf");
    if (!surface) return;
    // Brilho de pele e veios pode usar cores HDR no jogo. COLOR_0 aceita apenas [0,1].
    const colors = g.getAttribute("color").array;
    for (let i = 0; i < colors.length; i++) colors[i] = Math.max(0, Math.min(1, colors[i]));
    const parts = new Map();
    for (let i = 0; i < idx.length; i += 3) {
      const q = idx[i];
      const key = [surface.getX(q), surface.getY(q), surface.getZ(q), surface.getW(q)].join(",");
      if (!parts.has(key)) parts.set(key, []);
      parts.get(key).push(q, idx[i + 1], idx[i + 2]);
    }
    const materials = [];
    let first = 0;
    g.clearGroups();
    for (const [key, indices] of parts) {
      const [roughness, metalness, glow, pat] = key.split(",").map(Number);
      const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness, metalness });
      mat.name = (["Base", "Escamas", "Pelos", "Casca", "Tecido", "Couro", "Metal", "Pedra", "Detalhe", "Malha"][pat] ?? "Material") + "_" + materials.length;
      if (glow > 0) {
        mat.emissive.fromBufferAttribute(g.getAttribute("color"), indices[0]);
        mat.emissiveIntensity = glow;
      }
      g.addGroup(first, indices.length, materials.length);
      idx.set(indices, first);
      materials.push(mat);
      first += indices.length;
    }
    g.deleteAttribute("surf");
    // Um polo ou uma junção com área zero não tem normal definida.
    const normal = g.getAttribute("normal");
    for (let i = 0; i < normal.count; i++) {
      if (normal.getX(i) === 0 && normal.getY(i) === 0 && normal.getZ(i) === 0) normal.setXYZ(i, 0, 1, 0);
    }
    o.material = materials;
    batches.set(g, materials);
  });
}

// Amostrar o rig real. Retornar à pose inicial e fechar os ciclos de respiração e passada.
function sample(root, name, seconds, pose) {
  const rows = [];
  root.traverse(o => {
    if (!o.name) o.name = "Parte_" + rows.length;
    for (const channel of ["position", "quaternion", "scale"]) {
      rows.push({ o, channel, initial: o[channel].clone(), values: [] });
    }
  });
  const times = [], n = Math.ceil(seconds * 24);
  for (let i = -16; i <= n; i++) {
    const u = i / n;
    pose(u, seconds / n);
    if (i < 0) continue;
    times.push(u * seconds);
    for (const r of rows) {
      const v = r.o[r.channel].toArray();
      r.values.push(...(i === n ? r.values.slice(0, v.length) : v));
    }
  }
  const tracks = [];
  for (const { o, channel, initial, values } of rows) {
    o[channel].copy(initial);
    const dim = channel === "quaternion" ? 4 : 3;
    if (values.every((x, i) => Math.abs(x - initial.toArray()[i % dim]) < 0.00001)) continue;
    const Track = dim === 4 ? T.QuaternionKeyframeTrack : T.VectorKeyframeTrack;
    tracks.push(new Track(o.name + "." + channel, times, values));
  }
  return new T.AnimationClip(name, seconds, tracks).optimize();
}

async function save(root, clips, title, i) {
  portable(root);
  const scene = new T.Scene();
  scene.add(root);
  const body = root.getObjectByName("Corpo");
  if (body?.isSkinnedMesh) {
    // No glTF o esqueleto define o espaço da pele. A raiz dos ossos mantém a escala da raça.
    const frame = body.parent;
    for (const child of [...body.children]) frame.add(child);
    scene.add(body);
  }
  scene.updateMatrixWorld(true);
  const data = await new GLTFExporter().parseAsync(scene, { binary: true, animations: clips, trs: true });
  const file = number(i) + "_" + title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\W+/g, "_") + ".glb";
  await writeFile(resolve(folder, file), new Uint8Array(data));
}

if (!checking) await mkdir(folder, { recursive: true });
let tested = 0;
for (const [i, preset] of ROSTER.entries()) {
  const cls = classById(preset.cls);
  const title = cls.name + "_" + raceById(preset.race).name;
  for (const race of checking && process.argv.includes("--all") ? RACES.map(r => r.id) : [preset.race]) {
    const h = new Hero({ ...preset, race, look: fitLook(preset.look, race) });
    const root = h.group;
    root.name = "Heroi_" + preset.cls;
    h.mesh.name = "Corpo";
    const count = verify(root);
    const motion = (u, dt, speed = 0, extra = {}) => {
      h.pose({ t: u * 3, phase: u * 2 * Math.PI, speed, dt, grounded: true, vy: 0, roll: "none", rollU: 0, ...extra });
    };
    if (checking) {
      for (const action of [{}, { clip: { id: cls.basic.clips[0], u: 0.42 } },
        { roll: "roll", rollU: 0.53 }, { swim: { mode: "nado", phase: 1.2, tilt: 0.1, u: 0.3 } }]) {
        motion(0.28, 0.03, 4.1, action);
        root.updateMatrixWorld(true);
        root.traverse(o => assert(o.matrixWorld.elements.every(Number.isFinite)));
      }
    } else {
      // A corda do domador é simulada por vértice. Conservar sua curva e vinculá-la à mão no GLB.
      const cord = root.children.find(o => o.isMesh && !o.isSkinnedMesh);
      const loose = cord?.geometry.clone();
      const clips = [
        sample(root, "Repouso", 3, (u, dt) => motion(u, dt)),
        sample(root, "Corrida", 0.68, (u, dt) => motion(u, dt, 5.6)),
      ];
      if (cord) {
        cord.geometry = loose;
        root.updateMatrixWorld(true);
        h.tipR.attach(cord);
      }
      await save(root, clips, title, i);
    }
    if (race === preset.race) console.log(number(i), title, count);
    tested++;
    h.dispose();
  }
}
const scene = new T.Scene();
const people = new TravelersView(scene);
for (const [i, person] of PEOPLE.entries()) {
  const actor = { ...person, x: 0, y: 0, z: 0, yaw: 0 };
  const pose = u => people.update([actor], 0, 6, u * 2.62);
  pose(0);
  const root = scene.getObjectByName("traveler:" + actor.id);
  assert(root && root.children.length === 2);
  console.log(number(i + ROSTER.length), actor.name, verify(root));
  if (!checking) {
    root.name = "Morador_" + actor.id;
    root.children[0].name = "Corpo";
    root.children[1].name = "Cabeca";
    await save(root, [sample(root, "Repouso", 2.62, pose)], actor.name, i + ROSTER.length);
  }
}
people.dispose();
console.log(tested, "heróis e", PEOPLE.length, "moradores", checking ? "verificados." : "exportados.");
