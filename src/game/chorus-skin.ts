import * as THREE from "three";
import type { Vec3 } from "./sculpt";

/** Ruído periódico com mipmaps. Os canais controlam a pigmentação, os vasos e o relevo úmido. */
function tissue(low: boolean) {
  const n = low ? 128 : 256;
  const data = new Uint8Array(n * n * 4);
  let state = 4891;
  const noise = Float32Array.from({ length: 128 * 128 }, () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  });
  const field = (u: number, v: number, sx: number, sy = sx) => {
    const ix = Math.floor(u * sx),
      iy = Math.floor(v * sy);
    const a = ix & (sx - 1),
      b = (ix + 1) & (sx - 1);
    const i = (iy & (sy - 1)) * 128,
      j = ((iy + 1) & (sy - 1)) * 128;
    const x = u * sx - ix,
      y = v * sy - iy;
    const dx = x * x * (3 - 2 * x),
      dy = y * y * (3 - 2 * y);
    return (
      (noise[a + i] + (noise[b + i] - noise[a + i]) * dx) * (1 - dy) +
      (noise[a + j] + (noise[b + j] - noise[a + j]) * dx) * dy
    );
  };
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = x / n,
        v = y / n,
        k = (y * n + x) * 4;
      const mass = field(u, v, 8),
        warp = field(u, v, 16),
        fine = field(u, v, 64);
      const furrow = field(u + 0.062 * mass + 0.033 * warp, v + 0.033 * warp, 64, 16);
      const vein = Math.max(
        0,
        1 - 17 * Math.abs(field(u + 0.05 * warp, v + 0.03 * mass, 8) - 0.51),
      );
      const relief = 0.39 * furrow + 0.3 * mass + 0.15 * fine + 0.16 * field(v, u, 128);
      data[k] = 255 * (0.55 * mass + 0.28 * warp + 0.17 * fine);
      data[k + 1] = 255 * vein;
      data[k + 2] = 255 * relief;
      data[k + 3] = 255;
    }
  const tex = new THREE.DataTexture(data, n, n);
  tex.generateMipmaps = true;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** Luz fria no contorno, calor das cavidades. A malha guarda coordenadas de repouso
 * para os vasos permanecerem presos à pele inclusive durante o movimento dos ossos. */
