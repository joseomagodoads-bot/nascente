import * as T from "three";
import type { Entrance } from "./entrance-list";

const { sin, cos, PI } = Math;
function random(seed: number) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}

// Tile of turbulence with independent channels for clouds, stone and water.
let atlas: Uint8Array<ArrayBuffer> | undefined;
function turbulence() {
  const n = 512;
  if (!atlas) {
    const rand = random(872),
      a = new Uint8Array(n * n * 4);
    const mix = (a: number, b: number, t: number) => a + (b - a) * t;
    const ease = (x: number) => x * x * (3 - 2 * x);
    const field = new Float32Array(n * n);
    for (let g = 4; g <= n; g *= 2) {
      const v = Float32Array.from({ length: g * g }, () => rand() - 0.5);
      const at = (x: number, y: number) => v[(x % g) + (y % g) * g];
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const i = y * n + x,
            sx = (x * g) / n,
            sy = (y * g) / n,
            u = sx | 0,
            w = sy | 0,
            t = ease(sx - u);
          const noise = mix(
            mix(at(u, w), at(u + 1, w), t),
            mix(at(u, w + 1), at(u + 1, w + 1), t),
            ease(sy - w),
          );
          field[i] += noise * Math.pow(4 / g, 0.64);
          if (g === 16) a[i * 4 + 1] = 128 + noise * 240;
          if (g === 128) a[i * 4 + 2] = 128 + noise * 240;
        }
    }
    for (let i = 0; i < field.length; i++) {
      a[i * 4] = T.MathUtils.clamp(128 + field[i] * 165, 0, 255);
      a[i * 4 + 3] = 255;
    }
    atlas = a;
  }
  const tex = new T.DataTexture(atlas, n, n);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

const vertex = `
varying vec3 v;
void main(){
 vec4 p=modelMatrix*vec4(position,1.);
 v=p.xyz;
 gl_Position=projectionMatrix*viewMatrix*p;
}`;
const header = `
varying vec3 v;
uniform sampler2D noiseMap;
uniform float time,flash,wet,rift,offset;
uniform vec3 sun,sky;
float cloud(vec2 q){
  vec3 f=texture2D(noiseMap,q).rgb;
  float n=texture2D(noiseMap,q*2.6+vec2(f.r*.19,time*.001)).r;
  return f.r*.68+n*.32+.068*(f.b-.5);
}`;
const skyFrag =
  header +
  `
void main(){
 vec3 p=normalize(v-cameraPosition);
 vec2 q=p.xy/(.73-p.z*.27);
 vec2 uv=q*vec2(.67,.94)+vec2(offset+time*.006,offset*.3);
 vec2 ds=q-vec2(.045,.316);
 float d=length(ds);
 float phi=atan(ds.y,ds.x);
 float beams=texture2D(noiseMap,vec2(phi*.32,.45+.004*time)).g;
 beams=beams*.76+.24*texture2D(noiseMap,vec2(phi*.72,.54+.01*time)).g;
 float c=cloud(uv);
 float body=smoothstep(.28,.69,c+min(.12,d*.12)-.16*exp(-d*4.));
 float lum=exp(-d*2.6)*(.42+beams*.83);
 vec3 silver=mix(sun,vec3(1.),.18);
 vec3 col=sky*(.48+1.65*(1.-body))+silver*(.024+lum*(.17+1.18*pow(1.-body,2.)));
 float horizon=exp(-abs(q.y+.04)*6.);
 col+=horizon*(sky*1.7+silver*.25);
 col+=silver*(lum*.38+smoothstep(.45,.56,c)*(1.-smoothstep(.56,.7,c))*lum*.26);
 if (rift>0.5){
   col+=sun*(.04/max(.008,abs(d-.136)))*(.7+beams*.4);
   col=mix(sky*.09,col,smoothstep(.128,.137,d));
 } else {
   col+=silver*pow(1.-clamp(d*2.6,0.,1.),6.)*3.1*(1.-body);
 }
 col*=.77+flash*.5;
 gl_FragColor=vec4(col,1.);
}`;
const groundFrag =
  header +
  `
void main(){
 vec2 uv=v.xz;
 float z=length(v-cameraPosition);
 vec2 d=uv-vec2(0.,1.65);
 float r=length(d);
 vec3 rock=texture2D(noiseMap,uv*.118).rgb;
 float rip=texture2D(noiseMap,uv*vec2(.062,.45)+vec2(0.,time*.045)).g;
 vec2 w=uv*vec2(.82,1.85)+vec2(rock.b*.034+rock.r*.07);
 w.x+=.5*mod(floor(w.y),2.);
 vec2 grid=min(fract(w),1.-fract(w));
 float edge=min(grid.x,.56*grid.y);
 float wave=time-2.05;
 float ring=exp(-abs(r-5.*wave)*5.)*step(0.,wave);
 float scorch=exp(-abs(r-(time-6.15)*6.)*6.);
 float crack=smoothstep(.0,.011,edge);
 float grain=texture2D(noiseMap,uv*.84).b;
 float wetNoise=rock.g*.4+rip*.6;
 float facing=mix(rock.r*.32+rock.b*.44+grain*.24,wetNoise,wet);
 float path=exp(-abs(uv.x+.42*(facing-.5)+.28*sin(uv.y*3.))*.97);
 float luster=pow(smoothstep(.22,.91,facing),2.)*path;
 vec3 col=sky*(.29+.81*facing)+sun*.036;
 col+=mix(sun,vec3(1.),.26)*luster*(.77+flash*2.+wet*.6);
 col*=mix((.18+crack*.82)*(.62+.38*grain),.95,wet);
 col+=sun*exp(-abs(edge-.017)*270.)*path*.14*(1.-wet);
 col*=1.-.85*exp(-dot(uv,uv)*.97);
 col+=sun*(1.15*ring+scorch+flash*1.85*exp(-r*1.1))*(.58+rock.b*.7);
 gl_FragColor=vec4(mix(col,sky*1.65+sun*.19,smoothstep(7.,27.,z)),1.);
}`;

