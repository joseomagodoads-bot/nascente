import * as THREE from "three";
import { SURFACE } from "./water";

// Ruído volumétrico em repouso. Uma textura pequena serve a toda a anatomia,
// sem costura UV, inclusive quando os barbilhões torcem ou a mandíbula abre.
function dermis() {
  const side = 32;
  const data = new Uint8Array(side ** 3 * 4);
  let seed = 0x9da71;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    data[i] = seed >>> 24;
  }
  const tex = new THREE.Data3DTexture(data, side, side, side);
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipMapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export function borealSkin(low: boolean) {
  const texture = dermis();
  const mat = new THREE.ShaderMaterial({
    vertexColors: true,
    fog: true,
    defines: low ? {} : { ORVATH_FINE: 1 },
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      dermis: { value: texture },
      time: { value: 0 },
      signal: { value: 0 },
    },
    vertexShader: /* glsl */ `
      #include <skinning_pars_vertex>
      #include <fog_pars_vertex>
      attribute vec4 surf;
      varying vec3 n, view, rest, ink;
      varying vec4 coat;
      void main() {
        mat4 skin = getBoneMatrix(skinIndex.x);
        if (skinWeight.y > 0.) skin = skin * skinWeight.x + getBoneMatrix(skinIndex.y) * skinWeight.y;
        vec4 p = modelMatrix * skin * vec4(position, 1.);
        vec4 mvPosition = viewMatrix * p;
        n = mat3(modelMatrix) * mat3(skin) * normal;
        view = cameraPosition - p.xyz;
        rest = position;
        ink = color;
        coat = surf;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform highp sampler3D dermis;
      uniform float time, signal;
      varying vec3 n, view, rest, ink;
      varying vec4 coat;

      // Fileiras alternadas de dentículos. Os sulcos e o brilho da borda
      // perdem contraste antes de ficarem menores que um pixel.
      float scutes(vec2 uv) {
        float tile = 0.;
        for (int i=0; i<2; ++i) {
          vec2 at = uv + vec2(.5, 1.) * float(i);
          vec2 p = vec2(fract(at.x)-.5, mod(at.y, 2.)-1.);
          float edge = length(p * vec2(1.82, .94));
          tile = max(tile, (1. - smoothstep(.52, .98, edge)) * (.67 + p.y*.34));
        }
        return tile;
      }

      void main() {
        vec3 V = normalize(view), N = normalize(n);
        vec3 dx = dFdx(-view), dy = dFdy(-view);
        float foot = max(length(dFdx(rest)), length(dFdy(rest)));
        vec4 mottles = texture(dermis, rest * vec3(.018, .024, .013));
        vec4 grain = texture(dermis, rest * vec3(.102, .126, .057) + mottles.xyz*.041);
        float pores = grain.g;
        #ifdef ORVATH_FINE
          pores = texture(dermis, rest*.38).r;
        #endif
        float relief = .44*mottles.b + .43*grain.r + .13*pores;
        float detail = 1. - smoothstep(.10, .36, foot);
        if (coat.w > .5) {
          vec2 uv = vec2(atan(rest.x, rest.y+.00001) * 8.9126768, rest.z * 2.);
          float tile = scutes(uv + .36*mottles.rg);
          relief += (tile-.45)*detail*.56;
        }
        // A derivada da altura em metros inclina a normal no espaço de mundo.
        vec3 a = cross(dy,N), b = cross(N,dx);
        float det = dot(dx,a);
        float h = relief * (.09 + .022*coat.w) * (1.-clamp(coat.z,0.,1.));
        vec3 grad = sign(det)*(a*dFdx(h)+b*dFdy(h));
        N = normalize(N - grad / max(abs(det), .000001));

        vec3 L = normalize(vec3(.66,.81,.29)), R = reflect(-V,N);
        float nv = clamp(dot(N,V),0.,1.);
        float fresnel = pow(1.-nv, 3.);
        float smoothness = clamp(.83 - coat.x*.48 + (grain.b-.5)*.52, .25, .97);
        float diffuse = .26 + .36 * max(0., N.y) + .69*max(0., dot(N,L));
        float stain = smoothstep(.38,.69,grain.a*.37+mottles.g*.63);
        vec3 skin = ink * (.63 + .75*relief) * (.7 + .5*stain);
        skin += vec3(.012,.043,.054)*smoothstep(.65,.87,grain.r*.54+mottles.r*.46);
        // Reflexos frios sobre o filme de água e luz violeta de recorte.
        float spec = pow(max(0., dot(L,R)), mix(12., 114., smoothness));
        float sky = smoothstep(-.07,.23,R.y) * (.67+.33*smoothstep(.43,.61,R.y));
        vec3 reflected = mix(vec3(.055,.18,.27),vec3(.33,.56,.74),sky);
        reflected *= (.025 + .52*fresnel) * smoothness * (.23 + 1.42*relief);
        vec3 rgb = skin * diffuse + reflected + vec3(.54,.85,1.)*spec*smoothness*.55;
        rgb += vec3(.2,.41,.77)*pow(max(0.,dot(R,normalize(vec3(-.82,.3,-.55)))),18.)*.33;
        float pulse = pow(.5+.5*cos(time*3.7 - .25*rest.z), 5.);
        float glow = (.47 + pulse*.72 + signal*.38) * coat.z;
        rgb += mix(ink, vec3(.54,.18,1.), .64*signal) * glow * (.29+.89*nv);
        rgb += vec3(.35,.14,.85)*signal*fresnel*.27;
        float sub = smoothstep(0.,6., ${SURFACE.toFixed(2)} - (cameraPosition.y-view.y));
        // Cáusticas sobre a pele, em coordenadas de mundo, atravessam as escamas.
        vec2 drift = (cameraPosition.xz-view.xz)*.86 + N.xz*.14;
        float net = cos(drift.x + sin(drift.y + time) + time*.6) + sin(1.65*drift.y - time*.88 + .77*sin(drift.x));
        float caustic = pow(max(0.,1.-abs(net)*2.3),3.);
        rgb *= mix(vec3(1.),vec3(.28,.71,1.),sub);
        rgb += sub*(vec3(.045,.42,.66)*caustic*(.13+.6*max(0.,N.y)) + vec3(.12,.06,.75)*fresnel*.38);
        rgb += sub*coat.z*vec3(.13,.06,.58)*(.65+pulse);
        gl_FragColor = vec4(rgb, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #ifdef USE_FOG
          // A cor de névoa da cena já está no espaço de saída do renderizador.
          float haze = smoothstep(fogNear, max(fogFar, 94.) + min(coat.z,1.) * 44., vFogDepth);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, haze*.53);
        #endif
      }
    `,
  });
  mat.addEventListener("dispose", () => texture.dispose());
  return mat;
}
