// npm install --no-save meshoptimizer@1.3.0
// node scripts/preparar-chefes.mjs <diretório com os 19 GLBs> [pasta dos GLBs originais] [destino]
// Adapta as esculturas em repouso aos clipes do jogo. Não sobrescreve as malhas de emergência.
import fs from "node:fs";
import path from "node:path";
import { gzipSync, gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { MeshoptSimplifier as opt } from "meshoptimizer";
import { prepareSpine } from "./espinha-chefes.mjs";
const [source, old = "src/game/bosses", dst = "public/modelos"] =
  process.argv.slice(2);
if (!source) throw new Error("Falta o diretório com as esculturas");
fs.mkdirSync(dst, { recursive: true });
await opt.ready;
const attributes = new Map([
  [5121, Uint8Array],
  [5123, Uint16Array],
  [5125, Uint32Array],
  [5126, Float32Array],
]);
const width = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function open(filename) {
  let f = fs.readFileSync(filename);
  if (f[0] === 31) f = gunzipSync(f);
  const length = f.readUInt32LE(12),
    doc = JSON.parse(f.subarray(20, 20 + length)),
    data = f.subarray(28 + length);
  if (
    f.toString("ascii", 0, 4) !== "glTF" ||
    data.length !== doc.buffers[0].byteLength
  )
    throw Error(filename);
  function view(i) {
    const v = doc.bufferViews[i];
    if (v.byteStride) throw Error("A entrada deve ter atributos contíguos");
    return data.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength);
  }
  function read(i) {
    const a = doc.accessors[i],
      b = view(a.bufferView),
      Type = attributes.get(a.componentType);
    return new Type(
      b.buffer,
      b.byteOffset + (a.byteOffset || 0),
      width[a.type] * a.count,
    );
  }
  return { doc, view, read };
}
function writer() {
  const doc = {
    asset: { version: "2.0", generator: "Nascente Solo" },
    scene: 0,
    scenes: [{ nodes: [] }],
    nodes: [],
    meshes: [],
    accessors: [],
    bufferViews: [],
  };
  const chunks = [];
  let offset = 0;
  function view(b) {
    chunks.push(Buffer.from(b.buffer, b.byteOffset, b.byteLength));
    const n = doc.bufferViews.push({
      buffer: 0,
      byteOffset: offset,
      byteLength: b.byteLength,
    });
    offset += b.byteLength;
    if (offset % 4) {
      chunks.push(Buffer.alloc(4 - (offset % 4)));
      offset += 4 - (offset % 4);
    }
    return n - 1;
  }
  function attr(a, type, bounds = false, norm = false) {
    const componentType = Array.from(attributes).find(
      ([k, c]) => a instanceof c,
    )[0];
    const size = width[type];
    const item = {
      bufferView: view(a),
      componentType,
      count: a.length / size,
      type,
    };
    if (norm) item.normalized = true;
    if (bounds) {
      item.min = Array(size).fill(Infinity);
      item.max = Array(size).fill(-Infinity);
      for (let j = 0; j < a.length; j++) {
        if (!Number.isFinite(a[j])) throw Error("Vértice ou instante inválido");
        const k = j % size;
        item.min[k] = Math.min(item.min[k], a[j]);
        item.max[k] = Math.max(item.max[k], a[j]);
      }
    }
    return doc.accessors.push(item) - 1;
  }
  function save() {
    doc.buffers = [{ byteLength: offset }];
    const json = Buffer.from(JSON.stringify(doc)),
      padding = Buffer.alloc((4 - (json.length % 4)) % 4, 32);
    const head = Buffer.alloc(20),
      body = Buffer.alloc(8);
    head.write("glTF");
    head.writeUInt32LE(2, 4);
    head.writeUInt32LE(28 + json.length + padding.length + offset, 8);
    head.writeUInt32LE(json.length + padding.length, 12);
    head.write("JSON", 16);
    body.writeUInt32LE(offset);
    body.write("BIN", 4);
    return gzipSync(Buffer.concat([head, json, padding, body, ...chunks]), {
      level: 9,
      mtime: 0,
    });
  }
  return { doc, view, attr, save };
}
function rename(i, n) {
  const knight = [4, 5, 13, 14, 15, 16].includes(i);
  if (knight)
    return n.replace(
      /^(Coxa|Canela|Pe|Braco|Antebraco|Mao|Asa)(-?1)$/,
      (_, b, s) => (b === "Mao" ? "Punho" : b) + (s === "-1" ? "D" : "E"),
    );
  if ([2, 7, 8, 17].includes(i)) {
    const base = n.replace(/^Haunch|^Hip/, "hip").replace(/^Fore/, "shoulder");
    if (/^(shin_)?(hip|shoulder)/.test(base))
      return base.replace(/(-?1)$/, (m) => (m === "-1" ? "_L" : "_R"));
    if (i === 2) return base;
    if (n === "Mandible") return "skull_jaw";
    return n.toLowerCase().replace(/^(wing|innerwing)(-?1)$/, "$1_$2");
  }
  if (i === 9)
    return n
      .replace(/^Garra/, "GarraBraco")
      .replace(/^Caveira(\d)$/, (_, s) => "Caveira" + (+s - 2));
  return n;
}
function retarget(i, anim, w) {
  const d = w.doc,
    joints = new Map(d.nodes.map((n, j) => [n.name, j]));
  d.animations = anim.doc.animations.map((a) => {
    const channels = [],
      samplers = [];
    for (const ch of a.channels) {
      const name = anim.doc.nodes[ch.target.node].name;
      const to = i === 7 && name === "neck" ? ["neck-1", "neck1"] : [name];
      for (const dst of to) {
        if (!joints.has(dst)) continue;
        const src = a.samplers[ch.sampler],
          q = Float32Array.from(anim.read(src.output));
        // A pose das esculturas já contém uma flexão, sobretudo das mãos que seguram armas.
        // Escalar o seno do meio-ângulo evita atravessar o corpo durante o ataque.
        let r = 1;
        if (/^(Braco|Antebraco|Punho|Espada|Asa)[DE]?$/.test(name)) r = 0.78;
        if (/^(skull|crater|furnace).*jaw$/.test(name)) r = 0.75;
        if (i === 3 && name.startsWith("Cauda")) r = 0.83;
        for (let k = 0; k < q.length; k += 4) {
          for (let b = 0; b < 3; b++) q[k + b] *= r;
          const len = Math.hypot(...q.subarray(k, k + 4));
          for (let b = 0; b < 4; b++) q[k + b] /= len;
        }
        channels.push({
          target: { node: joints.get(dst), path: "rotation" },
          sampler: samplers.length,
        });
        samplers.push({
          input: w.attr(anim.read(src.input), "SCALAR", true),
          output: w.attr(q, "VEC4"),
          interpolation: src.interpolation,
        });
      }
    }
    if (!channels.length) throw Error("Faltam os movimentos de " + i);
    return { name: a.name, channels, samplers };
  });
}
function decimate(g, portion) {
  const pos = g.POSITION,
    idx = g.index,
    n = idx.length / 3;
  const f = Math.min(1, Math.max(portion, 100 / n));
  const [indices] = opt.simplifyWithAttributes(
    idx,
    pos,
    3,
    g.NORMAL,
    3,
    [0.003, 0.003, 0.003],
    null,
    Math.floor(n * f) * 3,
    0.027,
    ["RegularizeLight"],
  );
  const [remap, count] = opt.compactMesh(indices);
  const r = { index: indices };
  for (const k in g) {
    if (k === "index") continue;
    const a = g[k],
      stride = (a.length * 3) / pos.length;
    const b = new a.constructor(count * stride);
    for (let j = 0; j < remap.length; j++) {
      const dest = remap[j];
      if (dest === 0xffffffff) continue;
      for (let c = 0; c < stride; c++) b[dest * stride + c] = a[j * stride + c];
    }
    r[k] = b;
  }
  return r;
}
function packed(w, groups) {
  let tris = 0;
  for (const [label, { material, parts }] of groups) {
    const n = parts.reduce((n, v) => n + v.POSITION.length / 3, 0),
      count = parts.reduce((n, v) => n + v.index.length, 0);
    const index = n > 65535 ? new Uint32Array(count) : new Uint16Array(count);
    let j = 0,
      base = 0;
    for (const p of parts) {
      for (const k of p.index) index[j++] = k + base;
      base += p.POSITION.length / 3;
    }
    tris += count / 3;
    const attributes = {};
    for (const k in parts[0]) {
      if (k === "index") continue;
      const stride = (parts[0][k].length * 3) / parts[0].POSITION.length;
      const uv = k === "TEXCOORD_0",
        unit = ["COLOR_0", "WEIGHTS_0"].includes(k),
        isJoint = k === "JOINTS_0";
      const arr = uv
        ? new Uint16Array(n * stride)
        : unit || isJoint
          ? new Uint8Array(n * stride)
          : new Float32Array(n * stride);
      let p = 0;
      const q = k === "POSITION" ? 16384 : k === "NORMAL" ? 512 : 2048;
      for (const part of parts)
        for (const x of part[k]) {
          arr[p++] =
            unit || uv
              ? Math.min(
                  uv ? 65535 : 255,
                  Math.max(0, Math.round(x * (uv ? 65535 : 255))),
                )
              : isJoint
                ? x
                : Math.round(x * q) / q;
        }
      attributes[k] = w.attr(arr, "VEC" + stride, k === "POSITION", unit || uv);
    }
    const primitive = {
      attributes,
      indices: w.attr(index, "SCALAR"),
      material,
    };
    const mesh =
      w.doc.meshes.push({ name: label, primitives: [primitive] }) - 1;
    const node =
      w.doc.nodes.push({
        mesh,
        name: label,
        ...(w.doc.skins ? { skin: 0 } : {}),
      }) - 1;
    w.doc.scenes[0].nodes.push(node);
  }
  return tris;
}
const manifest = {};
for (let i = 1; i <= 19; i++) {
  const id = String(i).padStart(2, "0"),
    file = fs
      .readdirSync(source)
      .find((f) => f.startsWith(id + "-") && f.endsWith(".glb"));
  const src = open(path.join(source, file)),
    d = src.doc,
    w = writer(),
    o = w.doc;
  const oldFile = fs
    .readdirSync(old)
    .find((f) => f.startsWith(id + "_") && f.endsWith(".glb.gz"));
  const name = oldFile
    ? oldFile.slice(0, -7)
    : id + "_" + (i === 18 ? "Canglong" : "Orvath");
  const groups = new Map(),
    giant = i >= 18;
  const input = d.meshes.reduce(
    (n, m) => n + src.read(m.primitives[0].indices).length / 3,
    0,
  );
  const portion = Math.min(0.78, (giant ? 60000 : 44000) / input);
  const skin = d.skins[0],
    m = src.read(skin.inverseBindMatrices);
  const parent = new Map();
  for (const k of skin.joints) {
    const node = d.nodes[k];
    for (const child of node.children || []) parent.set(child, k);
    if (!giant) o.nodes.push({ ...node, name: rename(i, node.name) });
  }
  if (!giant) {
    o.scenes[0].nodes.push(0);
    o.skins = [{ ...skin, inverseBindMatrices: w.attr(m, "MAT4") }];
    o.materials = d.materials;
    o.samplers = d.samplers;
    o.textures = d.textures;
    o.images = d.images.map((im) => ({
      ...im,
      bufferView: w.view(src.view(im.bufferView)),
    }));
    // Uma textura branca de 1 px evita trocar o shader para as emissões sem pintura.
    const plain =
      o.images.push({
        bufferView: w.view(
          Buffer.from(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=",
            "base64",
          ),
        ),
        mimeType: "image/png",
      }) - 1;
    const white = o.textures.push({ source: plain }) - 1;
    for (const mat of o.materials) {
      mat.pbrMetallicRoughness.baseColorTexture ??= { index: white };
      if (mat.name === "blade") mat.name = "edge";
    }
    retarget(i, open(path.join(old, oldFile)), w);
    o.scenes[0].extras = { remodelado: true };
  }
  const adapt = giant && prepareSpine(i, src);
  for (const mesh of d.meshes) {
    const p = mesh.primitives[0],
      attr = { index: Uint32Array.from(src.read(p.indices)) };
    for (const k in p.attributes) attr[k] = src.read(p.attributes[k]);
    const g = decimate(attr, portion);
    const bone = mesh.name.split("__")[0],
      mat = d.materials[p.material];
    if (giant) adapt(g, bone, mat);
    else {
      const j = g.JOINTS_0[0],
        par = parent.get(j);
      // Suavização local junto ao pivô. A ponta da arma e as placas rígidas não dobram.
      if (
        par !== undefined &&
        !/Espada|Cetro|Aureola|Escudo|Lanterna/.test(bone)
      ) {
        for (let a = 0; a < g.POSITION.length; a += 3) {
          const dist = Math.hypot(
            g.POSITION[a] + m[j * 16 + 12],
            g.POSITION[a + 1] + m[j * 16 + 13],
            g.POSITION[a + 2] + m[j * 16 + 14],
          );
          if (dist >= 0.115) continue;
          const q = (a / 3) * 4,
            weight = Math.round(108 * (1 - dist / 0.115) ** 2) / 255;
          g.JOINTS_0[q + 1] = par;
          g.WEIGHTS_0[q] = 1 - weight;
          g.WEIGHTS_0[q + 1] = weight;
        }
      }
    }
    const layer = /Cabeca|skull|Skull|Mascara|Rosto|Crater|Cranio|Olho/.test(
      bone,
    )
      ? "Face"
      : "Corpo";
    const label = giant ? "Espinha" : layer + "__" + mat.name;
    if (!groups.has(label))
      groups.set(label, {
        material: giant ? undefined : p.material,
        parts: [],
      });
    groups.get(label).parts.push(g);
  }
  const triangles = packed(w, groups),
    glb = w.save();
  const rev = createHash("sha256").update(glb).digest("hex").slice(0, 10);
  manifest[name] = name + "." + rev + ".bin";
  fs.writeFileSync(path.join(dst, manifest[name]), glb);
  console.log(
    name,
    input,
    "->",
    triangles,
    groups.size,
    "malhas",
    glb.length,
    "bytes",
  );
}
fs.writeFileSync(
  path.join(dst, "../../src/game/esculturas.ts"),
  "// Índice gerado por scripts/preparar-chefes.mjs. Use os hashes para revalidar só os modelos que mudaram.\nexport const esculturas: Record<string, string> = " +
    JSON.stringify(manifest, null, 2) +
    ";\n",
);
