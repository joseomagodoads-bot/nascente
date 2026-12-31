export const FRACTURE_TIME = /* glsl */ `
uniform vec4 uFracture;
flat varying vec4 vFault;

// O trecho inteiro estala junto. Fora do estalo, pequenas células se soltam
// em momentos distintos e voltam em duas etapas, do arame à face preenchida.
vec2 breakPhase(vec4 f) {
  float time = uFracture.x;
  float cycle = time / (3.6 + 3.7 * f.y) + f.z * 5. + f.y * .23;
  float age = fract(cycle);
  float peel = smoothstep(.73,.81,age) * (1. - smoothstep(.9,1.,age));
  float pop = smoothstep(.78,.81,age) * (1. - smoothstep(.823,.874,age));
  float selected = step(.74,fract(f.z + uFracture.z));
  float burst = selected * uFracture.y;
  return max(vec2(peel,pop) * uFracture.w,vec2(burst,burst));
}

`;

/** Cor no espaço de saída, antes da névoa. Todos os cálculos espaciais
 * acompanham a face do bloco. Nenhuma leitura da imagem da câmera. */
export const FRACTURE_HEAD =
  FRACTURE_TIME +
  /* glsl */ `
float staticHash(vec2 p) {
  vec3 s = fract(p.xyx * vec3(.1031,.1030,.0973));
  s += dot(s,s.yzx + 33.33);
  return fract((s.x + s.y) * s.z);
}

vec3 brokenSurface(vec3 lit, vec2 uv, vec2 pixel, vec4 f, float sky, float fade) {
  vec2 phase = breakPhase(f);
  float cut = phase.x, hit = phase.y;
  float tick = floor(uFracture.x * 18.) + floor(f.y * 267.);
  float row = floor(uv.y * 24.);
  float tear = staticHash(vec2(row,tick));
  float band = step(.63,tear) * hit;
  vec2 point = vec2(fract(uv.x + band * (tear-.84) * 1.8), uv.y);
  vec2 rim = min(point,1.-point) / pixel;
  float frame = min(rim.x,rim.y);
  float side = point.x - mix(point.y,1.-point.y, f.w);
  float diag = abs(side) / length(pixel);
  float wire = 1. - smoothstep(.32,1.12,min(frame,diag));
  float node = 1. - smoothstep(1.05,1.9,max(rim.x,rim.y));
  float detail = 1. - smoothstep(.035,.16,max(pixel.x,pixel.y));
  // Cubos sem mapa de relevo, fragmentos de barro cru e polígonos sem tinta.
  float luminance = dot(lit,vec3(.26,.58,.16));
  float value = floor(luminance * 9. + .48) / 9.;
  vec3 clay = mix(vec3(.46,.45,.62),vec3(.98,.84,.93), f.x);
  vec3 base = mix(lit * .67,clay * (value + .085),.48 + .38*f.x);
  float tri = step(0.,side);
  base *= (.81 + .28 * tri) * (.85 + .27*f.y);
  float open = smoothstep(.57,.87,f.x + .16 * (tri-.5) + cut*.64);
  vec3 hollow = vec3(.044,.03,.09) + lit * .115;
  base = mix(base,hollow,open * .88);
  float draft = max(smoothstep(.46,.81,f.x),cut);
  vec3 ink = mix(vec3(.62,.49,.81),vec3(.33,.93,.97),smoothstep(.62,.98,f.z));
  ink = mix(ink,vec3(1.,.5,.68),step(.87,f.y));
  float light = mix(.61,.34,sky) + .24*cut;
  base = mix(base, mix(base * .27,ink * light,draft), wire * detail * (.46 + .54*draft));
  base += ink * node * detail * draft * .38;
  if (hit > .01) {
    // Deslocamento de linhas, separação ciano/carmim e neve digital curta.
    float snow = staticHash(floor(point * vec2(58.,85.)) + tick);
    float line = step(.84,staticHash(vec2(floor(uv.y*77.),tick)));
    vec3 chroma = mix(vec3(.08,.78,.91),vec3(.96,.17,.42),step(.8,tear));
    float slit = step(.965,fract(uv.y * 6. + tick * .13));
    vec3 noisy = mix(base * .3, chroma,(.3 + snow * .7) * (.63 + .37 * line));
    base = mix(base,noisy,band);
    base += hit * (.11 * (snow-.5) + .17 * line * snow + ink * (.24*slit + .15*wire));
  }
  return mix(lit,base,fade);
}
`;

export const FRACTURE_FINISH = /* glsl */ `
  if (damaged) {
    vec2 pixel = max(abs(blockDx) + abs(blockDy),vec2(.0001));
    gl_FragColor.rgb = brokenSurface(gl_FragColor.rgb,fract(raw),pixel,vFault,0.,
                                     1. - smoothstep(36.,67.,eyeFar));
  }
`;
