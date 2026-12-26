import * as THREE from "three";
import { gunzipSync } from "three/addons/libs/fflate.module.js";

import { ROSTER } from "./roster";
import type { Soulful } from "./hero-body";

const models: Record<string, string> =
  typeof window === "undefined"
    ? {}
    : import.meta.glob<string>("./hd/*.n3d", { query: "?url", import: "default", eager: true });
const SURFACES = [
  [178, 4, 0], // couro
  [132, 0, 255], // pele
  [159, 3, 28], // cabelo
  [50, 0, 24], // córnea
  [211, 0, 0], // tecido
  [103, 177, 0], // aço escovado
  [85, 197, 0], // latão
];
const villagers = [
  "lia",
  "nilo",
  "rute",
  "iris",
  "bento",
  "mara",
  "dario",
  "elsa",
  "joca",
  "ivo",
  "sira",
];

export function actorNumber(id: string) {
  const i = villagers.indexOf(id);
  return i < 0 ? 0 : i + 31;
}

export function presetNumber(s: Soulful) {
  return (
    ROSTER.findIndex(
      (p) =>
        p.cls === s.cls &&
        p.race === s.race &&
        (Object.keys(p.look) as (keyof Soulful["look"])[]).every(
          (k) => k === "tall" || p.look[k] === s.look[k],
        ),
    ) + 1
  );
}

// Uma aparência de exibição nunca é gravada sobre a alma do jogador.
// Reutilizar a classe preserva as empunhaduras e as animações das habilidades.
export function displaySoul<T extends Soulful>(soul: T, useClassModel: boolean): T {
  if (!useClassModel || presetNumber(soul)) return soul;
  const match = ROSTER.find((p) => p.cls === soul.cls);
  return match ? { ...soul, ...match, look: { ...match.look } } : soul;
}

// NHD2 inclui uma região de material por vértice após os pesos. Os cinco canais de posição e UV e a sequência de índices usam
// diferenças módulo 65536. A coluna seguinte traz normais, juntas e pesos.
// A textura JPEG tem a origem no alto, como a UV das pranchas.
export function decodeHD(buffer: ArrayBuffer) {
  const data = new DataView(buffer);
  const n = data.getUint32(4, true),
    count = data.getUint32(8, true),
    size = data.getUint32(12, true);
  const v2 = data.getUint32(0) === 0x4e484432;
  const stride = v2 ? 22 : 21;
  if (
    (!v2 && data.getUint32(0) !== 0x4e484431) ||
    !n ||
    n > 65535 ||
    !count ||
    count % 3 ||
    count > 600000 ||
    size + 18 > buffer.byteLength ||
    data.getUint16(size + 16) !== 0xffd8
  )
    throw Error("Modelo de Valdória inválido");
  const bytes = gunzipSync(new Uint8Array(buffer, 16, size), {
    out: new Uint8Array(n * stride + count * 2),
  });
  if (bytes.length !== n * stride + count * 2) throw Error("Malha incompleta");
  const delta = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const xyz = new Float32Array(3 * n),
    uv = new Float32Array(2 * n),
    norm = new Float32Array(3 * n);
  const joints = new Uint16Array(4 * n),
    weights = new Float32Array(4 * n);
  for (let k = 0; k < 5; k++) {
    let x = 0;
    for (let i = 0; i < n; i++) {
      x = (x + delta.getUint16((k * n + i) * 2, true)) & 65535;
      if (k < 3) xyz[i * 3 + k] = ((x << 16) >> 16) / 12000;
      else uv[i * 2 + k - 3] = x / 65535;
    }
  }
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) norm[i * 3 + k] = delta.getInt8((10 + k) * n + i) / 127;
    for (let k = 0; k < 4; k++) {
      const j = bytes[(13 + k) * n + i];
      if (j >= 32) throw Error("Junta ausente");
      joints[i * 4 + k] = j;
      weights[i * 4 + k] = bytes[(17 + k) * n + i] / 255;
    }
  }
  const idx = new Uint16Array(count);
  let last = 0;
  for (let k = 0; k < count; k++) {
    last = (last + delta.getUint16(stride * n + 2 * k, true)) & 65535;
    if (last >= n) throw Error("Triângulo inválido");
    idx[k] = last;
  }
  // Rugosidade, metalicidade e dispersão difusa em canais normalizados.
  const surface = new Uint8Array(n * 3);
  for (let i = 0; i < n; i++) {
    const bone = joints[i * 4];
    const kind = v2 ? bytes[21 * n + i] : bone === 3 ? 1 : bone === 4 ? 3 : bone >= 29 ? 2 : 4;
    const values = SURFACES[kind];
    if (!values) throw Error("Acabamento inválido");
    surface.set(values, i * 3);
  }
  const make = (points: Float32Array, indices: Uint16Array, skin: boolean) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(points, 3));
    g.setAttribute("hdSurface", new THREE.BufferAttribute(surface, 3, true));
    g.setAttribute("normal", new THREE.BufferAttribute(norm, 3));
    g.normalizeNormals();
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    if (skin) {
      g.setAttribute("skinIndex", new THREE.BufferAttribute(joints, 4));
      g.setAttribute("skinWeight", new THREE.BufferAttribute(weights, 4));
    }
    g.setIndex(new THREE.BufferAttribute(indices, 1));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  };
  const jpeg = new Uint8Array(buffer, size + 16);
  // Moradores têm só dois pivôs. A cabeça acompanha o jogador no mundo.
  let npc = true;
  for (let i = 0; i < n && npc; i++)
    npc = weights[i * 4] === 1 && (joints[i * 4] === 3 || joints[i * 4] === 0);
  if (!npc) return { body: make(xyz, idx, true), jpeg };
  const a: number[] = [],
    b: number[] = [];
  for (let i = 0; i < count; i += 3) {
    const out = joints[idx[i] * 4] === 3 ? b : a;
    out.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  const body = make(xyz, new Uint16Array(a), false);
  const face = xyz.slice();
  for (let k = 1; k < face.length; k += 3) face[k] -= 1.49;
  return { body, head: make(face, new Uint16Array(b), false), jpeg };
}

