import * as THREE from "three";
import { gunzipSync } from "three/addons/libs/fflate.module.js";

import { OWNER_EDITION, isDeveloper } from "./developer";
import { felineDims } from "./developer-skin";
import { MARK_COLORS } from "./looks";
import { dropLoose, raceMesh } from "./hd-parts";
import { prepareRegalia } from "./regalia";
import { ROSTER } from "./roster";
import { classMesh as presetNumber, fitBody, pigments } from "./hd-fit";
import { dimsOf, type Soulful } from "./hero-body";
import { prepareFinish, finishVertex } from "./hd-armor";

const models: Record<string, string> =
  typeof window === "undefined"
    ? {}
    : import.meta.glob<string>("./hd/*.n3d", { query: "?url", import: "default", eager: true });

// Fora da pasta hd para não entrar no elenco público. A importação inline
// permite eliminar a malha e a textura inteiras na compilação da campanha.
const PERSONAL = -1;
const personalModel = OWNER_EDITION && typeof window !== "undefined"
  ? import.meta.glob<string>("./developer/gata-do-brasil.n3d", {
      query: "?url&inline", import: "default", eager: true,
    })["./developer/gata-do-brasil.n3d"]
  : undefined;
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

export { presetNumber };

// Compatibilidade com saves antigos: a classe jamais reescreve a raça.
export function displaySoul<T extends Soulful>(soul: T, _useClassModel = true): T {
  return soul;
}

