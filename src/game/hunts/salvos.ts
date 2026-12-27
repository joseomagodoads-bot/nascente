import { distance, offset, type HuntBoss, type Point } from "./rules.ts";

export type Pulse = Point & { radius: number; at: number };

/** Tempos em segundos desde o primeiro impacto. Calculado uma só vez, ao levantar
 * a guarda. Tanto a marca desenhada quanto a colisão usam este mesmo centro. */
export function salvo(kind: HuntBoss, target: Point, yaw: number, trail: Point[]): Pulse[] {
  const pulses: Pulse[] = [];
  const add = (q: Point, radius: number, at: number) => pulses.push({ x: q.x, z: q.z, radius, at });
  const radial = (angle: number, d: number) => offset(target, yaw + angle, d);
  switch (kind) {
    case "galhardo":
      // Três raízes se separam ao avançar, abrindo dois corredores.
      add(target, 1.35, 0);
      for (let i = 1; i <= 4; i++)
        for (const fork of [-1, 0, 1]) add(radial(fork * 0.86, i * 2), 1.01, i * 0.27);
      break;
    case "avo":
      // Uma coroa de bolhas fecha-se até a mordida central. O lado do chefe fica aberto.
      for (let i = -3; i <= 3; i++)
        add(radial((i * Math.PI) / 4, 3.35), 1.38, (3 - Math.abs(i)) * 0.19);
      add(target, 2, 1.04);
      break;
    case "oleiro":
      // Os vãos da muralha mudam de lado de uma fileira para outra.
      for (let row = -1; row <= 1; row++) {
        const center = radial(0, row * 2.25);
        for (let col = -2; col <= 2; col++)
          if (col !== (row ? 1 : -1))
            add(offset(center, yaw + Math.PI / 2, col * 2.25), 1.15, (row + 1) * 0.52);
      }
      break;
    case "viuvaLago":
      for (const side of [-1, 1])
        for (let i = -2; i <= 2; i++)
          add(radial((side * Math.PI) / 4, i * 2.2), 1.13, (side + 1) * 0.45 + Math.abs(i) * 0.12);
      break;
    case "colecionador":
      // Percorre as últimas pegadas em sentido inverso. Se ficou parado, as
      // duas mãos da sombra ainda avançam pelas laterais do ponto marcado.
      add(target, 1.42, 0);
      for (const q of trail) {
        if (pulses.length >= 6) break;
        if (distance(q, pulses[pulses.length - 1]) >= 1.9) add(q, 1.17, pulses.length * 0.21);
      }
      for (const side of [-1, 1])
        for (let i = 1; i <= 2; i++) add(radial((side * Math.PI) / 2, i * 2.3), 1.2, i * 0.48);
      break;
    case "sacristao":
      add(target, 1.2, 0);
      for (let i = 1; i <= 3; i++)
        for (let j = 0; j < 4; j++) add(radial((j * Math.PI) / 2, i * 2.25), 1.14, i * 0.36);
      break;
    case "fornalha":
      add(target, 1.74, 0);
      for (let i = 1; i <= 6; i++)
        for (const angle of [0, Math.PI])
          add(radial(angle + 0.68 * i, 1.58 + 0.74 * i), 1.48, i * 0.19);
      break;
  }
  return pulses;
}

/** Interseção da direção anunciada com a borda, com margem para o corpo do chefe. */
export function travelLimit(
  origin: Point,
  yaw: number,
  range: number,
  center: Point,
  radius: number,
) {
  const x = origin.x - center.x,
    z = origin.z - center.z;
  const along = x * Math.sin(yaw) + z * Math.cos(yaw);
  const remaining = Math.sqrt(Math.max(0, radius * radius - x * x - z * z + along * along));
  return Math.max(0, Math.min(range, along + remaining));
}