type ModelHD = {
  body: THREE.BufferGeometry;
  head?: THREE.BufferGeometry;
  map: THREE.Texture;
  dispose: () => void;
};
async function readHD(id: number, signal: AbortSignal): Promise<ModelHD> {
  const url = models["./hd/" + String(id).padStart(2, "0") + ".n3d"];
  if (!url) throw Error("Modelo indisponível");
  let buffer: ArrayBuffer;
  if (url.startsWith("data:")) {
    const raw = atob(url.slice(url.indexOf(",") + 1));
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    buffer = bytes.buffer;
  } else {
    const r = await fetch(url, { signal });
    if (!r.ok || r.headers.get("content-type")?.includes("text/html"))
      throw Error("Falha ao carregar o modelo " + id);
    buffer = await r.arrayBuffer();
  }
  if (signal.aborted) throw new Error("Troca cancelada");
  const { body, head, jpeg } = decodeHD(buffer);
  try {
    const src = URL.createObjectURL(new Blob([jpeg], { type: "image/jpeg" }));
    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(Error("Textura indisponível"));
        img.src = src;
      });
      if (signal.aborted) throw new Error("Troca cancelada");
      const map = new THREE.Texture(img);
      map.flipY = false;
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
      map.needsUpdate = true;
      return {
        body,
        head,
        map,
        dispose() {
          body.dispose();
          head?.dispose();
          map.dispose();
        },
      };
    } finally {
      URL.revokeObjectURL(src);
    }
  } catch (e) {
    body.dispose();
    head?.dispose();
    throw e;
  }
}

// A tela de criação, a partida e os moradores usam a mesma geometria. Só
// recursos sem instâncias vivas podem sair da fila dos últimos quatro modelos.
type Slot = { data: ModelHD; uses: number };
type Flight = { ctrl: AbortController; promise: Promise<void>; watchers: number };
const pool = new Map<number, Slot>();
const pending = new Map<number, Flight>();
function trim() {
  let idle = 0;
  for (const slot of pool.values()) if (!slot.uses) idle++;
  for (const [id, slot] of pool) {
    if (idle <= 4) break;
    if (slot.uses) continue;
    pool.delete(id);
    slot.data.dispose();
    idle--;
  }
}

