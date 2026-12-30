import * as THREE from "three";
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

// Bind-space coordinates are stable through locomotion. Filter the fine
// fur/stone pattern out in the distance and leave the existing damage flash.
export function creatureSurface(mat: THREE.MeshLambertMaterial, look: Look) {
  const silk = look.a === "alma" || look.a === "genio" || look.a === "nucleo";
  const wet = look.a === "fungo" || look.a === "gosma" || look.a === "olho" || look.a === "sapo";
  const plate =
    look.plate ||
    look.rock ||
    look.a === "sineiroOco" ||
    look.a === "inseto" ||
    look.a === "veio" ||
    look.a === "aranha" ||
    look.a === "lacraia";
  const tufts =
    look.fur || look.a === "mariposaLuto" || (look.a === "fera" && !look.low) || look.a === "ave";
  const profile = new THREE.Vector4(
    tufts ? 4.8 : look.a === "arvore" ? 3 : 1,
    wet ? 0.36 : plate ? 0.17 : silk ? 0.27 : 0.055,
    silk ? 0.38 : look.magma || look.fire ? 0.17 : 0.013,
    0,
  );
  const tint = new THREE.Color(look.g);
  const prior = mat.onBeforeCompile.bind(mat);
  mat.customProgramCacheKey = () => "cria-organica-2";
  mat.onBeforeCompile = (sh, renderer) => {
    prior(sh, renderer);
    sh.uniforms.uCreature = { value: profile };
    sh.uniforms.uIridescence = { value: tint };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vHide;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvHide=position;");
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
      varying vec3 vHide;
      uniform vec4 uCreature;
      uniform vec3 uIridescence;
    `,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
      vec3 grainAt = vec3(vHide.x, vHide.y / uCreature.x, vHide.z) * vec3(280.,109.,197.);
      grainAt.x += sin(17.*vHide.z+4.*vHide.y)*2.1+sin(57.*vHide.y)*.73;
      grainAt.z += cos(32.*vHide.x-19.*vHide.y)*3.2;
      float resolved = 1. - smoothstep(.7, 4., length(fwidth(grainAt)));
      float grooves = sin(grainAt.x+grainAt.z+2.4*sin(grainAt.y*.76));
      float grain = sin(dot(grainAt,vec3(.48,.75,.37))+grooves);
      // Broad mottling remains visible after the fine coat is filtered away.
      vec3 field = vHide * vec3(21., 14./uCreature.x, 18.);
      float mottling = sin(field.x + 2.0*cos(field.z)) * cos(field.y + sin(field.x+field.z));
      float worn = (1. - smoothstep(.38, 1.7, length(fwidth(field)))) * mottling;
      diffuseColor.rgb *= 1. + worn*.13 + resolved*(grooves*.049+grain*.077);
      // Relief follows the deformed surface, including when the camera rolls.
      vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
      vec3 ax = cross(dy,normal), ay = cross(normal,dx);
      float det = dot(dx,ax);
      float heightField = .00027*(grooves*.6+grain*.5) + .0014*mottling;
      vec3 relief = ax*dFdx(heightField)+ay*dFdy(heightField);
      normal = normalize(normal - resolved * relief * sign(det) / max(abs(det), 1.e-8));
      vec3 toEye = normalize(vViewPosition);
      float fresnel = pow(1.-clamp(abs(dot(toEye,normal)),0.,1.),3.);
      float sparkle = pow(max(dot(normal,normalize(toEye+vec3(-.45,.85,.32))),0.),27.);
      totalEmissiveRadiance += uIridescence * fresnel * (uCreature.z+uCreature.w);
      totalEmissiveRadiance += diffuseColor.rgb * (.064 + .16*fresnel);
      totalEmissiveRadiance += vec3(.86,.94,1.) * sparkle * uCreature.y * (.91+.09*grain*resolved);
    `,
      );
  };
  return (power: number) => {
    profile.w = power;
  };
}
