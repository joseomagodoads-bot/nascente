import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gunzipSync } from "three/addons/libs/fflate.module.js";
import { esculturas } from "./esculturas.ts";
import { readBytes } from "./bytes.ts";

// O esqueleto e o shader pertencem ao encontro, a escultura fornece só a pele.
// Os construtores continuam síncronos, inclusive sem WebGL/rede nos testes.
export async function dressGiant(
  mesh: T.SkinnedMesh<T.BufferGeometry, T.ShaderMaterial>,
  key: "18_Canglong" | "19_Orvath",
  activate: () => void,
) {
  const offline = (globalThis as typeof globalThis & { nascenteGiants?: Record<string, string> }).nascenteGiants?.[key];
  if (!offline && (typeof location === "undefined" || !/^https?:$/.test(location.protocol))) return;
  const controller = new AbortController();
  const stop = () => controller.abort();
  const timer = setTimeout(stop, 6000);
  const { material } = mesh;
  material.addEventListener("dispose", stop);
  let geometry: T.BufferGeometry | undefined;
  try {
    let bytes: Uint8Array<ArrayBuffer>;
    if (offline) bytes = await readBytes(offline, key);
    else {
      const r = await fetch("/modelos/" + esculturas[key], { signal: controller.signal });
      if (!r.ok || r.headers.get("content-type")?.includes("text/html")) throw Error(key);
      bytes = new Uint8Array(await r.arrayBuffer());
    }
    const data =
      bytes[0] === 31 && bytes[1] === 139 ? gunzipSync(bytes) : bytes;
    const gltf = await new GLTFLoader().parseAsync(
      data.buffer as ArrayBuffer,
      "",
    );
    const skin = gltf.scene.children[0] as T.Mesh<T.BufferGeometry, T.Material>;
    geometry = skin.geometry;
    skin.material.dispose();
    const a = geometry.attributes;
    if (controller.signal.aborted) return;
    if (
      !geometry.index ||
      !a._surf ||
      !a.skinIndex ||
      !a.skinWeight ||
      !a.color
    )
      throw Error("Pele incompleta");
    geometry.setAttribute("surf", a._surf);
    geometry.deleteAttribute("_surf");
    geometry.name = key;
    geometry.setDrawRange(0, geometry.index.count);
    mesh.geometry.dispose();
    mesh.geometry = geometry;
    geometry = undefined;
    // Escamas, membranas e franjas têm faces visíveis pelos dois lados.
    material.side = T.DoubleSide;
    material.forceSinglePass = true;
    material.needsUpdate = true;
    activate();
  } catch (err) {
    if (!controller.signal.aborted)
      console.warn("Usando a pele alternativa de " + key, err);
  } finally {
    geometry?.dispose();
    clearTimeout(timer);
    material.removeEventListener("dispose", stop);
  }
}
