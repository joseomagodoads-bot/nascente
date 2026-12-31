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
    export {makeMonster, clearKit} from "@/game/monster-kit";
    export {poseMonster} from "@/game/monster-pose";
    export {MONSTERS} from "@/game/bestiary";
    export {Hero} from "@/game/hero";
    export {ROSTER} from "@/game/roster";
    export {RACES} from "@/game/races";
    export {selectRace} from "@/game/identity";
    export {raceMesh} from "@/game/hd-parts";
    export {Stage} from "@/game/stage";
    export {Vfx} from "@/game/vfx";
    export {TravelersView} from "@/game/travelers-view";
    export {PEOPLE,CityResidents} from "@/game/crossroads";
    export {actorNumber,prepareHD,hasHD,displaySoul,presetNumber} from "@/game/hd-model";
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
      assetsInlineLimit: 2500000,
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
    makeMonster,
    clearKit,
    poseMonster,
    MONSTERS,
    Stage,
    Vfx,
    ROSTER, RACES, selectRace, raceMesh,
    TravelersView,
    PEOPLE, CityResidents, actorNumber,
    Scene,
    ShaderLib,
    Vector3,
    PerspectiveCamera,
    Object3D,
    prepareHD,
    hasHD,
    displaySoul,
    presetNumber,
  } = await import(pathToFileURL(moduleFile));
  const stage = Object.assign(Object.create(Stage.prototype), {
    hero: null,
    scene: new Scene(),
    camera: new PerspectiveCamera(30, 1, 0.05, 60),
    t: 0,
    vfx: new Vfx(new Scene()),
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
    const checkGrip = (pose) => {
      if (world.weapon.grip2 === null) return;
      const grip = world.armR.localToWorld(new Vector3(0, world.weapon.grip2, 0));
      const palm = world.armL.getWorldPosition(new Vector3());
      assert(palm.distanceTo(grip) < 0.002, `mão de apoio fora do cabo em ${p.cls} (${pose})`);
    };
    checkGrip("guarda");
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
      checkGrip(u);
      for (let j = 0; j < g.attributes.position.count; j += 37)
        assert(Number.isFinite(world.mesh.getVertexPosition(j, new Vector3()).length()));
    }
    assert.equal(world.mesh.geometry, g);
    {
      const gearShader = {
        uniforms: {},
        vertexShader: ShaderLib.standard.vertexShader,
        fragmentShader: ShaderLib.standard.fragmentShader,
      };
      world.mesh.material.onBeforeCompile(gearShader);
      world.armor({ worn: {
        elmo: "elmo_ferro", peitoral: "peitoral_mitril", grevas: "grevas_ferro",
        botas: "botas_cobre", escudo: "escudo_ferro",
      } });
      const armor = world.mesh.getObjectByName("Armadura");
      assert.equal(armor.skeleton, world.mesh.skeleton);
      assert.notEqual(armor.material, world.mesh.material);
      const finishes = ["hdHelm", "hdBreast", "hdGreaves", "hdBoots"];
      for (const name of finishes) {
        assert.equal(gearShader.uniforms[name].value.w, 1);
        assert.equal(sh.uniforms[name].value.w, 0, "Peça vazou para a seleção em " + p.cls);
      }
      const { position, skinIndex } = armor.geometry.attributes;
      const eyeHeight = -world.mesh.skeleton.boneInverses[4].elements[13];
      let brow = Infinity;
      for (let j = 0; j < position.count; j++) {
        if (skinIndex.getX(j) === 3) brow = Math.min(brow, position.getY(j));
      }
      assert(Number.isFinite(brow) && brow > eyeHeight + .015, "Aro do elmo sobre os olhos em " + p.cls);
      world.armor({ worn: {} });
      assert(!world.mesh.getObjectByName("Armadura"));
      for (const name of finishes) assert.equal(gearShader.uniforms[name].value.w, 0);
    }
    // A mesma classe deve conservar a aparência detalhada após mudar
    // as proporções e os pigmentos sem contaminar o modelo original.
    const baseline = g.attributes.position.array.slice();
    const look = {...p.look, frame: 1 - p.look.frame, bulk: p.look.bulk === 4 ? 0 : 4,
      tall: 4, skin: 0, eyes: 0, hairColor: 0, dye: 3};
    assert.equal(await select({ ...p, look }), "ready");
    const adjusted = stage.hero.mesh;
    assert.equal(adjusted.name, "Elenco HD " + (i + 1));
    assert.notEqual(adjusted.geometry, g);
    assert.notDeepEqual(adjusted.geometry.attributes.position.array, baseline);
    assert.deepEqual(g.attributes.position.array, baseline);
    assert(adjusted.geometry.attributes.normal.array.every(Number.isFinite));
    assert.deepEqual(adjusted.geometry.index.array, g.index.array);
    assert.equal(adjusted.material.map, world.mesh.material.map);
    assert.equal(decodeCount, count);
    for (let j = 0; j < g.attributes.position.count; j+=53)
      assert(Number.isFinite(adjusted.getVertexPosition(j, new Vector3()).length()));
    assert.equal(await select(p), "ready");
    assert.equal(stage.hero.mesh.geometry, g);
    assert.deepEqual(g.attributes.position.array, baseline);
    world.dispose();
    const { camera, hero } = stage;
    const point = new Vector3();
    assert(Math.abs(stage.yaw) < 0.5, "Nova classe de frente: " + p.cls);
    assert.equal(stage.vfx.live.length, 0, "Efeito herdado: " + p.cls);
    stage.face(true);
    stage.zoom = 1;
    stage.step(1 / 60);
    camera.updateMatrixWorld();
    hero.bones.lids.getWorldPosition(point).project(camera);
    assert(Math.abs(point.x) < 0.15 && Math.abs(point.y) < 0.25, "Olhos fora do retrato: " + p.cls);
    stage.face(false);
    stage.zoom = 0;
    stage.grab = { id: 1, x: 0 };
    for (const aspect of [0.6, 1.3]) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      for (const angle of [0.19, Math.PI / 2, -Math.PI / 2, Math.PI]) {
        stage.yaw = angle;
        stage.step(1 / 60);
        camera.updateMatrixWorld();
        let edge = 0;
        hero.group.traverseVisible((part) => {
          if (!part.isMesh) return;
          const stride = part.isSkinnedMesh ? 17 : 1;
          for (let k = 0; k < part.geometry.attributes.position.count; k += stride) {
            part.getVertexPosition(k, point).applyMatrix4(part.matrixWorld).project(camera);
            edge = Math.max(edge, Math.abs(point.x), Math.abs(point.y));
          }
        });
        assert(edge < 1, `Corte em ${p.cls}, proporção ${aspect}, giro ${angle}: ${edge}`);
      }
    }
    stage.vfx.after(hero, 0xffffff);
    assert(stage.vfx.live.length);
  }
  // Exercita também as trocas de raça fora do par original da classe.
  // A malha final é uma só. Nenhum triângulo pode misturar os dois atlas.
  let combinations = 0;
  for (const [i, preset] of ROSTER.entries()) {
    const heads = new Set();
    for (const race of RACES) {
      const soul = selectRace(preset, race.id, false);
      assert.equal(await select(soul), "ready", preset.cls + "/" + race.id);
      const hero = stage.hero;
      const geo = hero.mesh.geometry;
      const { skinIndex, position, uv, normal } = geo.attributes;
      const source = raceMesh(soul);
      const why = preset.cls + "/" + race.id;
      assert.equal(stage.scene.children.length, 1, why);
      assert.equal(hero.soul.race, race.id, why);
      assert.equal(ROSTER[source-1].race, race.id, why);
      assert.equal(presetNumber(soul), i + 1, why);
      const combined = source !== i + 1;
      const shader = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader,
        fragmentShader: ShaderLib.standard.fragmentShader };
      hero.mesh.material.onBeforeCompile(shader);
      assert.equal(!!shader.uniforms.hdAnatomy, combined, why);
      if (combined) assert.notEqual(shader.uniforms.hdAnatomy.value, hero.mesh.material.map);
      const joints = new Set();
      let face = 0, body = 0;
      for (let j = 0; j < position.count; j++) {
        const b = skinIndex.getX(j);
        joints.add(b);
        if (b === 3 && (uv.getX(j) > 1.5) === combined) face++;
        if (b < 3 && uv.getX(j) <= 1.5) body++;
      }
      assert(face > 4000 && body > 1200, why);
      assert.equal(joints.has(23), race.body.tail !== "none", why);
      assert.equal(joints.has(27) || (race.id === "acolito" && source === 1 && hero.mesh.getObjectByName("Insígnias")?.geometry.attributes.skinIndex.array.includes(27)),
        race.body.wings !== "none", why);
      if (combined) {
        assert.equal(geo.userData.raceModel, source);
        assert.equal(geo.userData.classModel, i + 1);
        const tri = geo.index.array;
        for (let j = 0; j < tri.length; j += 3) {
          const a = uv.getX(tri[j]) > 1.5;
          if (a !== (uv.getX(tri[j+1]) > 1.5) || a !== (uv.getX(tri[j+2]) > 1.5))
            assert.fail("Costura entre texturas: " + why);
        }
      }
      assert(position.array.every(Number.isFinite) && normal.array.every(Number.isFinite), why);
      const point = new Vector3();
      stage.step(1/30);
      for (let j = 0; j < position.count; j+=257)
        assert(Number.isFinite(hero.mesh.getVertexPosition(j, point).lengthSq()), why);
      heads.add(source);
      combinations++;
    }
    assert.equal(heads.size, 20);
  }
  assert.equal(combinations, 600);
  console.log("OK: 600 combinações de classe e raça com um esqueleto, malha HD e articulações raciais.");
  const scene = new Scene(),
    residents = new TravelersView(scene);
  const portraits = PEOPLE.filter(actor => actorNumber(actor.id));
  assert.equal(portraits.length, 11);
  for (const [i, actor] of portraits.entries()) {
    const update = () => residents.update([{ ...actor, x: 0, y: 0, z: 0, yaw: 0 }], 0, 3, 0.5);
    update();
    assert(!scene.getObjectByName("traveler:" + actor.id));
    await prepare(i + 31);
    update();
    const root = scene.getObjectByName("traveler:" + actor.id);
    assert.equal(root.children.length, actor.id === "lia" ? 1 : 2);
    if (actor.id === "lia") assert.equal(root.children[0].skeleton.bones.length, 32);
    for (const part of root.children)
      assert(part.material.map && part.geometry.attributes.hdSurface);
  }
  residents.dispose();
  const spawn = () => makeMonster("celestial", MONSTERS.celestial.look);
  const celestial = spawn(),
    other = spawn(),
    removed = spawn();
  removed.dispose();
  celestial.group.traverseVisible((node) => assert(!node.isMesh));
  await prepare(42);
  const flying = celestial.group.getObjectByName("Celestial HD");
  const second = other.group.getObjectByName("Celestial HD");
  assert(!removed.group.getObjectByName("Celestial HD"));
  assert.equal(flying.geometry, second.geometry);
  assert.notEqual(flying.skeleton, second.skeleton);
  assert(flying.getObjectByName("Lança de Luz"));
  celestial.near(false);
  const far = flying.geometry.index.count;
  celestial.near(true);
  assert(flying.geometry.index.count > far);
  for (const anim of ["tiro", "estocada", "rasante", null]) {
    poseMonster(celestial, {
      t: 1.5,
      dt: 1 / 30,
      id: 1,
      phase: 0.6,
      speed: 3,
      flying: true,
      alert: true,
      anim,
      wind: 0.8,
      hit: 0.3,
      since: 0.15,
      hurt: 0,
      daze: 0,
      dead: 0,
      asleep: 0,
    });
    celestial.group.updateMatrixWorld(true);
    flying.skeleton.update();
    for (let j = 0; j < flying.geometry.attributes.position.count; j += 109) {
      assert(Number.isFinite(flying.getVertexPosition(j, new Vector3()).lengthSq()));
    }
  }
  celestial.dispose();
  other.dispose();
  clearKit();
  for (let i = 0; i < ROSTER.length; i++) {
    const old = {
      ...ROSTER[i],
      race: ROSTER[(i + 1) % ROSTER.length].race,
      look: { ...ROSTER[i].look, bulk: 4 },
      dom: "x",
      ranks: [1, 2, 3, 4],
    };
    const before = structuredClone(old);
    assert.equal(displaySoul(old, false), old);
    const hd = displaySoul(old, true);
    assert.deepEqual(old, before);
    assert.equal(presetNumber(hd), i + 1);
    assert.equal(hd.cls, old.cls);
    assert.equal(hd.dom, old.dom);
    assert.deepEqual(hd.ranks, old.ranks);
  }
  assert.equal(globalThis.oldBodies, 0);
  const first = ROSTER[0];
  assert.equal(
    await select({ ...first, look: { ...first.look, mark: 1 } }),
    "ready",
  );
  assert.equal(globalThis.oldBodies, 0);
  const crowd = new CityResidents();
  const ward = crowd.contacts.filter(actor => actor.kind !== "gate" && !actorNumber(actor.id));
  const townView = new TravelersView(scene);
  assert.equal(ward.length, 33);
  crowd.advance(0.5, {x: 0, z: 0, y: 0});
  for (const actor of ward) {
    let detailed = 0;
    for (const distance of [3, 22]) {
      townView.update([actor], actor.x, actor.z + distance, 0.5);
      const figure = scene.getObjectByName("traveler:" + actor.id);
      const legs = actor.route ? 2 : 0;
      assert.equal(figure.children.length, (distance === 3 ? 2 : 1) + legs, actor.name);
      let triangles = 0;
      for (const mesh of figure.children) {
        triangles += mesh.geometry.index.count / 3;
        for (const attr of Object.values(mesh.geometry.attributes))
          assert(attr.array.every(Number.isFinite), actor.name);
      }
      if (distance === 3) detailed = triangles;
      else assert(triangles > 0 && triangles < detailed / 5, actor.name);
    }
  }
  townView.dispose();
  assert(!scene.children.some(o => o.name.startsWith("traveler:")));
  console.log("OK: moradores e sentinelas com malhas próprias, pernas articuladas e nível de detalhe para distância.");
  stage.hero.dispose();
  stage.vfx.dispose();
  console.log(
    "OK: 30 heróis, 11 moradores e Celestial sem corpo provisório. Troca rápida, falha, repetição, retomada em cache, armadura e personalização verificadas.",
  );
} finally {
  await rm(work, { recursive: true, force: true });
}