export function chorusSkin(low: boolean) {
  return new THREE.ShaderMaterial({
    vertexColors: true,
    fog: false,
    uniforms: {
      t: { value: 0 },
      lash: { value: 0 },
      anger: { value: 0 },
      hit: { value: 0 },
      tissue: { value: tissue(low) },
    },
    vertexShader: /* glsl */ `
      #include <skinning_pars_vertex>
      attribute vec4 surf;
      varying vec4 tissueType;
      varying vec3 p, n, v, c;
      void main(){
        vec3 transformed = position;
        float strain=sin(position.x*1.39+position.z*.89)*sin(position.y*1.83+position.x*.37)*sin(position.z*1.77-position.y*.49);
        if(surf.w<1.5)transformed += normal*strain*(surf.w<.5?.147:.093);
        vec3 objectNormal = normal;
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <skinning_vertex>
        n=normalMatrix*objectNormal;
        p=position;
        c=color;
        tissueType=surf;
        vec4 view=modelViewMatrix*vec4(transformed,1.);
        v=-view.xyz;
        gl_Position=projectionMatrix*view;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec4 tissueType;
      varying vec3 p, n, v, c;
      uniform float t,lash,anger,hit;
      uniform sampler2D tissue;
      void main(){
        float dist=length(v);
        vec3 N=normalize(n), V=normalize(v);
        vec3 q=p*0.074;
        vec3 grain=texture2D(tissue,q.xy+q.z*vec2(.417,.231)).rgb;
        vec3 broad=texture2D(tissue,q.zy*.43+q.x*vec2(.243,-.166)).rgb;
        float raw=tissueType.w, flesh=1.-step(.5,raw);
        vec3 rind=texture2D(tissue,q.zy*1.66+q.x*vec2(.86,.64)).rgb;
        float relief=(grain.b+.65*broad.r+.39*rind.b) * mix(.124,.254,flesh);
        vec3 s=cross(-dFdy(v),N), r=cross(N,-dFdx(v));
        float det=dot(-dFdx(v),s);
        vec3 grad=s*dFdx(relief)+r*dFdy(relief);
        N=normalize(max(abs(det),1e-6)*N-sign(det)*grad);
        vec3 key=normalize(vec3(-.69,.96,.39));
        vec3 back=normalize(vec3(.73,.53,-.56));
        float pulse=.5+.5*sin(p.y*.84-length(p.xz)*.76+t*4.);
        float rim=pow(1.-clamp(dot(V,N),0.,1.),3.);
        float light=.071+.89*max(0.,dot(N,key));
        float fire=pow(max(dot(N,back),0.),2.);
        float spec=pow(max(0.,dot(N,normalize(V+key))),mix(87.,14.,tissueType.x));
        float strands=clamp(.84+(grain.r-.5)*1.24+(broad.r-.5)*1.32+(rind.b-.5)*1.24,.14,1.62);
        float veins=max(grain.g,broad.g*.88)*flesh;
        vec3 albedo=c*strands*(1.-veins*.68);
        float pits=max(0.,1.-abs(grain.b-.31)*15.);
        albedo=mix(albedo,albedo*vec3(.67,.23,.22),.83*pits);
        float depth=length((p-vec3(0.,6.,13.))*vec3(.86,1.,1.));
        float inner=1.-smoothstep(1.5,10.,depth);
        vec3 rgb=albedo*(light+vec3(1.,.17,.14)*fire+vec3(.21,.06,.08)*anger);
        rgb+=mix(vec3(.19,.12,.11),albedo,tissueType.y)*spec*(.23+grain.b);
        rgb+=vec3(.26,.37,.54)*rim*(.24+fire*.73)+vec3(.55,.22,.19)*fire*.37;
        rgb+=vec3(.66,.017,.01)*veins*(.045+anger*.12+lash*.29)*pulse;
        rgb+=albedo*tissueType.z*(1.35+anger+lash*5.+pulse*.61);
        rgb+=vec3(1.,.075,.025)*inner*(.025+.163*lash);
        // A íris se fecha no instante anterior ao disparo.
        if(raw>1.5){
          vec2 eye=(p.xy-vec2(0.,6.))/vec2(3.53,3.57);
          float d=length(eye), theta=atan(eye.y,eye.x);
          float stria=.37+.23*sin(theta*47.+d*4.+grain.r*13.)+.19*sin(theta*98.-d*17.+rind.b*12.)+.12*sin(theta*76.+grain.b*16.);
          float ring=1.-smoothstep(.86,.96,d);
          float pupil=smoothstep(.64,.82,length(eye*vec2(5.+lash*6.,1.04)));
          vec3 iris=mix(vec3(.18,.006,.003),vec3(1.2,.28,.034),stria)*(1.+lash*.67);
          iris+=vec3(.88,.19,.053)*(1.-smoothstep(0.,.065,abs(d-.78)));
          iris*=1.-smoothstep(.67,1.06,d)*.92;
          iris+=vec3(.93,.31,.02)*(1.-smoothstep(.64,1.28,length(eye*vec2(4.1,1.36))));
          rgb=mix(rgb*vec3(.94,.44,.33),iris*pupil,ring);
          rgb+=vec3(.31,.069,.034)*(1.-smoothstep(.05,.86,abs(d-1.16)))*grain.g;
          rgb+=vec3(2.)*(1.-smoothstep(.06,.14,length(eye-vec2(-.21,.4))));
          rgb+=vec3(1.,.34,.07)*pow(lash,5.)*(1.-smoothstep(.0,.74,d))*5.;
        }
        rgb+=hit*vec3(.61,.114,.076);
        rgb=mix(rgb,vec3(.26,.067,.108),smoothstep(81.,223.,dist)*.53);
        gl_FragColor=vec4(rgb,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/** Uma textura e uma chamada para todos os nicks, oclusão pelos objetos da cena.
 * A projeção testa as caixas na tela para evitar nomes sobrepostos de perfil. */
export function captiveTags(names: string[], anchors: Vec3[]) {
  const canvas = document.createElement("canvas");
  const w = (canvas.width = 512),
    h = 84;
  canvas.height = h * anchors.length;
  const ctx = canvas.getContext("2d")!;
  ctx.font = "bold 48px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const uv: number[] = [],
    idx: number[] = [],
    corners: number[] = [],
    pos: number[] = [],
    widths: number[] = [];
  anchors.forEach((a, i) => {
    const label = names[i]?.slice(0, 18);
    if (!label) return;
    const width = Math.min(504, ctx.measureText(label).width + 36);
    const y = i * h;
    ctx.fillStyle = "rgba(15,6,13,.83)";
    ctx.beginPath();
    ctx.roundRect((w - width) / 2, y + 5, width, h - 12, 8);
    ctx.fill();
    ctx.fillStyle = "#ffe8de";
    ctx.fillText(label, w / 2, y + 40, width - 30);
    const k = pos.length / 3;
    for (const [x, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      uv.push(0.5 + ((x - 0.5) * width) / w, 1 - (i + 1 - v) / anchors.length);
      corners.push(((x - 0.5) * width) / h, v - 0.5);
      pos.push(...a);
    }
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    widths.push(width / h);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute("corner", new THREE.Float32BufferAttribute(corners, 2));
  geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { atlas: { value: tex }, height: { value: 0.055 } },
    transparent: true,
    depthWrite: false,
    fog: false,
    vertexShader: `
      attribute vec2 corner;
      varying vec2 coord;
      uniform float height;
      void main(){
        vec4 view=modelViewMatrix*vec4(position,1.);
        vec4 p=projectionMatrix*view;
        float size=clamp(3.05*projectionMatrix[1][1]/max(p.w,1.),height,1.52*height);
        p.xy+=corner*size*p.w*vec2(projectionMatrix[0][0]/projectionMatrix[1][1],1.);
        p.z=(projectionMatrix*vec4(view.xy,view.z+min(3.75,-view.z*.07),1.)).z*p.w/max(.001,-view.z-min(3.75,-view.z*.07));
        coord=uv;
        gl_Position=p;
      }
    `,
    fragmentShader: `
      uniform sampler2D atlas;
      varying vec2 coord;
      void main(){
        gl_FragColor=texture2D(atlas,coord);
        #include <colorspace_fragment>
      }
    `,
  });
  const batch = new THREE.Mesh(geo, mat);
  const m = new THREE.Matrix4(),
    point = new THREE.Vector3(),
    screen = new THREE.Vector2();
  const boxes = widths.map(() => new THREE.Box2());
  const idxBuf = geo.index!.setUsage(THREE.DynamicDrawUsage);
  batch.frustumCulled = false;
  batch.onBeforeRender = (renderer, _scene, camera) => {
    const scale = point.setFromMatrixColumn(batch.matrixWorld, 0).length();
    if (scale < 0.53) {
      geo.setDrawRange(0, 0);
      return;
    }
    const h = Math.min(0.127, Math.max(0.046, 45 / renderer.getSize(screen).y));
    mat.uniforms.height.value = h;
    m.multiplyMatrices(camera.matrixWorldInverse, batch.matrixWorld);
    const p = camera.projectionMatrix.elements;
    let count = 0,
      changed = false;
    for (let i = 0; i < widths.length; i++) {
      point.set(...anchors[i]).applyMatrix4(m);
      if (point.z >= -2) continue;
      const size = THREE.MathUtils.clamp((-3.05 * p[5]) / point.z, h, h * 1.52);
      point.applyMatrix4(camera.projectionMatrix);
      const box = boxes[count];
      const dx = (size * 0.52 * widths[i] * p[0]) / p[5];
      box.min.set(point.x - dx, point.y - size * 0.5);
      box.max.set(point.x + dx, point.y + size * 0.5);
      let visible = true;
      for (let j = 0; j < count; j++) if (box.intersectsBox(boxes[j])) visible = false;
      if (!visible) continue;
      for (let j = 0; j < 6; j++) {
        const k = 6 * count + j,
          v = idx[i * 6 + j];
        if (idxBuf.getX(k) !== v) {
          idxBuf.setX(k, v);
          changed = true;
        }
      }
      count++;
    }
    geo.setDrawRange(0, count * 6);
    if (changed) idxBuf.needsUpdate = true;
  };
  return {
    batch,
    dispose() {
      geo.dispose();
      tex.dispose();
      mat.dispose();
    },
  };
}
