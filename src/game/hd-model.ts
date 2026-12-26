import * as THREE from "three";
import { gunzipSync } from "three/addons/libs/fflate.module.js";
import type { HeroMaterial } from "./sculpt";
import { ROSTER } from "./roster";
import type { Soulful } from "./hero-body";

const models: Record<string, string> =
  typeof window === "undefined"
    ? {}
    : import.meta.glob<string>("./hd/*.n3d", { query: "?url", import: "default", eager: true });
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

// NHD1. Os cinco canais de posição e UV e a sequência de índices usam
// diferenças módulo 65536. A coluna seguinte traz normais, juntas e pesos.
// A textura JPEG tem a origem no alto, como a UV das pranchas.
export function decodeHD(buffer: ArrayBuffer) {
  const data = new DataView(buffer);
  const n = data.getUint32(4, true),
    count = data.getUint32(8, true),
    size = data.getUint32(12, true);
  if (
    data.getUint32(0) !== 0x4e484431 ||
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
    out: new Uint8Array(n * 21 + count * 2),
  });
  if (bytes.length !== n * 21 + count * 2) throw Error("Malha incompleta");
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
    last = (last + delta.getUint16(21 * n + 2 * k, true)) & 65535;
    if (last >= n) throw Error("Triângulo inválido");
    idx[k] = last;
  }
  const make = (points: Float32Array, indices: Uint16Array, skin: boolean) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(points, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(norm, 3));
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
    if (!r.ok) throw Error("Falha ao carregar o modelo " + id);
    buffer = await r.arrayBuffer();
  }
  if (signal.aborted) throw new Error("Troca cancelada");
  const { body, head, jpeg } = decodeHD(buffer);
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
  } catch (e) {
    body.dispose();
    head?.dispose();
    throw e;
  } finally {
    URL.revokeObjectURL(src);
  }
}

// Permite trocar rapidamente de personagem e sair do mundo durante o download.
// Há sempre uma malha funcional disponível enquanto a nova é preparada.
export function wearHD(
  id: number,
  base: HeroMaterial,
  apply: (m: ModelHD, material: THREE.MeshStandardMaterial) => void,
  failed?: () => void,
) {
  if (!id || typeof Image === "undefined") return;
  const ctrl = new AbortController();
  let release: (() => void) | undefined;
  void readHD(id, ctrl.signal)
    .then((model) => {
      if (ctrl.signal.aborted) {
        model.dispose();
        return;
      }
      const plate = [1, 3, 4, 5, 9, 11, 17, 21, 28, 36, 37, 39].includes(id);
      const mat = new THREE.MeshStandardMaterial({
        map: model.map,
        side: THREE.DoubleSide,
        roughness: plate ? 0.46 : 0.76,
        metalness: plate ? 0.25 : 0.035,
      });
      mat.name = "Valdória HD " + id;
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.hdFlash = base.tint.flash;
        sh.uniforms.hdFade = base.tint.fade;
        sh.fragmentShader = sh.fragmentShader
          .replace(
            "#include <common>",
            "#include <common>\nuniform vec3 hdFlash; uniform float hdFade;",
          )
          .replace(
            "#include <map_fragment>",
            `#include <map_fragment>
         if(hdFade<0.999 && fract(dot(floor(gl_FragCoord.xy),vec2(.4375,.3125)))>hdFade) discard;
         float hdLuma = dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
         float hdHard = smoothstep(.038,.35,hdLuma);`,
          )
          .replace(
            "#include <roughnessmap_fragment>",
            "float roughnessFactor = clamp(roughness+.11-.24*hdHard,.27,.91);",
          )
          .replace(
            "#include <metalnessmap_fragment>",
            "float metalnessFactor = metalness*(.52+.7*hdHard);",
          )
          .replace(
            "#include <normal_fragment_maps>",
            `#include <normal_fragment_maps>
          vec3 hdX=dFdx(-vViewPosition), hdY=dFdy(-vViewPosition);
          vec3 hdU=cross(hdY,normal),hdV=cross(normal,hdX);
          float hdD=dot(hdX,hdU);
          float hdGain=.00078*(1.-smoothstep(.0018,.008,max(length(hdX),length(hdY))));
          vec3 hdGrad=dFdx(hdLuma)*hdU+dFdy(hdLuma)*hdV;
          normal=normalize(normal-sign(hdD)*hdGain*hdGrad/max(abs(hdD),1e-8));`,
          )
          .replace(
            "#include <opaque_fragment>",
            `outgoingLight += hdFlash + diffuseColor.rgb * .23;
          #include <opaque_fragment>`,
          );
      };
      release = () => {
        mat.dispose();
        model.dispose();
      };
      apply(model, mat);
    })
    .catch((err) => {
      if (!ctrl.signal.aborted) {
        console.warn("Valdória HD", id, err);
        failed?.();
      }
    });
  return () => {
    ctrl.abort();
    release?.();
  };
}