// Stonework, cliffs and branches are built once per setting, batched by shape.
function scenery(parent: T.Group, s: Entrance, low: boolean) {
  const rand = random(719 + s.id.charCodeAt(2) * 100 + s.id.length);
  const sun = new T.Color(s.sun),
    sky = new T.Color(s.sky);
  const stone = new T.Color(0x25232d).lerp(sky, 0.24);
  const shapes = [
    new T.BoxGeometry(),
    new T.CylinderGeometry(0.82, 1, 1, 8),
    new T.ConeGeometry(1, 1, 7),
    new T.DodecahedronGeometry(1),
    new T.OctahedronGeometry(),
  ];
  const batches = shapes.map(() => [] as [T.Matrix4, T.Color][]);
  const m = new T.Object3D();
  function part(
    k: number,
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    roll = 0,
    rot = 0,
    c = stone,
  ) {
    m.position.set(x, y, z);
    m.scale.set(dx, dy, dz);
    m.rotation.set(0, rot, roll);
    m.updateMatrix();
    batches[k].push([m.matrix.clone(), c.clone().multiplyScalar(0.7 + 0.58 * rand())]);
  }
  const fire = sun.clone().multiplyScalar(4);
  const metal = sun.clone().multiplyScalar(0.28);
  const ice = sky.clone().lerp(sun, 0.3);
  const temple = s.place === "chapel" || s.place === "abyss",
    trees = s.place === "woods" || s.place === "fen";
  function tower(x: number, z: number, h: number, b: number) {
    part(1, x, h * 0.47, z, b, h * 0.98, b);
    part(2, x, h * 1.18, z, b * 1.06, h * 0.52, b * 1.06);
    for (let i = 0; i < 7; i++) {
      const a = (i * PI * 2) / 7,
        xx = x + sin(a) * b * 0.9,
        zz = z + cos(a) * b * 0.9;
      part(1, xx, h * 0.51, zz, b * 0.135, h * 1.03, b * 0.135);
      part(2, xx, h * 1.12, zz, b * 0.19, h * 0.24, b * 0.19);
      for (let j = 0; j < 3; j++)
        part(
          0,
          xx,
          h * (0.32 + 0.2 * j),
          zz,
          b * 0.065,
          h * 0.113,
          b * 0.065,
          0,
          a,
          rand() > 0.4 ? fire : metal,
        );
    }
    for (let i = 0; i < 4; i++)
      part(
        1,
        x,
        h * (0.13 + i * 0.26),
        z,
        b * 1.11,
        b * 0.135,
        b * 1.11,
        0,
        0,
        i === 3 ? metal : stone,
      );
  }
  for (let i = 0; i < (low ? 30 : 68); i++) {
    const a = rand() * 3.28 - 1.64,
      dist = 12 + rand() * 18;
    const x = sin(a) * dist,
      z = -cos(a) * dist;
    const h = (0.17 + rand() * 0.42) * dist * (0.24 + 0.76 * Math.min(1, Math.abs(a) * 2.2));
    part(
      s.place === "dune" ? 2 : 4,
      x,
      -0.45,
      z,
      2 + rand() * 3,
      h,
      3,
      rand() * 0.53 - 0.26,
      rand() * 4,
      s.place === "glacier" ? ice : stone,
    );
    if (temple && i < 12) tower(x, z, Math.max(1, h * 0.95), 0.35 + rand() * 0.63);
  }
  for (const side of [-1, 1]) {
    if (temple) {
      tower(4 * side, -5, 7.28, 0.82);
      tower(5.85 * side, -2.6, 8.52, 0.66);
      for (let j = 0; j < 3; j++) {
        // Pointed arcades open onto the sky between pairs of spires.
        const x = (2.65 + j * 2.3) * side,
          z = -4.4 - j * 2.2;
        part(1, x, 2.54, z, 0.23, 5.1, 0.23);
        for (let k = 0; k < 4; k++) part(1, x, 0.24 + k * 1.52, z, 0.32, 0.12, 0.32, 0, 0, metal);
        for (let k = 0; k < 12; k++) {
          const a = ((k + 0.5) * 1.22) / 12;
          part(
            0,
            x - side * 4.05 * (1 - cos(a)),
            5 + sin(a) * 4.05,
            z,
            0.235,
            0.45,
            0.51,
            side * a,
            0,
            k % 3 === 0 ? metal : stone,
          );
        }
      }
      for (let i = 0; i < 22; i++) part(0, side * 2.13, i * 0.108, -3 - i * 0.26, 4.28, 0.12, 0.28);
    } else if (trees) {
      const branch = (
        x: number,
        y: number,
        z: number,
        h: number,
        r: number,
        a: number,
        n: number,
      ) => {
        const dx = -h * sin(a),
          dy = h * cos(a);
        part(1, x + dx / 2, y + dy / 2, z, r, h * 1.06, r, a);
        if (n > 0) {
          for (const d of [-1, 1])
            branch(
              x + dx,
              y + dy,
              z + rand() * 0.23,
              h * (0.57 + rand() * 0.23),
              r * 0.6,
              a + d * (0.18 + rand() * 0.67),
              n - 1,
            );
        } else if (s.place === "woods") part(3, x + dx, y + dy, z, 0.66, 0.3, 0.56, a, rand(), sky);
      };
      for (let i = 0; i < 16; i++) {
        const x = side * (2.44 + rand() * 8),
          z = 1 - rand() * 15;
        branch(
          x,
          -0.08,
          z,
          2.3 + rand() * 3,
          0.1 + rand() * 0.24,
          rand() * 0.66 - 0.33,
          low ? 2 : 4,
        );
      }
    } else if (s.place === "dune") {
      for (let i = 0; i < 6; i++) {
        const x = side * (2.87 + i * 0.93),
          z = -2 - i * 1.38,
          h = 3 + rand() * 4;
        part(0, x, h * 0.5, z, 0.68, h, 0.65);
        part(2, x, h + 0.52, z, 0.48, 1.1, 0.48);
        for (let k = 0; k < 7; k++)
          part(0, x, h - 0.15 - k * 0.27, z, 0.7, 0.04, 0.69, 0, 0, k === 4 ? fire : metal);
      }
    } else if (s.place !== "storm") {
      for (let i = 0; i < 38; i++) {
        const x = side * (2.84 + rand() * 8),
          z = 1.8 - rand() * 12;
        const h = 0.5 + rand() * (s.place === "sea" ? 2 : 5);
        part(
          s.place === "glacier" ? 4 : 1,
          x,
          h * 0.23,
          z,
          0.18 + rand() * 0.91,
          h,
          0.5,
          side * rand() * 0.5,
          rand(),
          s.place === "glacier" ? ice : stone,
        );
        if (s.place === "crater")
          part(0, x, h * 0.21, z + 0.5, 0.02, h * 0.7, 0.025, side * rand() * 0.42, 0, fire);
      }
    }
    if (!["sea", "storm", "fen"].includes(s.place)) {
      for (let i = 0; i < 110; i++) {
        const x = side * (1.46 + rand() ** 0.7 * 6),
          z = rand() * 10 - 5,
          r = 0.025 + rand() ** 3 * 0.47;
        part(3, x, 0.07 * r, z, r, r * 0.73, r * 0.8, rand(), rand() * 6);
      }
    }
  }
  const mat = new T.MeshStandardMaterial({ roughness: 0.78, metalness: 0.14 });
  for (const [i, batch] of batches.entries()) {
    if (!batch.length) {
      shapes[i].dispose();
      continue;
    }
    const inst = new T.InstancedMesh(shapes[i], mat, batch.length);
    batch.forEach(([matrix, c], j) => {
      inst.setMatrixAt(j, matrix);
      inst.setColorAt(j, c);
    });
    parent.add(inst);
  }
}