// NHD2 inclui uma região de material por vértice após os pesos. Os cinco canais de posição e UV e a sequência de índices usam
// diferenças módulo 65536. A coluna seguinte traz normais, juntas e pesos.
// A textura JPEG tem a origem no alto, como a UV das pranchas.
export function decodeHD(buffer: ArrayBuffer) {
  const data = new DataView(buffer);
  const n = data.getUint32(4, true),
    count = data.getUint32(8, true),
    size = data.getUint32(12, true);
  // NHR guarda as mesmas colunas já descompactadas pelo HTML portátil.
  const magic = data.getUint32(0);
  const raw = magic === 0x4e485231 || magic === 0x4e485232;
  const v2 = magic === 0x4e484432 || magic === 0x4e485232;
  const stride = v2 ? 22 : 21;
  if (
    (!raw && !v2 && magic !== 0x4e484431) ||
    !n ||
    n > 65535 ||
    !count ||
    count % 3 ||
    count > 600000 ||
    size + 18 > buffer.byteLength ||
    data.getUint16(size + 16) !== 0xffd8
  )
    throw Error("Modelo de Valdória inválido");
  const packed = new Uint8Array(buffer, 16, size);
  const bytes = raw ? packed : gunzipSync(packed, {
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
  const url = id === PERSONAL ? personalModel : models["./hd/" + String(id).padStart(2, "0") + ".n3d"];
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
  dropLoose(body, id);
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
export function prepareHD(target: number | Soulful, ready: () => void, failed: (err: unknown) => void) {
  if (typeof target === "number") return prepareOne(target, ready, failed);
  if (isDeveloper(target)) return prepareOne(PERSONAL, ready, failed);
  // As peças modeladas entram junto: o herói nunca aparece pela metade.
  let live = true, cancelBody = () => {};
  const extras = prepareRegalia(target);
  cancelBody = prepareBody(target, () => {
    extras.then(() => { if (live) cancelBody = prepareBody(target, ready, failed); }, (err) => { if (live) failed(err); });
  }, failed);
  return () => { live = false; cancelBody(); };
}

function prepareBody(target: Soulful, ready: () => void, failed: (err: unknown) => void) {
  const body = presetNumber(target), face = raceMesh(target);
  if (body === face) return prepareOne(body, ready, failed);
  // A primeira parte pronta não pode ser expulsa do cache se houver
  // moradores entrando na mesma cena enquanto a segunda ainda baixa.
  const waiting: Slot[] = [];
  let done = false;
  const finish = () => {
    done = true;
    for (const slot of waiting) slot.uses--;
    waiting.length = 0;
    trim();
  };
  const read = (id: number) => prepareOne(id, () => {
    if (done) return;
    const slot = pool.get(id)!;
    slot.uses++;
    waiting.push(slot);
    if (waiting.length === 2) {
      try { ready(); } finally { finish(); }
    }
  }, (err) => {
    if (done) return;
    finish();
    failed(err);
  });
  const cancelA = read(body), cancelB = read(face);
  return () => {
    if (!done) finish();
    cancelA();
    cancelB();
  };
}

function prepareOne(id: number, ready: () => void, failed: (err: unknown) => void) {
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

export function acquireHD(id: number, base: { tint: { flash: { value: THREE.Color }; fade: { value: number } } }, spectral?: number, soul?: Soulful): PreparedHD {
  const personal = OWNER_EDITION && isDeveloper(soul);
  if (personal) id = PERSONAL;
  const slot = pool.get(id);
  if (!slot) throw Error("O modelo do personagem ainda não está pronto.");
  const faceId = soul && !personal ? raceMesh(soul) : id;
  const donor = pool.get(faceId);
  if (!donor) throw Error("A anatomia da raça ainda não está pronta.");
  const { body: original, head, map } = slot.data;
  const body = soul && !personal ? fitBody(original, id, soul, donor.data.body) : original;
  const paired = donor !== slot;
  for (const key of paired ? [id, faceId] : [id]) {
    const source = pool.get(key)!;
    pool.delete(key);
    pool.set(key, source);
    source.uses++;
  }
  const colors = pigments(id, personal ? undefined : soul);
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
  const dims = soul && (personal ? felineDims(dimsOf(soul)) : dimsOf(soul));
  const finish = prepareFinish(material, dims);
  const marked = !personal && !!soul?.look.mark;
  material.customProgramCacheKey = () => "nascente-hd-" + Number(paired) + Number(marked);
  material.onBeforeCompile = (sh) => {
    if (paired) {
      sh.uniforms.hdAnatomy = { value: donor.data.map };
      sh.uniforms.hdOriginalSkin = { value: Number(soul?.look.skin === ROSTER[faceId - 1].look.skin) };
    }
    if (marked && soul && dims) {
      const { mark, markColor } = soul.look;
      sh.uniforms.hdInk = { value: new THREE.Color(MARK_COLORS[markColor] ?? MARK_COLORS[0]) };
      sh.uniforms.hdFace = { value: new THREE.Vector3(
        dims.sole + dims.shin + dims.thigh + dims.headY + .11*dims.headR,
        1/dims.headR, mark,
      ) };
    }
    Object.assign(sh.uniforms, finish);
    sh.uniforms.hdFlash = base.tint.flash;
    sh.uniforms.hdSkin = { value: colors.skin };
    sh.uniforms.hdHair = { value: colors.hair };
    sh.uniforms.hdEyes = { value: colors.eyes };
    sh.uniforms.hdDye = { value: colors.dye };
    sh.uniforms.hdFade = base.tint.fade;
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec3 hdSurface; varying vec4 vArmor; uniform vec4 hdHelm, hdBreast, hdGreaves, hdBoots; uniform vec3 hdFit; varying vec3 vFinish; varying vec3 vHDPos;",
      )
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFinish = hdSurface; vHDPos = position;" + finishVertex);
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        ${paired ? "uniform sampler2D hdAnatomy; uniform float hdOriginalSkin;" : ""}
        ${marked ? "uniform vec3 hdInk, hdFace;" : ""}
        varying vec3 vFinish;
        varying vec4 vArmor;
        varying vec3 vHDPos;
        uniform vec3 hdFlash;
        uniform float hdFade;
        uniform vec4 hdSkin,hdEyes,hdHair,hdDye;
        float hdHash(vec2 p) {
          vec3 h = fract(p.xyx * vec3(.1031,.1030,.0973));
          h += dot(h, h.yzx + 33.33);
          return fract((h.x+h.y)*h.z);
        }
        float hdGrain(vec2 p) {
          vec2 b=floor(p), f=fract(p);
          f=f*f*(3.-2.*f);
          return mix(mix(hdHash(b),hdHash(b+vec2(1.,0.)),f.x),
            mix(hdHash(b+vec2(0.,1.)),hdHash(b+1.),f.x),f.y)-.5;
        }`,
      )
      .replace(
        "#include <map_fragment>",
        `${paired ? `
        if (vMapUv.x > 1.5) diffuseColor *= texture2D(hdAnatomy, vMapUv - vec2(2.,0.));
        else diffuseColor *= texture2D(map, vMapUv);` : "#include <map_fragment>"}
        if(hdFade<0.999 && fract(dot(floor(gl_FragCoord.xy),vec2(.4375,.3125)))>hdFade) discard;
        float hdLuma = dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
        float hdSkinMask = smoothstep(.45,.92,vFinish.z);
        bool hdEye = vFinish.x < .25;
        bool hdFibre = vFinish.z > .095 && vFinish.z < .2;
        vec4 hdPigment = hdSkinMask>.5 ? hdSkin : hdEye ? hdEyes : hdFibre ? hdHair : hdDye;
        float tintStrength=hdPigment.a;
        ${paired ? "if (vMapUv.x > 1.5 && hdSkinMask > .5) tintStrength *= 1. - hdOriginalSkin;" : ""}
        if(hdEye) tintStrength *= (1.-smoothstep(.29,.78,hdLuma));
        if(vFinish.y>.5) tintStrength *= .22;
        float targetLight = dot(hdPigment.rgb,vec3(.2126,.7152,.0722));
        vec3 painted = hdPigment.rgb * hdLuma / (.17 + .54*targetLight);
        diffuseColor.rgb=mix(diffuseColor.rgb,painted,tintStrength);
        ${marked ? `
        // Coordenadas em pose de repouso: cicatrizes acompanham o crânio,
        // sem invadir a íris, as placas do capacete ou as costas.
        vec2 pt = vec2(vHDPos.x,vHDPos.y-hdFace.x)*hdFace.y;
        if (!hdEye && vHDPos.z > .033 && abs(pt.x)<.09 && abs(pt.y)<.09 && vFinish.x < .78) {
          float band = 0.;
          float diag = pt.x - pt.y*.41;
          if (hdFace.z < 1.5) band = 1.-smoothstep(.001,.004,abs(diag-.036)+abs(pt.y)*.04);
          else if (hdFace.z < 2.5) band = 1.-smoothstep(.019,.023,abs(pt.y+.006));
          else if (hdFace.z < 3.5) band = 1.-smoothstep(.001,.004,
            min(min(abs(diag+.028),abs(diag+.04)),abs(diag+.052)) + abs(pt.y)*.025);
          else if (hdFace.z < 4.5) {
            vec2 q = abs(vec2(abs(pt.x)-.044,pt.y+.039));
            band = 1.-smoothstep(.001,.003,min(abs(q.x+.6*q.y-.011),q.x+max(0.,q.y-.024)));
          } else if (hdFace.z < 5.5) {
            vec2 q = pt*145.;
            band = step(.68,hdHash(floor(q))) * step(.019,abs(pt.x))
              * step(abs(pt.y+.026),.018)*(1.-smoothstep(.08,.25,length(fract(q)-.5)));
          } else band = smoothstep(.002,.005,pt.x);
          diffuseColor.rgb = mix(diffuseColor.rgb,hdInk*(.28+hdLuma),.80*band);
        }` : ""}
        float forged = smoothstep(.08,.96,vArmor.a);
        // A luminância local mantém o relevo de cada rebite e bordado.
        vec3 enamel = vArmor.rgb/max(.01,vArmor.a) * (.075 + 1.34*hdLuma);
        diffuseColor.rgb = mix(diffuseColor.rgb,enamel,forged*.71);
        // O relevo acompanha a malha em repouso. O filtro reduz o ruído em distância.
        vec2 plane=vec2(vHDPos.x+.35*vHDPos.z,vHDPos.y-.29*vHDPos.z);
        float hdScale=max(length(dFdx(vHDPos)),length(dFdy(vHDPos)));
        float hdDetail=1.-smoothstep(.00042,.0026,hdScale);
        float hdMicro=0.;
        if(hdDetail>0. && !hdEye) {
          vec2 q=plane*550.;
          if(hdFibre) q=vec2(plane.x*870.+1.35*sin(plane.y*63.),plane.y*92.);
          else if(vFinish.y>.5) q=plane*vec2(80.,630.);
          hdMicro=hdGrain(q);
          if(vFinish.x>.78) hdMicro+=.18*sin(plane.x*1660.)*sin(plane.y*1730.);
          hdMicro*=hdDetail;
          diffuseColor.rgb *= 1. + hdMicro*(hdFibre?.26:.105);
        }
      `,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor=clamp(vFinish.x + .075*(.5-hdLuma) + .085*hdMicro,.17,.94); roughnessFactor=mix(roughnessFactor,.39,forged*.8);",
      )
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor=vFinish.y; metalnessFactor=mix(metalnessFactor,.58,forged);")
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        vec3 hdX=dFdx(-vViewPosition), hdY=dFdy(-vViewPosition);
        vec3 hdU=cross(hdY,normal),hdV=cross(normal,hdX);
        float hdD=dot(hdX,hdU);
        float hdGain=mix(.00060,.00011,vFinish.z)*(1.-smoothstep(.0018,.008,max(length(hdX),length(hdY))));
        float hdRelief=hdLuma+hdMicro*(hdFibre?.33:.18);
        vec3 hdGrad=dFdx(hdRelief)*hdU+dFdy(hdRelief)*hdV;
        normal=normalize(normal-sign(hdD)*hdGain*hdGrad/max(abs(hdD),1e-8));
      `,
      )
      .replace(
        "#include <opaque_fragment>",
        `
        float hdEdge = pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
        outgoingLight += hdFlash + diffuseColor.rgb * (.145 + vFinish.y*.095);
        outgoingLight += hdSkinMask * hdEdge * vec3(.065,.021,.013);
        if(hdFibre) outgoingLight+=diffuseColor.rgb * hdEdge * .34;
        if(hdEye) outgoingLight+=diffuseColor.rgb * (.24 + smoothstep(.38,.85,hdLuma)*.42);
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
      if (body !== original) body.dispose();
      slot.uses--;
      if (paired) donor.uses--;
      trim();
    },
  };
}
