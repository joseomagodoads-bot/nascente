/** Fontes no terreno e rios calculados por Flow compartilham a mesma onda.
 * Só a borda superior livre se move. O pé da queda fica preso ao chão. */
export const LAVA_VERTEX = /* glsl */ `
float lavaWave(vec2 p, float t) {
  return 0.025 * sin(dot(p,vec2(1.29,0.63)) - t * 1.57)
       + 0.014 * sin(dot(p,vec2(-0.61,1.72)) - t * 1.16);
}
`;

export const LAVA_FRAGMENT = /* glsl */ `
// Uma bolha ocasional por região, com posição e ciclo próprios. A película
// cresce, estoura e deixa um anel de calor que se dissipa na superfície.
vec3 lavaBubble(vec2 p, vec3 color, float fade) {
  vec3 seed = fract(floor(p).xyx * vec3(0.1031,0.1137,0.0973));
  seed += dot(seed, seed.yzx + 33.33);
  vec3 r = fract((seed.xxy + seed.yzz) * seed.zyx);
  float life = fract(r.z + uTime * (0.21 + 0.14 * r.x));
  vec2 d = fract(p) - (0.25 + r.xy * 0.5);
  float burst = smoothstep(0.19,0.36,life);
  float size = 0.099 * smoothstep(0.0,0.2,life) + burst * 0.09;
  float radius = length(d);
  float light = fade * smoothstep(0.0,0.09,life) * (1.0 - burst);
  float ring = 1.0 - smoothstep(0.001,0.026,abs(radius - size));
  float film = 1.0 - smoothstep(size - 0.025,size,radius);
  float glint = 1.0 - smoothstep(0.0,0.034,length(d + size * vec2(0.42,0.38)));
  return color * (1.0 - film * light * 0.59) + vec3(1.5,0.76,0.15) * light * (ring + glint);
}

vec3 lavaColor(vec3 p, vec3 n, vec3 run, float quality) {
  bool side = abs(n.y) < 0.5;
  float dist = distance(cameraPosition,p);
  // A turbulência se move mesmo no centro de um lago parado. Nas paredes o
  // veio se estica no sentido da queda. Nada reinicia na divisa entre blocos.
  vec2 uv = side ? vec2(dot(p.xz,abs(n.zx)) * 0.22,p.y * 0.093 + uTime * (0.09 + run.y * 0.077))
                 : p.xz * 0.172 + vec2(-0.018,0.011) * uTime;
  vec2 warp = texture2D(uNoise,uv * 0.78 + vec2(0.011,0.009) * uTime).rb - 0.5;
  uv += warp * 0.21;
  // Duas fases de advecção evitam que os veios pulem ao reiniciar o ciclo.
  vec2 drift = side ? vec2(0.0) : run.xz * 0.31;
  float phase = fract(uTime * 0.23);
  vec3 a = texture2D(uNoise,uv - phase * drift).rgb;
  vec3 b = texture2D(uNoise,uv - fract(phase + 0.5) * drift).rgb;
  vec3 field = mix(a,b,abs(2.0 * phase - 1.0));
  float heat = dot(field,vec3(0.33,0.54,0.13));
  if (quality > 0.5 && dist < 20.0) {
    float grit = texture2D(uNoise,uv * 3.6 + field.rg * 0.16).g;
    heat += (grit - 0.5) * 0.14 * (1.0 - smoothstep(11.0,20.0,dist));
  }
  float fissure = 1.0 - smoothstep(0.003,0.052,abs(heat - 0.53));
  vec3 crust = vec3(0.065,0.014,0.01) * (0.2 + field.b * 1.4);
  vec3 color = mix(crust,vec3(1.18,0.058,0.005),smoothstep(0.37,0.495,heat));
  color += vec3(1.58,0.48,0.032) * fissure + vec3(0.7,0.19,0.012) * smoothstep(0.56,0.72,heat);
  float range = mix(7.0,16.0,quality);
  if (n.y > 0.5 && dist < range) {
    color = lavaBubble(p.xz * 0.84 + warp * 0.09,color,1.0 - smoothstep(range * 0.6,range,dist));
  }
  return color;
}
`;