export function hasHD(id: number) {
  return pool.has(id);
}

// O consumidor só constrói a personagem quando malha e textura estão prontas.
// Cancelar uma escolha não interrompe o pedido ainda usado por outra cena.
export function prepareHD(id: number, ready: () => void, failed: (err: unknown) => void) {
  if (!id || hasHD(id)) {
    ready();
    return () => {};
  }
  let task = pending.get(id);
  if (!task) {
    const ctrl = new AbortController();
    const promise = readHD(id, ctrl.signal)
      .then((data) => {
        if (ctrl.signal.aborted) return data.dispose();
        pool.set(id, { data, uses: 0 });
        trim();
      })
      .finally(() => {
        if (pending.get(id)?.ctrl === ctrl) pending.delete(id);
      });
    task = { ctrl, promise, watchers: 0 };
    pending.set(id, task);
  }
  task.watchers++;
  let cancelled = false;
  void task.promise
    .then(() => {
      if (!cancelled) ready();
    })
    .catch((err) => {
      if (!cancelled) failed(err);
    });
  return () => {
    if (cancelled) return;
    cancelled = true;
    if (--task.watchers === 0 && pending.get(id) === task) {
      // Um efeito pode ser desmontado e recriado no mesmo ciclo (troca
      // do menu para o palco). Dê ao próximo consumidor a chance de entrar.
      queueMicrotask(() => {
        if (task.watchers === 0 && pending.get(id) === task) {
          pending.delete(id);
          task.ctrl.abort();
        }
      });
    }
  };
}

export type PreparedHD = {
  body: THREE.BufferGeometry;
  head?: THREE.BufferGeometry;
  material: THREE.MeshStandardMaterial;
  release?: () => void;
};

export function acquireHD(id: number, base: { tint: { flash: { value: THREE.Color }; fade: { value: number } } }, spectral?: number): PreparedHD {
  const slot = pool.get(id);
  if (!slot) throw Error("O modelo do personagem ainda não está pronto.");
  pool.delete(id);
  pool.set(id, slot);
  slot.uses++;
  const { body, head, map } = slot.data;
  const material = new THREE.MeshStandardMaterial({
    map,
    side: THREE.DoubleSide,
    roughness: 1,
    metalness: 1,
  });
  material.name = "Valdoria_HD_" + id;
  if (spectral !== undefined) {
    material.color.set(0x282333);
    material.emissive.set(spectral).multiplyScalar(0.28);
  }
  material.onBeforeCompile = (sh) => {
    sh.uniforms.hdFlash = base.tint.flash;
    sh.uniforms.hdFade = base.tint.fade;
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec3 hdSurface; varying vec3 vFinish;",
      )
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFinish = hdSurface;");
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vFinish; uniform vec3 hdFlash; uniform float hdFade;",
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        if(hdFade<0.999 && fract(dot(floor(gl_FragCoord.xy),vec2(.4375,.3125)))>hdFade) discard;
        float hdLuma = dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
      `,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor=clamp(vFinish.x + .05*(.5-hdLuma),.17,.94);",
      )
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor=vFinish.y;")
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        vec3 hdX=dFdx(-vViewPosition), hdY=dFdy(-vViewPosition);
        vec3 hdU=cross(hdY,normal),hdV=cross(normal,hdX);
        float hdD=dot(hdX,hdU);
        float hdGain=mix(.00060,.00011,vFinish.z)*(1.-smoothstep(.0018,.008,max(length(hdX),length(hdY))));
        vec3 hdGrad=dFdx(hdLuma)*hdU+dFdy(hdLuma)*hdV;
        normal=normalize(normal-sign(hdD)*hdGain*hdGrad/max(abs(hdD),1e-8));
      `,
      )
      .replace(
        "#include <opaque_fragment>",
        `
        float hdEdge = pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
        outgoingLight += hdFlash + diffuseColor.rgb * (.145 + vFinish.y*.095);
        outgoingLight += vFinish.z * hdEdge * vec3(.075,.025,.013);
        #include <opaque_fragment>
      `,
      );
  };
  let held = true;
  return {
    body,
    head,
    material,
    release() {
      if (!held) return;
      held = false;
      material.dispose();
      slot.uses--;
      trim();
    },
  };
}
