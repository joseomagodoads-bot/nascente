// Exercita as classes reais de seleção, jogo e moradores com a decodificação
// da imagem atrasada. Nenhum navegador ou contexto gráfico é criado aqui.
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";

const work = await mkdtemp(resolve(".test-elenco-"));
try {
  const entry = join(work, "input.js");
  await writeFile(
    entry,
    `
    export {Hero} from "@/game/hero";
    export {ROSTER} from "@/game/roster";
    export {Stage} from "@/game/stage";
    export {TravelersView} from "@/game/travelers-view";
    export {PEOPLE} from "@/game/crossroads";
    export {prepareHD,hasHD} from "@/game/hd-model";
    export {Scene,ShaderLib,Vector3,PerspectiveCamera,Object3D} from "three";
  `,
  );
  const result = await build({
    configFile: false,
    resolve: { alias: { "@": resolve("src") } },
    plugins: [
      {
        name: "observe-body-builders",
        enforce: "pre",
        transform(code, file) {
          if (file.endsWith("/hero-body.ts"))
            return code.replace(
              "return sculptParts(s, d, rest, false)",
              "globalThis.oldBodies++; return sculptParts(s, d, rest, false)",
            );
          if (file.endsWith("/resident-model.ts"))
            return code.replace(
              /(export function resident\(.*?\{)/,
              "$1 if (!propsOnly) globalThis.oldBodies++;",
            );
        },
      },
    ],
    build: {
      write: false,
      assetsInlineLimit: 1000000,
      target: "es2022",
      minify: false,
      rollupOptions: { input: entry, preserveEntrySignatures: "strict" },
    },
  });
  const chunk = result.output.find((x) => x.type === "chunk");
  const moduleFile = join(work, "game.mjs");
  await writeFile(moduleFile, chunk.code);
  globalThis.window = {};
  globalThis.oldBodies = 0;
  let decodeCount = 0,
    fail = false;
  globalThis.Image = class {
    set src(url) {
      decodeCount++;
      fetch(url)
        .then((r) => r.arrayBuffer())
        .then((data) => {
          const bytes = new DataView(data);
          assert.equal(bytes.getUint16(0), 0xffd8);
          assert.equal(bytes.getUint16(data.byteLength - 2), 0xffd9);
          setTimeout(() => (fail ? this.onerror() : this.onload()), 12);
        });
    }
  };
  const {
    Hero,
    Stage,
    ROSTER,
    TravelersView,
    PEOPLE,
    Scene,
    ShaderLib,
    Vector3,
    PerspectiveCamera,
    Object3D,
    prepareHD,
    hasHD,
  } = await import(pathToFileURL(moduleFile));
  const stage = Object.assign(Object.create(Stage.prototype), {
    hero: null,
    scene: new Scene(),
    camera: new PerspectiveCamera(),
    near: 0,
    rigidParts: [],
    empty: new Object3D(),
  });
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));
  const select = (p) =>
    new Promise((resolve) =>
      stage.set(p, (state) => {
        if (state !== "loading") resolve(state);
      }),
    );
  let obsolete = false;
  stage.set(ROSTER[0], (s) => {
    if (s !== "loading") obsolete = true;
  });
  assert.equal(stage.hero, null);
  assert.equal(stage.scene.children.length, 0);
  assert.equal(await select(ROSTER[1]), "ready");
  await pause(30);
  assert.equal(obsolete, false);
  assert.equal(stage.scene.children.length, 1);
  assert.equal(stage.hero.mesh.name, "Elenco HD 2");
  fail = true;
  assert.equal(await select(ROSTER[2]), "failed");
  assert.equal(stage.scene.children.length, 0);
  assert.equal(hasHD(3), false);
  fail = false;
  assert.equal(await select(ROSTER[2]), "ready");
  const prepare = (id) => new Promise((resolve, reject) => prepareHD(id, resolve, reject));
  const before = decodeCount;
  await Promise.all([prepare(4), prepare(4)]);
  assert.equal(decodeCount, before + 1);
  let previous = null;
  for (const [i, p] of ROSTER.entries()) {
    const cold = !hasHD(i + 1);
    const selection = select(p);
    if (cold) assert.equal(stage.scene.children.length, 0, "sem corpo provisório");
    assert.equal(await selection, "ready");
    const h = stage.hero;
    const g = h.mesh.geometry;
    assert(h.mesh.material.map.image);
    assert.equal(h.mesh.name, "Elenco HD " + (i + 1));
    assert(g.attributes.hdSurface && g.attributes.uv && g.attributes.skinIndex);
    assert.notEqual(g, previous);
    previous = g;
    const bodies = [];
    h.group.traverse((o) => {
      if (o.isSkinnedMesh && o.geometry.attributes.uv) bodies.push(o);
    });
    assert.deepEqual(bodies, [h.mesh]);
    const sh = {
      uniforms: {},
      vertexShader: ShaderLib.standard.vertexShader,
      fragmentShader: ShaderLib.standard.fragmentShader,
    };
    h.mesh.material.onBeforeCompile(sh);
    assert(sh.vertexShader.includes("vFinish = hdSurface"));
    assert(sh.fragmentShader.includes("float metalnessFactor=vFinish.y"));
    const count = decodeCount;
    const world = new Hero(p);
    assert.equal(world.mesh.geometry, g);
    assert.notEqual(world.mesh.skeleton, h.mesh.skeleton);
    assert.equal(decodeCount, count);
    for (const u of [0, 0.28, 0.66, 0.99]) {
      world.pose({
        t: 2 * u,
        phase: 2 * u * Math.PI,
        speed: 5.6,
        dt: 1 / 30,
        grounded: true,
        vy: 0,
        roll: "none",
        rollU: 0,
      });
      world.group.updateMatrixWorld(true);
      for (let j = 0; j < g.attributes.position.count; j += 37)
        assert(Number.isFinite(world.mesh.getVertexPosition(j, new Vector3()).length()));
    }
    assert.equal(world.mesh.geometry, g);
    if (i === 0) {
      world.armor({ worn: { peitoral: "peitoral_mitril", escudo: "escudo_ferro" } });
      const armor = world.mesh.getObjectByName("Armadura");
      assert.equal(armor.skeleton, world.mesh.skeleton);
      assert.notEqual(armor.material, world.mesh.material);
    }
    world.dispose();
    stage.face(true);
    stage.face(false);
  }
  const scene = new Scene(),
    residents = new TravelersView(scene);
  for (const [i, actor] of PEOPLE.entries()) {
    const update = () => residents.update([{ ...actor, x: 0, y: 0, z: 0, yaw: 0 }], 0, 3, 0.5);
    update();
    assert(!scene.getObjectByName("traveler:" + actor.id));
    await prepare(i + 31);
    update();
    const root = scene.getObjectByName("traveler:" + actor.id);
    assert.equal(root.children.length, 2);
    for (const part of root.children)
      assert(part.material.map && part.geometry.attributes.hdSurface);
  }
  residents.dispose();
  assert.equal(globalThis.oldBodies, 0);
  const first = ROSTER[0];
  assert.equal(
    await select({ ...first, look: { ...first.look, bulk: first.look.bulk + 1 } }),
    "base",
  );
  assert.equal(globalThis.oldBodies, 1);
  stage.hero.dispose();
  console.log(
    "OK: 30 heróis e 11 moradores sem corpo provisório. Troca rápida, falha, repetição, retomada em cache, armadura e personalização verificadas.",
  );
} finally {
  await rm(work, { recursive: true, force: true });
}
