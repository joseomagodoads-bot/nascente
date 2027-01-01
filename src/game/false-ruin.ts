import { DynamicDrawUsage, type Mesh, type Scene } from "three";
import { M } from "@/game/blocks";
import { meshChunk } from "@/game/mesher";
import { clamp, h32, hash01 } from "@/game/noise";
import { CARVE } from "@/game/structures";
import type { Terrain } from "@/game/terrain";
import { ruinPlan } from "@/game/under-ruins";
import { CHUNK, MAX_Y, WATER, cellKey, type Chunk, type World } from "@/game/world";

const R = 3, HEIGHT = 9, MID = CHUNK / 2;
const forms = ["casario", "sino", "aqueduto"] as const;
const pillars = [-4, -3, -1, 0, 1, 3, 4];
const belfry = [0, 1, 5, 9, 11, 13, 15, 16];
const span = [-4, -3, -2, 0, 2, 3, 4];
const bridge = [0, 1, 3, 5, 7, 8, 10, 11];

/** A primeira planta é uma casa inteira da Rua Soterrada. As outras duas
 * preservam o sino e um vão do aqueduto, encurtando as colunas para caber na clareira. */
function facade(x: number, z: number, seed: number, variant: number) {
  const kind = forms[Math.abs(Math.trunc(variant)) % forms.length];
  const p = ruinPlan(kind, h32(x, z, seed + 934), 0);
  const turn = h32(x, z, seed + 957) % 4;
  return (i: number, h: number, j: number) => {
    const a = [i, -j, -i, j][turn], b = [j, i, -j, -i][turn];
    if (kind === "casario") return p.at(a - 5, h, b - 4);
    if (kind === "sino") return p.at(pillars[a + R], belfry[h], pillars[b + R]);
    return p.at(span[a + R], bridge[h], b);
  };
}

type Shard = { x: number; y: number; z: number; delay: number; twist: number; faces: number[] };

/** Cada bloco permanece rígido quando a fachada se abre. As faces do mesmo
 * bloco compartilham o pivô, e toda a animação continua em uma única malha. */
function joints(pos: Float32Array, normals: Int8Array, base: number) {
  const blocks = new Map<number, Shard>();
  for (let i = 0; i < pos.length; i += 12) {
    const n = (i / 3) * 4;
    const x = (pos[i] + pos[i + 6] - normals[n] / 127) / 2;
    const y = (pos[i + 1] + pos[i + 7] - normals[n + 1] / 127) / 2;
    const z = (pos[i + 2] + pos[i + 8] - normals[n + 2] / 127) / 2;
    const key = Math.floor(x) + CHUNK * (Math.floor(z) + CHUNK * Math.floor(y));
    let block = blocks.get(key);
    if (!block) {
      const jitter = hash01(key, 13, 701);
      const delay = 0.16 * jitter + clamp((base + 8 - y) * 0.023, 0, 0.25);
      block = { x, y, z, delay, twist: (jitter - 0.5) * 5, faces: [] };
      blocks.set(key, block);
    }
    block.faces.push(i);
  }
  return Array.from(blocks.values());
}

type Mason = Pick<Terrain, "temporaryMasonry">;

/** A ruína tem a mesma colisão de uma parede até se revelar, mas não é
 * gravada no terreno. Enquanto estiver fechada não há chamada de animação. */
export class FalseRuin {
  private readonly scene: Scene;
  private readonly world: World;
  private readonly terrain: Mason;
  private shell?: {
    mesh: Mesh; base: number; blocks: Shard[]; keys: number[]; solid: boolean;
    rest: Float32Array; pos: Float32Array; fraction: number;
  };

  constructor(scene: Scene, world: World, terrain: Mason) {
    this.scene = scene;
    this.world = world;
    this.terrain = terrain;
  }

  canPlace(x: number, y: number, z: number) {
    const w = this.world, cx = Math.floor(x), cz = Math.floor(z);
    if (!w.ruined || !Number.isInteger(y) || y < WATER || y + HEIGHT >= MAX_Y) return false;
    for (const a of [cx - R, cx + R]) for (const b of [cz - R, cz + R]) {
      if (!w.inBounds(a, y, b) || !w.has(a, b) || w.placeAt(a, b) || w.inArena(a, b)) return false;
    }
    if (w.minisIn(cx - R, cz - R, cx + R, cz + R).length || w.groundColumn(cx, cz) !== y) return false;
    for (let i = cx - R; i <= cx + R; i++) for (let j = cz - R; j <= cz + R; j++) {
      const ground = w.groundColumn(i, j);
      // O centro precisa estar seco. No mangue os alicerces podem entrar na margem rasa.
      if (ground < WATER - 2 || ground > y + 1 || ground < y - 3 || !w.solid(i, ground - 1, j)) return false;
      const foot = cellKey(i, ground - 1, j);
      if (w.placed.has(foot) || w.fixed.has(foot) || w.blockers.has(foot)) return false;
      for (let k = ground; k < y + HEIGHT; k++) {
        const key = cellKey(i, k, j);
        if (w.cell(i, k, j) || w.blockers.has(key) || w.fixed.has(key) || w.placed.has(key)) return false;
      }
    }
    return true;
  }