export function dressWorld(root: T.Group, s: Entrance, low: boolean) {
  const sun = new T.Color(s.sun),
    sky = new T.Color(s.sky);
  const wet = ["fen", "sea", "storm"].includes(s.place);
  const noise = turbulence();
  const uniforms = {
    sky: { value: sky },
    sun: { value: sun },
    time: { value: 0 },
    flash: { value: 0 },
    noiseMap: { value: noise },
    wet: { value: wet ? 1 : 0 },
    rift: { value: s.id === "bossTrevas" || s.id === "colecionador" ? 1 : 0 },
    offset: { value: s.id.length * 0.233 },
  };
  const dome = new T.Mesh(
    new T.SphereGeometry(65, 28, 16),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: vertex,
      fragmentShader: skyFrag,
      side: T.BackSide,
      depthWrite: false,
    }),
  );
  dome.renderOrder = -2;
  root.add(dome);
  const floor = new T.Mesh(
    new T.PlaneGeometry(112, 112),
    new T.ShaderMaterial({ uniforms, vertexShader: vertex, fragmentShader: groundFrag }),
  );
  floor.rotation.x = -PI / 2;
  floor.position.y = -0.018;
  root.add(floor);
  scenery(root, s, low);
  const light = new T.PointLight(sun, 0, 9, 1.65);
  light.position.set(0, 1, 1.72);
  root.add(light);
  const fill = new T.HemisphereLight(
    new T.Color(0xfff5eb).lerp(sky, 0.13),
    new T.Color(0x65627b).lerp(sun, 0.09),
    s.id === "bossTrevas" || s.id === "colecionador" ? 2.38 : 1.17,
  );
  const key = new T.DirectionalLight(new T.Color(0xfff5ed).lerp(sun, 0.31), 2.34);
  key.position.set(-4, 6, 4);
  const rim = new T.DirectionalLight(sun, 5.45);
  rim.position.set(2.6, 3.5, -4);
  root.add(fill, key, rim);
  const rand = random(4325 + s.id.charCodeAt(s.id.length - 1));
  const dust = low ? 280 : 760,
    bits = new Float32Array(dust * 3);
  for (let i = 0; i < bits.length; i++) bits[i] = rand();
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(bits, 3));
  const particles = new T.Points(
    geo,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
      uniform float time; varying float l;
      void main(){
        vec3 q=position;
        float t=time*(.45+q.y);
        vec3 p=vec3((q.x-.5)*14.+sin(t+q.z*17.)*.6,fract(q.y+t*.092)*7.-.35,q.z*13.-8.);
        l=.64+.35*sin(t*4.+q.y*93.);
        if(q.x<.26){
          float a=q.z*92.;
          float k=time-(q.y<.49?2.05:6.15);
          float r=k*(.6+q.y*3.+q.z*2.);
          p=vec3(cos(a)*r,k*(2.+q.x*26.-k*5.),sin(a)*r+(q.y<.49?1.65:0.));
          l*=step(0.,k)*(1.-smoothstep(.44,1.65,k))*2.;
        }
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((1.+q.z*q.z*6.)*6./max(.28,-eye.z),1.,49.);
      }`,
      fragmentShader: `uniform vec3 sun; varying float l;
    void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(sun+.25,(.17*exp(-d*d*18.)+exp(-d*d*156.))*l);}`,
    }),
  );
  particles.frustumCulled = false;
  root.add(particles);
  const debris = new T.InstancedMesh(
    new T.DodecahedronGeometry(),
    new T.MeshStandardMaterial({
      color: wet ? 0x69a5b4 : 0x62524b,
      metalness: 0.38,
      roughness: 0.4,
    }),
    low ? 28 : 67,
  );
  const chunks = Array.from({ length: debris.count }, () => [
    rand() * 2 * PI,
    rand(),
    rand(),
    rand(),
  ]);
  const obj = new T.Object3D();
  debris.frustumCulled = false;
  root.add(debris);
  // Low-lying banks of drifting mist. Orthogonal to the view down the arena.
  const mist = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    side: T.DoubleSide,
    vertexShader: vertex,
    fragmentShader:
      header +
      `
    void main(){
      float veil=cloud(v.xy*vec2(.124,.34)+vec2(time*.048+v.z,.05*time));
      float k=exp(-abs(v.y-.14)*1.96);
      gl_FragColor=vec4(sky*1.38+sun*(.32+.3*flash),k*max(0.,veil-.23)*.99);
    }`,
  });
  for (const z of [-6, -1.9, 1.4]) {
    const band = new T.Mesh(new T.PlaneGeometry(32, 5), mist);
    band.position.set(0, 1.2, z);
    root.add(band);
  }
  return {
    animate(t: number, flash: number) {
      uniforms.time.value = t;
      uniforms.flash.value = flash;
      light.intensity = flash * 14 + 0.36 + 0.75 * Math.max(0, sin(t * 2.1 - 3));
      rim.intensity = 5.45 + 1.9 * sin(t * 1.38) + flash * 4;
      const b = t >= 6.15 ? t - 6.15 : t - 2.05;
      debris.visible = s.place !== "storm" && b > 0 && b < (wet ? 0.76 : 1.62);
      if (!debris.visible) return;
      chunks.forEach(([angle, speed, height, scale], i) => {
        const r = (1.3 + speed * 4.2) * b,
          k = (scale ** 2 * 0.067 + 0.01) * (wet ? 0.39 : 1);
        const h = b * (2.5 + height * 4 - 4.9 * b);
        obj.position.set(cos(angle) * r, h, sin(angle) * r + (t >= 6.15 ? 0 : 1.65));
        obj.rotation.set(b * 10, angle, b * height * 12);
        obj.scale.set(k, wet ? k * 2.6 : k * 0.49, k * 0.86);
        obj.updateMatrix();
        debris.setMatrixAt(i, obj.matrix);
      });
      debris.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      noise.dispose();
    },
  };
}
