import * as THREE from "three";
import { ORE_LAYERS, TEX } from "./blocks";
import { FRACTURE_TIME } from "./fracture-shader";
import type { Mesh } from "./mesher";

const protectedLayers = new Set<number>([...ORE_LAYERS, TEX.lava, TEX.water, TEX.cap]);

/** A lasca reutiliza os vértices e as normais do próprio terreno. Só os
 * índices mudam. A face sólida por baixo continua recebendo luz e sombra. */
export function looseTriangles(parent: THREE.Mesh, m: Mesh, data: Uint8Array, material: THREE.ShaderMaterial) {
  const indices: number[] = [];
  for (let i = 0, v = 0; i + 5 < m.idx.length; i += 6, v += 16) {
    if (!data[v] || data[v + 1] % 3 !== 0 || protectedLayers.has(m.ext[v + 3])) continue;
    const k = i + (data[v + 1] & 1 ? 3 : 0);
    indices.push(m.idx[k], m.idx[k + 1], m.idx[k + 2]);
  }
  if (!indices.length) return;
  const geo = new THREE.BufferGeometry();
  for (const key of ["position", "normal", "aFault"]) geo.setAttribute(key, parent.geometry.getAttribute(key));
  geo.setIndex(indices);
  geo.boundingSphere = parent.geometry.boundingSphere;
  const part = new THREE.Mesh(geo, material);
  part.name = "Triângulos soltos";
  part.matrixAutoUpdate = false;
  part.renderOrder = 2;
  parent.add(part);
  parent.geometry.addEventListener("dispose", () => geo.dispose());
}

export function peelMaterial(clock: { value: THREE.Vector4 }) {
  return new THREE.ShaderMaterial({
    uniforms: { uFracture: clock },
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    vertexShader: /* glsl */ `
      ${FRACTURE_TIME}
      attribute vec4 aFault;
      varying vec3 bary;
      flat varying vec2 signalPair;
      void main() {
        vFault = aFault;
        vec2 phase = breakPhase(aFault);
        vec3 at = modelMatrix[3].xyz + position;
        float fade = 1.-smoothstep(14.,29.,distance(cameraPosition,at));
        signalPair = phase * fade;
        if (phase.x <= .001) {
          gl_Position = vec4(2.,2.,2.,1.);
          return;
        }
        // As diagonais da malha começam no canto 0 ou 1, conforme a oclusão.
        int corner = (gl_VertexID + 4 - int(aFault.w)) & 3;
        bary = corner == 0 ? vec3(1.,0.,0.) : corner == 2 ? vec3(0.,1.,0.) : vec3(0.,0.,1.);
        vec3 tangent = abs(normal.y) > .5 ? vec3(1.,0.,0.) : vec3(normal.z,0.,-normal.x);
        float pull = phase.x * (.19 + .28*aFault.x);
        float jolt = phase.y * (fract(floor(uFracture.x*17.)*.618+aFault.y)-.5);
        vec3 shift = normal * pull * (.3 + bary.z + .41*bary.x);
        shift += tangent * (.36*jolt + pull*(aFault.y-.5));
        shift.y += pull * (.15 + .44 * bary.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position + shift,1.);
      }`,
    fragmentShader: /* glsl */ `
      flat varying vec4 vFault;
      flat varying vec2 signalPair;
      varying vec3 bary;
      void main() {
        vec3 pixels = bary / max(fwidth(bary),vec3(.0001));
        float edge = min(min(pixels.x,pixels.y),pixels.z);
        float ink = 1.-smoothstep(.2,1.38,edge);
        float knot = 1.-smoothstep(1.4,2.5,min(max(pixels.x,pixels.y),min(max(pixels.z,pixels.y),max(pixels.x,pixels.z))));
        float band = step(.83,fract(bary.y*8.+vFault.y+signalPair.y*2.));
        vec3 tint = mix(vec3(.35,.87,1.),vec3(.97,.44,.71),step(.61,vFault.y));
        vec3 color = mix(vec3(.13,.1,.24)+tint*.2,tint,ink);
        gl_FragColor = vec4(color+knot*.33,signalPair.x*(.26 + ink*.58 + band*signalPair.y*.16));
      }`,
  });
}