  show(x: number, y: number, z: number, variant: number) {
    if (!this.canPlace(x, y, z)) return false;
    const w = this.world, cx = Math.floor(x), cz = Math.floor(z);
    const read = facade(cx, cz, w.seed, variant);
    const keys: number[] = [];
    const tile: Chunk = {
      cx: 0, cz: 0, low: y - 3, high: y + HEIGHT, lights: [],
      vox: new Uint8Array(CHUNK * CHUNK * MAX_Y), col: new Uint8Array(CHUNK * CHUNK), bio: new Uint8Array(CHUNK * CHUNK),
    };
    let base = y;
    for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++)
      base = Math.max(base, w.groundColumn(cx + i, cz + j));
    // A fundação desce até o terreno de cada coluna. Nenhum bloco real é alterado.
    for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) {
      const ground = w.groundColumn(cx + i, cz + j);
      for (let h = ground - base; h < 8; h++) {
        const m = h < 0 ? (read(i, 0, j) ? M.CHARBRICK : M.AIR) : read(i, h, j);
        if (!m || m === CARVE) continue;
        tile.vox[MID + i + CHUNK * (MID + j + CHUNK * (base + h))] = m;
        keys.push(cellKey(cx + i, base + h, cz + j));
      }
    }
    const data = meshChunk(w, tile, false, 0, 1, { x: cx - MID, z: cz - MID }).solid;
    if (!data) return false;
    const mesh = this.terrain.temporaryMasonry(data);
    const position = mesh.geometry.getAttribute("position");
    if ("setUsage" in position) position.setUsage(DynamicDrawUsage);
    this.hide();
    this.shell = {
      mesh, base, keys, solid: true, blocks: joints(data.pos, data.nrm, base),
      rest: data.pos.slice(), pos: data.pos, fraction: 0,
    };
    for (const key of keys) w.blockers.add(key);
    this.scene.add(mesh);
    return true;
  }

  /** 0 = construção. 1 = corpo livre. O mesmo trajeto se inverte na fuga. */
  unfold(fraction: number) {
    const s = this.shell, t = clamp(fraction, 0, 1);
    if (!s || s.fraction === t) return;
    s.fraction = t;
    if (s.solid !== (t === 0)) {
      s.solid = t === 0;
      for (const key of s.keys) {
        if (s.solid) this.world.blockers.add(key);
        else this.world.blockers.delete(key);
      }
    }
    s.mesh.visible = t < 1;
    // Tijolos podem sair da caixa de recorte estática durante a abertura.
    s.mesh.frustumCulled = t === 0;
    if (t === 1) return;
    const { rest, pos } = s;
    if (t === 0) pos.set(rest);
    else for (const { x, y, z, delay, twist, faces } of s.blocks) {
      const p = clamp((t - delay) / (1 - delay), 0, 1);
      const ease = p * p * (3 - 2 * p);
      const swell = Math.sin(p * Math.PI);
      const size = 1 - ease;
      const a = twist * ease;
      const cos = Math.cos(a) * size, sin = Math.sin(a) * size;
      const dx = x - MID - 0.5, dz = z - MID - 0.5;
      const tx = x + dx * (0.42 * swell - ease);
      const ty = y + (s.base + 3.6 - y) * ease + swell * (1.45 + 0.25 * twist);
      const tz = z + dz * (0.29 * swell - ease);
      for (const face of faces) for (let k = face; k < face + 12; k += 3) {
        const u = rest[k] - x, v = rest[k + 2] - z;
        pos[k] = tx + u * cos + v * sin;
        pos[k + 1] = ty + (rest[k + 1] - y) * size;
        pos[k + 2] = tz + v * cos - u * sin;
      }
    }
    s.mesh.geometry.getAttribute("position").needsUpdate = true;
  }

  hide() {
    if (!this.shell) return;
    const { mesh, keys, solid } = this.shell;
    if (solid) for (const key of keys) this.world.blockers.delete(key);
    mesh.removeFromParent();
    mesh.geometry.dispose();
    this.shell = undefined;
  }

  dispose() { this.hide(); }
}
