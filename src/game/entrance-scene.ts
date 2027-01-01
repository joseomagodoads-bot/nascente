import * as T from "three";
import { loadBoss } from "./boss-model";
import { createGiant } from "./entrance-giants";
import { createRelics } from "./entrance-relics";
import { createSigns } from "./entrance-signs";
import { dressWorld } from "./entrance-world";
import type { Entrance } from "./entrance-list";

const { sin, cos, exp, PI } = Math;
const faceAdjust: Record<string, number> = {
  bossGelo: 0.23,
  bossVulcao: 0.15,
  secretoDemonio: 0.48,
  viuvaLago: 0.31,
  avo: 0.35,
  oleiro: 0.2,
  colecionador: 0.19,
  fornalha: 0.09,
  sacristao: 0.27,
  bossDeserto: 0.29,
  bossTrevas: 0.13,
};
const ease = T.MathUtils.smoothstep;
const pulse = (t: number, a: number, b: number, c: number) => ease(t, a, b) * (1 - ease(t, b, c));

function inscription(s: Entrance) {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 344;
  const c = canvas.getContext("2d")!;
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  const name = s.name.toLocaleUpperCase("pt-BR");
  c.letterSpacing = "16px";
  c.font = "142px Georgia, 'Times New Roman', serif";
  const a = Math.min(1, 1930 / c.measureText(name).width);
  c.font = 142 * a + "px Georgia, 'Times New Roman', serif";
  c.letterSpacing = 16 * a + "px";
  const brass = new T.Color(s.sun).lerp(new T.Color(0xffda89), 0.5);
  const muted = "#" + brass.getHexString();
  const lacquer = c.createLinearGradient(0, 75, 0, 199);
  lacquer.addColorStop(0, "#fffdee");
  lacquer.addColorStop(0.57, "#fff4db");
  lacquer.addColorStop(1, muted);
  c.shadowColor = "#000";
  c.shadowBlur = 16;
  c.shadowOffsetY = 4;
  c.fillStyle = lacquer;
  c.fillText(name, 1024, 196);
  c.fillText(name, 1024, 196);
  c.font = "500 53px Outfit, sans-serif";
  c.letterSpacing = "11px";
  const subtitle = s.epithet.toLocaleUpperCase("pt-BR");
  c.fillStyle = "#fff4d8";
  c.fillText(subtitle, 1024, 290);
  const width = c.measureText(subtitle).width;
  c.shadowBlur = 2;
  c.fillStyle = muted;
  for (const side of [-1, 1]) {
    const x = 1024 + side * (width / 2 + 51);
    c.fillRect(x, 274, side * 184, 2);
    c.save();
    c.translate(x, 275);
    c.rotate(PI / 4);
    c.fillRect(-6, -6, 12, 12);
    c.restore();
  }
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

// HDR pass, downsampled glow, cinematic contrast, light falloff and type.
const finish = `
varying vec2 uv0;
uniform sampler2D frame,printMap;
uniform float time,ratio,flash,grain;
uniform vec3 accent;
void main(){
  vec2 uv=uv0, p=uv-.5;
  float edge=dot(p,p);
  vec3 src=texture2D(frame,uv).rgb;
  vec3 halo=textureLod(frame,uv,3.).rgb*.56+textureLod(frame,uv,5.).rgb*.44;
  vec3 c=src+.22*max(halo-.14,vec3(0.))+.085*halo;
  c*=1.12-.98*edge;
  c+=flash*accent*.122;
  c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
  c=clamp(c,0.,1.);
  c=mix(vec3(.003,.006,.012),c,smoothstep(.0,.15,max(c.r,max(c.g,c.b))));
  c+=grain*(fract(sin(dot(uv*842.+fract(time),vec2(12.9898,78.233)))*43758.545)-.5)*.014;
  float title=smoothstep(7.05,7.57,time);
  float w=min(.93,1.18/ratio)*(1.+.056*smoothstep(7.,9.8,time));
  vec2 textUv=vec2(p.x/w,(uv.y-.188)/(w*ratio*.168))+vec2(.5);
  c*=1.-.8*title*(1.-smoothstep(.1,.38,uv.y));
  if(title>0.&&min(textUv.x,textUv.y)>0.&&max(textUv.x,textUv.y)<1.){
    vec4 ink=texture2D(printMap,textUv);
    c=mix(c,ink.rgb,ink.a*title);
  }
  float fade=smoothstep(0.,.28,time)*(1.-smoothstep(9.42,9.98,time));
  if(ratio>1.24 && abs(p.y)>.452)fade=0.;
  gl_FragColor=vec4(max(vec3(0.),c*fade),1.);
  #include <colorspace_fragment>
}`;

function release(group: T.Group) {
  const materials = new Set<T.Material>(),
    geometries = new Set<T.BufferGeometry>();
  group.traverse((o) => {
    if (
      o instanceof T.Mesh ||
      o instanceof T.Line ||
      o instanceof T.Points ||
      o instanceof T.Sprite
    ) {
      if (Array.isArray(o.material)) o.material.forEach((m) => materials.add(m));
      else materials.add(o.material);
      if (!(o instanceof T.Sprite)) geometries.add(o.geometry);
      if (o instanceof T.InstancedMesh) o.dispose();
    }
  });
  for (const geo of geometries) geo.dispose();
  for (const mat of materials) {
    if ("map" in mat && mat.map instanceof T.Texture) mat.map.dispose();
    mat.dispose();
  }
  group.clear();
}

async function summon(s: Entrance, low: boolean) {
  const face = new T.Vector3(0, s.y, s.z);
  if (s.id === "tempest" || s.id === "orvath") {
    const monster = await createGiant(s.id, low);
    return { ...monster, face };
  }
  const body = await loadBoss(s.id);
  const group = body.group;
  group.scale.setScalar(3.6 / body.height);
  body.surfaces((mat) => {
    mat.metalness = Math.min(0.65, mat.metalness);
    mat.roughness = Math.max(0.34, mat.roughness);
  });
  const bone = group.getObjectByName(s.bone);
  const pos = new T.Vector3(),
    glow = new T.Color(0x000000);
  const wings = group
    .getObjectsByProperty("isBone", true)
    .filter((b) => /^Asa\d_/.test(b.name))
    .map((b) => ({ b, q: b.quaternion.clone() }));
  return {
    group,
    face,
    dispose: body.dispose,
    update(t: number, dt: number) {
      const incoming = 1 - ease(t, 0, 2.05),
        shock = pulse(t, 1.7, 2.05, 2.85);
      const leap = pulse(t, 5.38, 6.15, 7.42),
        hover = 0.085 * sin(t * 2.2);
      const strike =
        t < 3.35
          ? ease(t, 0.97, 3.26)
          : t < 5.75
            ? ease(t, 4.82, 5.75) * 0.23
            : t < 6.15
              ? 0.23 + 0.24 * ease(t, 5.75, 6.15)
              : 0.47 + 0.53 * ease(t, 6.15, 7.98);
      let y = 0,
        z = 0,
        x = 0,
        yaw = 0.3 * s.yaw * incoming,
        pitch = 0.09 * shock,
        step = 0;
      switch (s.arrival) {
        case "dive":
          y = 2.24 * incoming + 0.29 + hover - 0.24 * shock + 0.19 * leap;
          z = -1.34 * incoming + 0.26 * leap;
          pitch += incoming * 0.35 - 0.09 * pulse(t, 4.25, 5.6, 6.15);
          break;
        case "crawl":
          z = -3.1 * incoming + 0.16 * leap;
          x = s.yaw * incoming * 1.25;
          pitch += 0.19 * incoming;
          step = incoming * 3.7;
          break;
        case "stalk":
          x = -s.yaw * incoming * 1.8;
          z = -incoming * 1.48;
          step = incoming * 2.94;
          yaw += s.yaw * 0.31 * incoming;
          break;
        case "step":
          z = -2.42 * incoming;
          step = 3 * incoming;
          yaw += 0.19 * incoming;
          break;
        case "levitate":
          y = -2.51 * incoming + 0.21 + hover - 0.16 * shock + 0.42 * leap;
          yaw += incoming * 1.45;
          z = 0.19 * leap;
          break;
        case "breach":
          y = -1.9 * incoming + 0.41 * pulse(t, 0.51, 1.55, 2.05);
          pitch += -0.22 * incoming;
          z = -incoming * 1.54 + 0.17 * leap;
          break;
        case "rise":
          y = -2.02 * incoming;
          z = -0.84 * incoming;
          pitch += 0.3 * incoming;
          yaw -= 0.66 * incoming;
          break;
      }
      group.position.set(x, y, z);
      group.rotation.set(
        pitch,
        yaw + 0.06 * sin(1.82 * t) - 0.19 * pulse(t, 3.35, 4.64, 6.1) * s.yaw,
        0,
        "YXZ",
      );
      for (const w of wings) w.b.quaternion.copy(w.q);
      body.animate(dt, strike === 0 || strike === 1 ? null : strike, step);
      for (const w of wings) {
        w.q.copy(w.b.quaternion);
        const direction = w.b.name.endsWith("D") ? 1 : -1;
        const n = +w.b.name[3];
        w.b.rotateY(direction * (0.45 * incoming + 0.24 * sin(t * 4.1 - n * 0.6) - 0.41 * leap));
        w.b.rotateZ(direction * (0.19 * sin(t * 3 - n * 0.8) + 0.29 * leap - 0.18 * shock));
      }
      body.light(glow, 1.06 + 0.38 * leap + 0.17 * sin(3 * t));
      face.set(0, s.y, s.z).applyQuaternion(group.quaternion).add(group.position);
      if (bone) {
        bone.getWorldPosition(pos);
        if (pos.distanceTo(face) < 1.24) face.lerp(pos, 0.45);
      }
    },
  };
}

export async function createEntrance(
  renderer: T.WebGLRenderer,
  s: Entrance,
  low: boolean,
  steady = false,
) {
  const model = await summon(s, low);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(36, 1, 0.04, 100);
  const root = new T.Group();
  scene.add(root, model.group);
  // The world replaces the shared fog shader and expects fogNear and fogFar.
  scene.fog = new T.Fog(new T.Color(s.sky).lerp(new T.Color(s.sun), 0.16), 0, 33.6);
  const set = dressWorld(root, s, low);
  const prop = /^(boss|secreto)/.test(s.id)
    ? createSigns(root, s.id, s.sun, low)
    : createRelics(root, s.id, s.sun, low);
  const hdr = renderer.extensions.has("EXT_color_buffer_float") && !low;
  const target = new T.WebGLRenderTarget(1, 1, {
    type: hdr ? T.HalfFloatType : T.UnsignedByteType,
    generateMipmaps: true,
    minFilter: T.LinearMipMapLinearFilter,
  });
  const label = inscription(s);
  const uniforms = {
    frame: { value: target.texture },
    printMap: { value: label },
    time: { value: 0 },
    ratio: { value: 1 },
    flash: { value: 0 },
    grain: { value: low ? 0 : 1 },
    accent: { value: new T.Color(s.sun) },
  };
  const film = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      depthWrite: false,
      depthTest: false,
      vertexShader: "varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: finish,
    }),
  );
  film.frustumCulled = false;
  const screen = new T.Scene();
  screen.add(film);
  const size = new T.Vector2(),
    focus = new T.Vector3();
  let last = 0;
  function draw(t: number) {
    renderer.getDrawingBufferSize(size);
    const ratio = (uniforms.ratio.value = camera.aspect = size.width / Math.max(1, size.height));
    const scale = Math.min(
      1,
      Math.sqrt((low ? 520000 : 2400000) / Math.max(1, size.width * size.height)),
    );
    target.setSize(
      Math.max(1, Math.round(size.width * scale)),
      Math.max(1, Math.round(size.height * scale)),
    );
    const dt = Math.max(0, t - last);
    last = t;
    const impact = exp(-Math.abs(t - 2.05) * 8),
      flare = exp(-Math.abs(t - 6.15) * 6);
    const flash = (impact + 0.78 * flare) * (steady ? 0.19 : 1);
    model.update(t, dt);
    set.animate(t, flash);
    prop(t);
    const dir = Math.sign(s.yaw);
    const portrait = Math.max(1, 0.98 / ratio);
    let angle = 0,
      roll = 0,
      vertical = 0,
      height = 0;
    camera.fov = 36;
    focus.set(0, 1.56, 0);
    if (steady) {
      height = s.size * Math.max(1, (s.bone ? 0.82 : 1.21) / ratio);
      vertical = 1.48;
      angle = s.yaw * 0.12;
    } else if (t < 1.5) {
      const v = t / 1.5;
      angle = s.yaw * (1.14 - 0.79 * v);
      roll = -dir * (1 - v) * 0.084;
      height = (5.86 - v * 1.27) * Math.min(portrait, 1.32);
      focus.set(
        model.group.position.x * 0.65,
        1.88 + model.group.position.y * 0.92,
        model.group.position.z * 0.72,
      );
      if (s.id === "tempest") focus.set(-1.7 * (1 - v), 2.47, -1.2);
      if (s.id === "orvath") focus.set(0, 1.52, 0);
      vertical = 0.58 + 1.38 * v + (s.arrival === "dive" ? 0.55 : 0);
    } else if (t < 3.35) {
      const v = (t - 1.5) / 1.85;
      angle = dir * (0.29 - v * 0.48);
      roll = dir * (0.087 - 0.14 * v);
      const zoom = ease(t, 1.5, 2.04),
        rebound = ease(t, 2.04, 3.35);
      focus.set(0, 1.24 - 0.47 * zoom + 0.43 * rebound, 1.65);
      height = (2.66 - 0.63 * zoom + 1.53 * rebound) * Math.min(portrait, 1.41);
      vertical = 0.54 + 0.18 * zoom + 0.12 * rebound;
      camera.fov = 43;
    } else if (t < 5.75) {
      const u = (t - 3.35) / 2.4;
      angle = s.yaw * (0.75 - 0.94 * u);
      roll = -dir * 0.042 * cos(u * PI);
      height = (2.06 - 0.65 * u) * Math.min(portrait, 1.36);
      if (s.id === "bossPantano" || s.id === "avo" || s.id === "bossDeserto") height *= 1.22;
      focus.copy(model.face);
      focus.y += (faceAdjust[s.id] || 0) - 0.12 * (1 - u);
      vertical = focus.y - 0.46 + 0.29 * u;
      camera.fov = 30;
    } else {
      const v = ease(t, 5.75, 6.22),
        pull = 1 - (1 - Math.min(1, (t - 5.75) / 4.25)) ** 2;
      angle = dir * (0.296 - 0.22 * pull - 0.115 * v);
      height =
        (s.size - 1.45 + 0.73 * v + 0.91 * pull) * Math.max(1, (s.bone ? 0.82 : 1.21) / ratio);
      focus.set(0, 2.02 - 0.47 * pull + 0.46 * (1 - v), 0.12);
      vertical = 0.68 + 0.59 * pull;
      if (s.id === "bossSagrado") focus.y += 0.19;
      roll = dir * 0.045 * (1 - v);
    }
    const dist = height / (2 * Math.tan((camera.fov * PI) / 360));
    const shake = steady ? 0 : flash * 0.055;
    camera.position.set(
      focus.x + sin(angle) * dist + shake * sin(151 * t),
      vertical + shake * cos(111 * t),
      focus.z + cos(angle) * dist,
    );
    camera.lookAt(focus);
    camera.rotateZ(roll + shake * sin(t * 93) * 0.19);
    camera.updateProjectionMatrix();
    uniforms.time.value = t;
    uniforms.flash.value = flash;
    const prev = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
    } finally {
      renderer.setRenderTarget(prev);
    }
    renderer.render(screen, camera);
  }
  return {
    draw,
    dispose() {
      model.dispose();
      set.dispose();
      release(root);
      target.dispose();
      label.dispose();
      film.geometry.dispose();
      film.material.dispose();
      scene.clear();
      screen.clear();
    },
  };
}
