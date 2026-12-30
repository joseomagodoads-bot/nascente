import * as THREE from "three";
import { microstructure } from "./mob-relief";
import type { Look } from "./monster-kit";

// Each station specifies centre, width and depth (both are radii). Follow the
// tangent without turning the cross-section inside out at the tip of a claw.
export type Ring = [number, number, number, number, number?];
export function sweep(path: Ring[], sides: number, axis: 0 | 1 | 2 = 0, flute = 0) {
  const points: number[] = [],
    triangles: number[] = [];
  const u = new THREE.Vector3().setComponent(axis, 1),
    v = new THREE.Vector3();
  const t = new THREE.Vector3(),
    n = path.length;
  for (let i = 0; i < n; i++) {
    const [x, y, z, r, b = r] = path[i],
      a = path[Math.max(0, i - 1)],
      c = path[Math.min(i + 1, n - 1)];
    t.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize();
    if (Math.abs(u.dot(t)) > 0.98) u.set(0, 0, 0).setComponent(Math.abs(t.y) < 0.9 ? 1 : 2, 1);
    v.crossVectors(t, u).normalize();
    u.crossVectors(v, t).normalize();
    for (let j = 0; j < sides; j++) {
      const angle = (j * 2 * Math.PI) / sides;
      const l = 1 + flute * (j % 2 ? 1 : -1);
      const cos = l * Math.cos(angle) * r,
        sin = l * Math.sin(angle) * b;
      points.push(x + u.x * cos + v.x * sin, y + u.y * cos + v.y * sin, z + u.z * cos + v.z * sin);
      if (i) {
        const left = (i - 1) * sides + j,
          right = (i - 1) * sides + ((j + 1) % sides);
        triangles.push(left, right, left + sides, left + sides, right, right + sides);
      }
    }
  }
  const last = (n - 1) * sides;
  for (let j = 1; j < sides - 1; j++) triangles.push(0, j + 1, j, last, last + j, last + j + 1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geo.setIndex(triangles);
  geo.computeVertexNormals();
  return geo;
}

// One continuous, scalloped sheet sharing the elbow's local frame. The sheet
// folds across the wrist, even when the distal joint beats out of phase.
export function patagium(side: number, h: number, rough: boolean) {
  const p: number[] = [],
    tri: number[] = [];
  const cols = rough ? 12 : 36,
    rows = rough ? 3 : 7;
  for (let i = 0; i <= cols; i++) {
    const t = i / cols,
      towardTip = 2 * t - 1;
    const chord = (0.6 + 0.48 * Math.sin(t * Math.PI)) * (1 - Math.pow(t, 6)) + 0.018;
    const rib = Math.abs(Math.sin(6 * t * Math.PI));
    for (let j = 0; j <= rows; j++) {
      const u = j / rows,
        billow = chord * Math.sin(Math.PI * u);
      p.push(
        side * h * towardTip,
        h * billow * (0.07 + 0.075 * rib),
        -h * u * chord * (1 - 0.16 * rib * u),
      );
      if (i && j) {
        const k = i * (rows + 1) + j,
          r = k - rows - 1;
        const idx = [r - 1, k - 1, k, r - 1, k, r];
        if (side < 0) idx.reverse();
        tri.push(...idx);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(tri);
  g.computeVertexNormals();
  return g;
}

// Cubic midpoint limited to the neighbouring anatomical stations. The limits
// keep calluses and points in place, even where a thin tendon joins a muscle.
export function roundedPath(path: Ring[]): Ring[] {
  const out: Ring[] = [];
  for (let i = 1; i < path.length; i++) {
    const a = path[Math.max(i - 2, 0)],
      b = path[i - 1],
      c = path[i],
      d = path[Math.min(i + 1, path.length - 1)];
    out.push(b);
    if (Math.abs(b[0] - c[0]) + Math.abs(b[1] - c[1]) + Math.abs(b[2] - c[2]) < 0.032) continue;
    const mid: Ring = [0, 0, 0, 0, 0];
    for (let j = 0; j < 5; j++) {
      const x = b[j] ?? b[3],
        y = c[j] ?? c[3],
        h = (x + y) * 0.5;
      const curve = (x - (a[j] ?? a[3]) + (y - (d[j] ?? d[3]))) * 0.0625;
      const lim = 0.33 * Math.abs(y - x) + Math.min(b[3], c[3]) * 0.033;
      mid[j] = h + Math.max(-lim, Math.min(lim, curve));
    }
    out.push(mid);
  }
  out.push(path[path.length - 1]);
  return out;
}

export function creatureSurface(
  mat: THREE.MeshLambertMaterial,
  look: Look,
  detail: { value: number },
) {
  const sheen = look.a === "alma" || look.a === "genio" || look.a === "nucleo";
  const tissue = { value: microstructure() };
  const tint = new THREE.Color(look.g);
  const glow = { value: sheen ? 0.21 : look.fire || look.magma ? 0.08 : 0 };
  const resting = glow.value;
  const prior = mat.onBeforeCompile.bind(mat);
  mat.customProgramCacheKey = () => "nascente-tissues-3";
  mat.onBeforeCompile = (sh, renderer) => {
    prior(sh, renderer);
    sh.uniforms.uTissue = tissue;
    sh.uniforms.uAccent = { value: tint };
    sh.uniforms.uSheen = glow;
    sh.uniforms.uNearBody = detail;
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
   attribute vec4 tissue;
   varying vec3 vStation;
   varying vec3 vGrainAxis;
   varying vec4 vTissue;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
    vStation=position;
    vGrainAxis=normal;
    vTissue=vec4(tissue.r*255.,tissue.gba);`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
   varying vec3 vStation;
   varying vec3 vGrainAxis;
   varying vec4 vTissue;
   uniform sampler2D uTissue;
   uniform vec3 uAccent;
   uniform float uSheen;
   uniform float uNearBody;
  `,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
    vec3 eyeDir=normalize(vViewPosition);
    float formGrain=.5;
    if(uNearBody>.5){
     vec3 weights=vGrainAxis*vGrainAxis;weights*=weights;
     weights/=max(.0001,dot(weights,vec3(1.)));
     vec3 coord=vStation*2.25;
     vec4 fibers=texture2D(uTissue,coord.zy)*weights.x+texture2D(uTissue,coord.xz+vec2(.17,.32))*weights.y+texture2D(uTissue,coord.xy)*weights.z;
     vec4 pick=clamp(1.-abs(vec4(0.,1.,2.,3.)-vTissue.x),0.,1.);
     formGrain=dot(fibers,pick);
     float macro=texture2D(uTissue,vec2(vStation.x+.6*vStation.z,vStation.y-.55*vStation.z)*.88).r;
     float d=(formGrain-.5)*vTissue.y;
     float fold=(macro-.5);
     vec3 variation=vec3(1.)+d*.99+fold*vec3(.72,.85,.98);
     diffuseColor.rgb*=variation;
     float heightField=d*.0067 + fold*.0021;
     vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
     vec3 ax=cross(dy,normal),ay=cross(normal,dx);
     float det=dot(dx,ax);
     vec3 relief=ax*dFdx(heightField)+ay*dFdy(heightField);
     normal=normalize(normal-relief*sign(det)/max(abs(det),1.e-9));
    }
    float grazing=pow(1.-clamp(dot(eyeDir,normal),0.,1.),4.);
    totalEmissiveRadiance+=uAccent*grazing*uSheen;
  `,
      )
      .replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
    // Derive highlights from the scene irradiance. A cave remains dark when
    // no light reaches it. The boss, player and world shaders are untouched.
    #if NUM_DIR_LIGHTS > 0
     if(uNearBody>.5){
      vec3 sun=directionalLights[0].direction;
      float shine=clamp(vTissue.z+(formGrain-.5)*.25,0.,1.);
      float exponent=12.+shine*shine*132.;
      float highlight=pow(saturate(dot(normal,normalize(sun+eyeDir))),exponent);
      vec3 incoming=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse;
      vec3 energy=min(vec3(1.),.14*directionalLights[0].color+incoming*.53);
      reflectedLight.directSpecular=energy*(highlight*(.42+shine*1.9)+.17*grazing)*vTissue.w;
     }
    #endif
  `,
      )
      .replace(
        "reflectedLight.indirectDiffuse + totalEmissiveRadiance",
        "reflectedLight.indirectDiffuse + reflectedLight.directSpecular + totalEmissiveRadiance",
      );
  };
  return (power: number) => {
    glow.value = resting + power;
  };
}
