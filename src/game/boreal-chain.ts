// Unidades do jogo, segundos e radianos. Y para cima, +Z para a frente.
// Gere uma instância por criatura. Estado local relativo ao apoio do pescoço.
export const motion = {
  segments: 48,
  length: 144.0,
  neck: 0.54,
  period: 7.4,
  waves: 1.65,
  swing: 0.55,
  lift: 1.48,
  warning: 1.8,
  strike: 0.5,
  recovery: 2.0,
} as const;

const { segments, length, period, neck, swing, lift, waves, warning, strike, recovery } = motion;
const anchor = Math.max(2, Math.min(segments - 2, Math.round(segments * neck)));
export const span = length / segments;
export const contactTime = warning + strike * 0.8;
export const attackDuration = warning + strike + recovery;

function clamp(x: number, lo = 0, hi = 1) {
  return Math.min(hi, Math.max(lo, x));
}

function ease(x: number) {
  const u = clamp(x);
  return u * u * (3 - 2 * u);
}

// Amostra de uma aparição sem ataque, com sustentação no alto.
export function breach(age: number, duration = 9) {
  if (duration <= 0) return 0;
  const p = age / duration;
  return ease(p / 0.4) * ease((1 - p) / 0.36);
}

// Passar tempos relativos ao mesmo ataque. Um salto de quadro ainda conta.
export function crossesContact(previous: number, current: number) {
  const instant = contactTime - 1e-9; // tolera arredondamento ao subtrair o passo do quadro
  return previous < instant && current >= instant;
}

function joint() {
  return { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, glow: 0 };
}

export function createChain() {
  const joints = Array.from({ length: segments + 1 }, joint);
  const pose = { joints, anchor, jaw: 0, signal: 0, lunge: 0, fin: 0 };
  const tau = Math.PI * 2;

  // Reutiliza a pose. O relógio de nado deve avançar continuamente.
  // exposure: 0..1. attackAge: segundos desde o disparo ou -1. turn: -1..1.
  function sample(swimTime: number, exposure = 0, attackAge = -1, turn = 0) {
    const phase = (tau * swimTime) / period;
    const raised = clamp(exposure);
    const wind = ease(attackAge / warning);
    const thrust = ease((attackAge - warning) / (contactTime - warning));
    const rest = ease((attackAge - warning - strike) / recovery);
    const brace = wind * (1 - thrust);
    const lunge = thrust * (1 - rest);
    const signal = wind * (1 - ease((attackAge - contactTime) / (recovery * 0.38)));
    pose.signal = signal;
    pose.lunge = lunge;
    pose.jaw =
      0.045 +
      0.018 * Math.sin(phase) +
      0.91 * wind * (1 - ease((attackAge - warning - 0.38 * strike) / (0.42 * strike)));
    pose.fin = 0.23 * Math.sin(phase - 0.7) + 0.35 * brace - 0.4 * lunge;

    for (let i = 0; i <= segments; i++) {
      const j = joints[i]!;
      const u = Math.max(i - 0.5, 0) / segments;
      const f = clamp(1 - Math.max(0, i - 0.5) / anchor);
      const wave = phase - tau * waves * u;
      const arch = Math.sin(Math.PI * f);
      // O pescoço fixa a mira no bote. A cauda conserva o movimento
      // e forma um segundo arco atrás da raiz submersa.
      const free = i <= anchor ? 1 - lunge : 1;
      const alive = (1 - f * 0.8 * brace) * free;
      const bend = (0.24 + 0.76 * u) * swing * Math.sin(wave) * alive;
      j.yaw = bend + clamp(turn, -1, 1) * (0.22 - u) * 1.45 * free;
      const tail = clamp((i - 0.5 - anchor) / (segments - anchor));
      const fluke = -1.16 * Math.sin(tau * tail) * raised * (0.91 + 0.09 * Math.sin(phase));
      const liftAngle = (lift * raised * (1 - lunge) + 0.515 * lunge) * arch + fluke;
      const aim =
        -0.72 * raised * f ** 3.5 * (1 - lunge) + 0.64 * brace * f ** 3 - 0.37 * lunge * f * f;
      j.pitch = -clamp(liftAngle + aim + 0.1 * Math.sin(wave + 0.8) * alive, -1.48, 1.48);
      j.roll = (0.12 * Math.sin(wave - 0.4) + 0.19 * clamp(turn, -1, 1) * (1 - u)) * free;
      j.glow = clamp(
        0.22 +
          0.12 * Math.sin(wave * 2) +
          signal * (0.5 + 0.24 * Math.cos(tau * (2 * u + attackAge / warning))),
      );
    }

    const root = joints[anchor]!;
    root.x = 0;
    root.y = 0;
    root.z = 0;
    // A rotação de cada elo i (i > 0) aponta de i para i-1.
    for (let i = anchor; i > 0; i--) {
      const j = joints[i]!;
      const next = joints[i - 1]!;
      const r = span * Math.cos(j.pitch);
      next.x = j.x + r * Math.sin(j.yaw);
      next.y = j.y - span * Math.sin(j.pitch);
      next.z = j.z + r * Math.cos(j.yaw);
    }
    for (let i = anchor + 1; i <= segments; i++) {
      const j = joints[i]!;
      const prev = joints[i - 1]!;
      const r = span * Math.cos(j.pitch);
      j.x = prev.x - r * Math.sin(j.yaw);
      j.y = prev.y + span * Math.sin(j.pitch);
      j.z = prev.z - r * Math.cos(j.yaw);
    }
    return pose;
  }
  return { sample, pose };
}

// Posição da presa superior no instante de contato. A telemetria de combate
// e o crânio usam a mesma referência, inclusive se a escala for alterada.
export const fang = { y: -0.9, z: 10 };
const hit = createChain().sample(0, 1, contactTime).joints[0]!;
export const borealBite = {
  x: hit.x,
  y: hit.y + fang.y * Math.cos(hit.pitch) - fang.z * Math.sin(hit.pitch),
  z: hit.z + fang.y * Math.sin(hit.pitch) + fang.z * Math.cos(hit.pitch),
};
