import type { Joint, MonsterRig } from "@/game/monster-kit";

/**
 * Animação dos monstros. Nada é gravado: cada golpe tem duas poses, a de armar
 * e a de bater, escritas por nome de junta. Um corpo só usa as juntas que tem,
 * então o mesmo golpe serve para lobo, cavaleiro e hidra, cada um do seu jeito.
 * Andar, respirar, voar, cambalear e morrer são calculados por tipo de corpo.
 */
export type Anim =
  | "bote" | "garra" | "chifrada" | "corteD" | "corteE" | "cutelo" | "estocada" | "abraco" | "esmaga" | "pancada" | "varrida" | "cauda" | "ferrao"
  | "boteA" | "boteB" | "boteC" | "investida" | "salto" | "rasante" | "tiro" | "conjura" | "cospe" | "sopro" | "feixe" | "urro" | "giro" | "some"
  | "mergulha" | "guarda" | "asas" | "crava"
  /* só dos bosses secretos */
  | "orbita" | "eclipse" | "puxa" | "cruz" | "racha" | "encara" | "muralha";

type P3 = [number, number?, number?];

/**
 * Além dos nomes das juntas:
 *  `move`   desloca o corpo (x, y, z)
 *  `rear`   inclina o corpo de quem anda em quatro patas
 *  `arms`   os dois braços, espelhados; `fores` os antebraços
 *  `wings`  sobe as asas (raiz, ponta); `fold` recolhe para trás
 *  `squash` achata (negativo) ou estica
 */
type Pose = Partial<Record<string, P3>>;

const POSES: Record<Anim, [wind: Pose, hit: Pose]> = {
  bote: [
    { neck: [-0.7], head: [-0.25], jaw: [0.75], rear: [-0.12], move: [0, -0.08, -0.2], tail: [0.5], legBL: [0.25], legBR: [0.25], chest: [-0.35], arms: [-0.6, 0, 0.6], squash: [-0.15] },
    { neck: [0.65], head: [0.12], jaw: [0.05], rear: [0.1], move: [0, 0.02, 0.5], legFL: [-0.6], legFR: [-0.45], legBL: [0.55], legBR: [0.55], chest: [0.65], arms: [-1.3, 0, -0.1], tail: [-0.4], squash: [0.12] },
  ],
  garra: [
    { rear: [-0.45, -0.25], legFR: [-1.5], shinFR: [0.7], neck: [0.15, 0.25], head: [0.1], jaw: [0.4], move: [0, 0.06, -0.1], legL: [-0.9], legR: [-1.1], armR: [-1.1, 0, -0.9], armL: [-0.7, 0, 0.6], chest: [0, -0.6] },
    { rear: [0.12, 0.35], legFR: [-0.7], shinFR: [-0.2], neck: [0.1, -0.3], jaw: [0.3], move: [0, -0.04, 0.32], legL: [-1.5], legR: [-1.6], armR: [-1.3, 0, 0.9], armL: [0.3, 0, 0.3], chest: [0.25, 0.7] },
  ],
  chifrada: [
    { neck: [0.75], head: [0.55], rear: [0.12], move: [0, -0.06, -0.22], legFL: [0.2], legFR: [0.2], tail: [0.4], chest: [0.5], arms: [0.5, 0, 0.4] },
    { neck: [-0.75], head: [-0.4], rear: [-0.28], move: [0, 0.06, 0.45], legFL: [-0.55], legFR: [-0.55], legBL: [0.4], legBR: [0.4], jaw: [0.5], chest: [-0.35], arms: [-0.4, 0, 0.5] },
  ],
  corteD: [
    { chest: [-0.08, -0.85], body: [0, -0.22], head: [0, 0.7], armR: [-1.35, 0, -1.15], foreR: [-0.8], armL: [-0.5, 0, 0.35], foreL: [-0.6], legL: [-0.4], shinL: [0.25], legR: [0.3], move: [0, -0.04, -0.06], weapon: [-0.3], cape: [0.12, 0.2] },
    { chest: [0.24, 0.85], body: [0.05, 0.25], head: [0.05, -0.6], armR: [-1.35, 0, 0.75], foreR: [0.2], armL: [0.6, 0, 0.5], legL: [-0.65], shinL: [0.55], legR: [0.55], move: [0, -0.09, 0.2], weapon: [0.75], cape: [0.3, -0.25] },
  ],
  corteE: [
    { chest: [-0.05, 0.9], body: [0, 0.22], head: [0, -0.7], armR: [-1.4, 0, 0.95], foreR: [-0.9], armL: [-1.35, 0, 1.15], foreL: [-0.8], legR: [-0.4], shinR: [0.25], legL: [0.3], move: [0, -0.04, -0.06], weapon: [-0.2], cape: [0.12, -0.2] },
    { chest: [0.22, -0.8], body: [0.05, -0.25], head: [0.05, 0.6], armR: [-1.2, 0, -1.05], foreR: [0.2], armL: [-1.3, 0, -0.75], foreL: [0.2], legR: [-0.65], shinR: [0.55], legL: [0.55], move: [0, -0.09, 0.2], weapon: [0.75], cape: [0.3, 0.25] },
  ],
  cutelo: [
    { chest: [-0.42, -0.1], head: [0.3], arms: [-2.75, 0, 0.05], fores: [-0.7], legL: [-0.35], shinL: [0.35], legR: [0.25], move: [0, 0.07, -0.1], weapon: [-0.35], jaw: [0.4], cape: [0.3] },
    { chest: [0.8, 0.1], head: [-0.35], arms: [-0.85, 0, -0.15], fores: [0.3], legL: [-0.95], shinL: [0.95], legR: [0.6], move: [0, -0.26, 0.26], weapon: [1.15], jaw: [0.1], cape: [-0.25] },
  ],
  estocada: [
    { chest: [0.05, -0.75], head: [0, 0.65], armR: [0.75, 0, -0.35], foreR: [-1.45], armL: [-1.25, 0, 0.1], legL: [-0.35], shinL: [0.45], legR: [0.2], shinR: [0.3], move: [0, -0.12, -0.16], weapon: [1.0], neck: [-0.5] },
    { chest: [0.42, 0.55], head: [-0.2, -0.45], armR: [-1.65, 0, 0.1], foreR: [0.33], armL: [0.7, 0, 0.3], legL: [-0.95], shinL: [0.8], legR: [0.75], move: [0, -0.2, 0.42], weapon: [1.5], neck: [0.7] },
  ],
  abraco: [
    { chest: [-0.2], arms: [-1.25, 0, 1.05], fores: [-0.2], head: [-0.2], jaw: [0.6], legL: [-0.2], move: [0, 0, -0.08] },
    { chest: [0.45], arms: [-1.45, 0, -0.5], fores: [-0.7], head: [0.2], jaw: [0.05], legL: [-0.5], legR: [0.4], move: [0, -0.05, 0.36] },
  ],
  esmaga: [
    { squash: [-0.42], rear: [-0.3], neck: [-0.8], jaw: [0.5], move: [0, 0, -0.1], legBL: [0.3], legBR: [0.3] },
    { squash: [0.3], rear: [0.2], neck: [1.6], jaw: [0.9], move: [0, 0.08, 0.5] },
  ],
  pancada: [
    { rear: [-0.75], legFL: [-0.7], legFR: [-0.85], shinFL: [1.1], shinFR: [1.1], legBL: [0.65], legBR: [0.65], neck: [0.3], head: [0.2], jaw: [0.6], move: [0, 0.2, -0.12], chest: [-0.38], arms: [-2.8, 0, 0.25], fores: [-0.35], weapon: [-0.4], squash: [-0.3], legsL: [0, 0, 0.25], legsR: [0, 0, -0.25], wings: [0.6, 0.2], cape: [0.3] },
    { rear: [0.12], legFL: [0.1], legFR: [0.1], neck: [0.35], head: [0.1], jaw: [0.15], move: [0, -0.22, 0.1], chest: [0.85], arms: [-0.75, 0, 0.2], fores: [0.25], weapon: [1.1], legL: [-0.8], legR: [-0.55], shinL: [1.1], shinR: [1], squash: [-0.3], legsL: [0, 0, -0.3], legsR: [0, 0, 0.3], wings: [-0.5, -0.3], cape: [-0.3] },
  ],
  varrida: [
    { chest: [0.1, -1.15], body: [0, -0.3], head: [0, 0.8], arms: [-1.25, 0, 0.75], armR: [-1.25, 0, -1.2], legL: [-0.4], shinL: [0.4], legR: [0.3], move: [0, -0.1, -0.05], neck: [0.3, -0.9], weapon: [0.2], tail: [0, 0.8] },
    { chest: [0.25, 1.2], body: [0, 0.4], head: [0, -0.8], arms: [-1.35, 0, -0.35], armR: [-1.4, 0, 0.85], legL: [-0.6], shinL: [0.6], legR: [0.5], move: [0, -0.16, 0.18], neck: [0.35, 1.2], weapon: [0.8], tail: [0, -1] },
  ],
  cauda: [
    { tail: [0.35, 1.5], neck: [0.1, 0.7], head: [0, 0.3], body: [0, 0.25], move: [0, -0.1, 0], jaw: [0.3] },
    { tail: [0.1, -1.7], neck: [0.2, -0.5], head: [0, -0.2], move: [0, -0.06, 0], jaw: [0.6], arms: [-0.4, 0, 0.5] },
  ],
  ferrao: [
    { tail: [-1.1], body: [0.1], move: [0, -0.08, -0.22], arms: [-0.2, 0, 0.6], head: [-0.2], legsL: [0, 0, 0.12], legsR: [0, 0, -0.12], chest: [-0.2] },
    { tail: [2.3], body: [0.22], move: [0, 0.12, 0.34], arms: [0.1, 0, 0.9], head: [0.15], chest: [0.3] },
  ],
  boteA: [
    { neckA: [-1.5], headA: [0.1], jawA: [0.9], neckB: [-0.2, 0.4], neckC: [-0.2, -0.4], move: [0, 0.04, -0.12] },
    { neckA: [2.1], headA: [-0.55], jawA: [0], neckB: [-0.4, 0.5], neckC: [-0.4, -0.5], move: [0, -0.05, 0.3] },
  ],
  boteB: [
    { neckB: [-1.5, -0.2], headB: [0.1], jawB: [0.9], neckA: [-0.3, -0.4], move: [0, 0.04, -0.08] },
    { neckB: [2.1, -0.5], headB: [-0.55], jawB: [0], neckA: [-0.4, -0.5], move: [0, -0.05, 0.3] },
  ],
  boteC: [
    { neckC: [-1.5, 0.2], headC: [0.1], jawC: [0.9], neckA: [-1.2], jawA: [0.8], neckB: [-1.2], jawB: [0.8], move: [0, 0.08, -0.14] },
    { neckC: [2, 0.5], headC: [-0.5], neckA: [2], headA: [-0.5], neckB: [2, -0.5], headB: [-0.5], move: [0, -0.08, 0.36] },
  ],
  investida: [
    { neck: [0.4], head: [0.25], rear: [0.1], legFR: [-0.55], shinFR: [0.6], move: [0, -0.1, -0.26], chest: [0.35, 0.3], armR: [0.6, 0, -0.3], armL: [-1.3, 0, -0.2], foreL: [-0.9], legL: [-0.45], shinL: [0.55], legR: [0.35], squash: [-0.2], tail: [0.3], fold: [0.7], jaw: [0.3] },
    { neck: [0.6], head: [0.35], rear: [0.12], move: [0, -0.05, 0.2], chest: [0.7, 0.2], armR: [0.8, 0, -0.4], armL: [-1.5, 0, -0.3], foreL: [-0.8], squash: [0.14], fold: [0.9], tail: [-0.2], jaw: [0.6] },
  ],
  salto: [
    { rear: [0.15], neck: [-0.2], move: [0, -0.24, -0.12], legFL: [0.3], legFR: [0.3], legBL: [-0.5], legBR: [-0.5], shinBL: [0.6], shinBR: [0.6], legL: [-0.8], legR: [-0.8], shinL: [1.2], shinR: [1.2], chest: [0.5], arms: [0.7, 0, 0.3], squash: [-0.4], legsL: [0, 0, 0.35], legsR: [0, 0, -0.35] },
    { rear: [-0.25], neck: [0.2], jaw: [0.8], legFL: [-1.1], legFR: [-1], legBL: [0.9], legBR: [0.8], legL: [-0.9], legR: [0.4], shinL: [1.1], shinR: [0.9], chest: [-0.2], arms: [-2.7, 0, 0.2], fores: [-0.5], weapon: [-0.2], squash: [0.35], legsL: [0, 0, -0.35], legsR: [0, 0, 0.35], cape: [0.7] },
  ],
  rasante: [
    { wings: [0.85, 0.35], rear: [-0.3], neck: [0.2], body: [-0.2], move: [0, -0.1, 0], legL: [-0.4], legR: [-0.4], shinL: [0.6], shinR: [0.6], arms: [-0.4, 0, 0.6], chest: [-0.2], cape: [0.3] },
    { wings: [0.2, -0.3], fold: [0.85], rear: [0.5], body: [0.55], neck: [0.1], jaw: [0.7], legL: [-0.2], legR: [0.3], arms: [-1.6, 0, 0.1], weapon: [1.4], legFL: [-0.9], legFR: [-0.9], cape: [0.9], chest: [0.2] },
  ],
  tiro: [
    { chest: [0, -0.55], head: [0, 0.5], armR: [-1.5, 0, -0.35], foreR: [0.1], armL: [-1.45, 0, -0.55], foreL: [-1.3], weapon: [0.1], neck: [-0.5], jaw: [0.4], legL: [-0.25], legR: [0.2], move: [0, 0, -0.08], rear: [-0.2], tail: [0.4] },
    { chest: [0.08, -0.4], head: [0, 0.4], armR: [-1.6, 0, -0.2], foreR: [0.25], armL: [-0.9, 0, 0.7], foreL: [-0.6], weapon: [0.1], neck: [0.4], jaw: [0.8], move: [0, 0, 0.1], rear: [0.1], tail: [-0.3] },
  ],
  conjura: [
    { chest: [-0.28], head: [-0.35], arms: [-2.3, 0, 0.55], fores: [-0.3], weapon: [-0.6], move: [0, 0.08, 0], neck: [-0.6], jaw: [0.4], wings: [0.5, 0.2], squash: [0.2], rear: [-0.3], legFL: [-0.3], legsL: [0, 0, 0.15], legsR: [0, 0, -0.15], cape: [0.3], stalk: [-0.5] },
    { chest: [0.38], head: [0.1], arms: [-1.4, 0, 0.1], fores: [0.25], weapon: [0.4], move: [0, -0.04, 0.1], neck: [0.5], jaw: [0.9], wings: [-0.4, -0.2], squash: [-0.25], rear: [0.1], stalk: [0.8] },
  ],
  cospe: [
    { neck: [-0.9], head: [-0.3], jaw: [0.2], chest: [-0.4], arms: [0.3, 0, 0.5], rear: [-0.25], move: [0, 0.04, -0.14], squash: [-0.25], neckA: [-0.4], tail: [0.4] },
    { neck: [0.8], head: [-0.1], jaw: [1], chest: [0.6], arms: [0.6, 0, 0.4], rear: [0.1], move: [0, -0.05, 0.22], squash: [0.25] },
  ],
  sopro: [
    { neck: [-0.95], head: [-0.2], jaw: [0.25], chest: [-0.45], arms: [0.3, 0, 0.7], rear: [-0.3], move: [0, 0.08, -0.18], wings: [0.5, 0.2], legFL: [-0.2], tail: [0.4] },
    { neck: [0.6], head: [-0.1], jaw: [1.1], chest: [0.4], arms: [0.5, 0, 0.6], rear: [0.08], move: [0, -0.06, 0.16], wings: [0.25, 0.1], legFL: [-0.25], legFR: [-0.25] },
  ],
  feixe: [
    { chest: [-0.2], head: [-0.2], arms: [-1.9, 0, 0.9], fores: [-0.9], move: [0, 0.1, -0.05], weapon: [0.6], neck: [-0.6], jaw: [0.2], wings: [0.75, 0.3], tail: [-0.7], stalk: [-0.8] },
    { chest: [0.15], head: [0.1], arms: [-1.55, 0, -0.25], fores: [0.3], move: [0, 0.05, 0.1], weapon: [1.4], neck: [0.3], jaw: [1], wings: [0.55, 0.15], tail: [1.7], stalk: [1] },
  ],
  urro: [
    { chest: [0.4], head: [0.3], arms: [-0.5, 0, 0.2], fores: [-0.8], neck: [0.6], rear: [0.12], move: [0, -0.14, 0], wings: [-0.2, -0.4], squash: [-0.3], legFL: [0.2], legFR: [0.2], tail: [0.3] },
    { chest: [-0.45], head: [-0.6], jaw: [1], arms: [-0.7, 0, 1.25], fores: [-0.3], neck: [-0.7], rear: [-0.3], move: [0, 0.08, 0], wings: [0.75, 0.35], squash: [0.35], legFL: [-0.4], legFR: [-0.35], legBL: [0.25], legBR: [0.25], tail: [-0.5, 0], cape: [0.4], stalk: [-0.6] },
  ],
  giro: [
    { chest: [0.15, -1], arms: [-1.2, 0, 0.9], fores: [-0.2], move: [0, -0.12, 0], legL: [-0.4], legR: [0.3], shinL: [0.5], weapon: [0.4], wings: [0.3, 0], head: [0, 0.5] },
    { chest: [0.1, 0.3], arms: [-1.45, 0, 1.2], fores: [0.3], move: [0, -0.1, 0], legL: [-0.3], legR: [0.35], shinL: [0.4], shinR: [0.3], weapon: [0.9], wings: [0.05, 0.05], cape: [0.8] },
  ],
  some: [
    { arms: [-1.2, 0, -0.5], fores: [-1.5], chest: [0.4], head: [0.4], move: [0, -0.1, 0], fold: [0.4], squash: [-0.2] },
    { arms: [-1.2, 0, -0.5], fores: [-1.5], chest: [0.4], head: [0.4], move: [0, -0.1, 0], squash: [0.3] },
  ],
  mergulha: [
    { neck: [-0.9], head: [-0.3], jaw: [0.6], body: [-0.2], move: [0, 0.14, 0], rear: [-0.2], tail: [0.3], squash: [0.2] },
    { neck: [1.4], head: [0.4], body: [0.5], move: [0, -0.2, 0.2], squash: [-0.2] },
  ],
  guarda: [
    { armL: [-1.45, 0, -0.35], foreL: [-1.0], armR: [-0.4, 0, -0.2], foreR: [-0.9], chest: [0.25, 0.35], head: [0.1, -0.3], legL: [-0.5], legR: [0.3], shinL: [0.6], shinR: [0.3], move: [0, -0.16, 0], squash: [-0.25], body: [0.08], legsL: [0, 0, 0.35], legsR: [0, 0, -0.35] },
    { armL: [-1.55, 0, -0.35], foreL: [-0.8], armR: [-0.4, 0, -0.2], foreR: [-0.9], chest: [0.3, 0.35], head: [0.1, -0.3], legL: [-0.5], legR: [0.3], shinL: [0.6], shinR: [0.3], move: [0, -0.18, 0], squash: [-0.3], legsL: [0, 0, 0.4], legsR: [0, 0, -0.4] },
  ],
  asas: [
    { wings: [0.95, 0.45], chest: [-0.25], rear: [-0.35], neck: [-0.2], arms: [-0.4, 0, 0.8], move: [0, 0.06, -0.1], legFL: [-0.5], legFR: [-0.5], legL: [-0.3], legR: [-0.2], shinL: [0.6], shinR: [0.5] },
    { wings: [-0.75, -0.4], chest: [0.3], rear: [0.05], neck: [0.3], jaw: [0.7], arms: [-1.5, 0, 0.5], weapon: [0.8], move: [0, 0.14, 0.12], legL: [0.2], legR: [0.35] },
  ],
  crava: [
    { chest: [-0.35], arms: [-2.65, 0, -0.1], fores: [-0.5], weapon: [0.8], head: [0.2], move: [0, 0.08, -0.04], neck: [-0.4], rear: [-0.5], legFL: [-0.7], legFR: [-0.7], shinFL: [0.8], shinFR: [0.8], tail: [-0.5], squash: [0.2], jaw: [0.3] },
    { chest: [0.95], arms: [-0.6, 0, -0.1], fores: [-0.1], weapon: [1.5], head: [-0.2], move: [0, -0.38, 0.12], legL: [-1.35], shinL: [1.45], legR: [0.25], shinR: [1.2], neck: [0.8], rear: [0.1], tail: [2], squash: [-0.35], jaw: [0.5] },
  ],
  orbita: [
    { wings: [1.05, 0.5], rear: [-0.55], neck: [-0.4], legBL: [0.6], legBR: [0.6], move: [0, -0.16, 0], tail: [0.5], jaw: [0.5] },
    { body: [0, 0, 0], rear: [0.18], neck: [0.35, 0.9], head: [0.2, 0.35], jaw: [0.9], wings: [0.15, 0.1], tail: [-0.1, -0.7], legFL: [0.7], legFR: [0.7], legBL: [0.9], legBR: [0.9] },
  ],
  eclipse: [
    { rear: [-0.85], legFL: [-0.9], legFR: [-0.9], shinFL: [1.4], shinFR: [1.4], legBL: [0.75], legBR: [0.75], neck: [0.9], head: [0.8], wings: [-0.2, -1.1], move: [0, 0.24, -0.1], tail: [-0.5], chest: [0.6], arms: [-1.2, 0, -0.5] },
    { rear: [-0.95], legFL: [-1.2], legFR: [-1.2], legBL: [0.85], legBR: [0.85], neck: [-1.15], head: [-0.7], jaw: [1.25], wings: [1.15, 0.6], move: [0, 0.34, 0], tail: [0.4], chest: [-0.6], arms: [-2.2, 0, 1.3] },
  ],
  puxa: [
    { neck: [-0.9], head: [-0.4], jaw: [0.3], rear: [-0.35], wings: [0.9, 0.3], legFL: [-0.4], legFR: [-0.4], move: [0, 0.05, -0.2], chest: [-0.45], arms: [-1.5, 0, 0.9], fores: [0.4], tail: [0.4] },
    { neck: [0.35], head: [0.1], jaw: [1.35], rear: [0.12], wings: [-0.55, 0.5], legFL: [0.3], legFR: [0.3], legBL: [-0.3], legBR: [-0.3], move: [0, -0.18, 0.14], chest: [0.3], arms: [-1.5, 0, 0.2], fores: [-1.5], tail: [-0.3, 0.4] },
  ],
  cruz: [
    { chest: [0.5], head: [0.5], arms: [-1.1, 0, -0.6], fores: [-1.6], move: [0, -0.25, 0], jaw: [0.1], tail: [0.5] },
    { chest: [-0.25], head: [-0.5], arms: [-0.2, 0, 1.35], fores: [0.65], move: [0, 0.35, 0], jaw: [1.1], tail: [-0.2] },
  ],
  racha: [
    { chest: [0.85], head: [0.7], arms: [-1, 0, -0.7], fores: [-1.9], move: [0, -0.35, 0], jaw: [-0.2], tail: [0.6] },
    { chest: [-0.75], head: [-0.9], arms: [-0.9, 0, 1.5], fores: [-0.5], move: [0, 0.3, 0.1], jaw: [1.5], tail: [-0.35] },
  ],
  encara: [
    { chest: [0.5], head: [0.75], move: [0, -0.2, 0], neck: [0.3] },
    { chest: [-0.12], head: [-0.3], move: [0, 0.3, 0.1], neck: [0.1], jaw: [0.6] },
  ],
  muralha: [
    { chest: [-0.4, -0.5], head: [0, 0.4], arms: [-2, 0, 0.8], move: [0, 0.2, -0.2] },
    { chest: [0.4, 0.3], head: [-0.2, -0.2], arms: [-1.5, 0, 0.1], move: [0, -0.05, 0.25] },
  ],
};

type Hand = [x: number, y: number, z: number, tip: number, turn: number];
/** Mãos soltas de Ysmir: quanto cada uma sai do lugar ao armar e ao bater. */
const HANDS: Partial<Record<Anim, [windL: Hand, windR: Hand, hitL: Hand, hitR: Hand]>> = {
  boteA: [[-0.4, 1.5, 0.3, -0.5, 0], [0.1, 0.1, -0.2, 0, 0], [-0.8, -0.85, 1.9, 0.35, 0], [0.1, 0.2, -0.2, 0, 0]],
  boteB: [[-0.1, 0.2, -0.2, 0, 0], [0.4, 1.5, 0.3, -0.5, 0], [-0.1, 0.2, -0.2, 0, 0], [0.8, -0.85, 1.9, 0.35, 0]],
  pancada: [[-0.6, 1.9, 0.2, -0.6, 0], [0.6, 1.9, 0.2, -0.6, 0], [-0.75, -0.9, 1.7, 0.3, 0], [0.75, -0.9, 1.7, 0.3, 0]],
  abraco: [[0.9, 0.3, 0.9, 0, -1.5], [-0.9, 0.3, 0.9, 0, 1.5], [-0.95, 0.1, 1.5, 0, -1.5], [0.95, 0.1, 1.5, 0, 1.5]],
  crava: [[-0.5, 1.4, 0.3, 1.2, 0], [0.5, 1.4, 0.3, 1.2, 0], [-0.4, -1.05, 0.7, 1.5, 0], [0.4, -1.05, 0.7, 1.5, 0]],
  conjura: [[0.2, 1.5, 0, -1.4, 0.4], [-0.2, 1.5, 0, -1.4, -0.4], [0.5, 0.7, 0.8, -0.6, 0], [-0.5, 0.7, 0.8, -0.6, 0]],
  muralha: [[-0.5, 0.5, -0.7, -1.4, 0], [0.5, 0.5, -0.7, -1.4, 0], [-0.4, 0.5, 1.5, -1.4, 0], [0.4, 0.5, 1.5, -1.4, 0]],
  encara: [[-0.85, 0.95, 0.15, -1.4, 0], [0.85, 0.95, 0.15, -1.4, 0], [0.5, 1.1, 0.1, -1.4, 0.7], [-0.5, 1.1, 0.1, -1.4, -0.7]],
  eclipse: [[-0.9, 1.7, 0.2, -1.5, 0], [0.9, 1.7, 0.2, -1.5, 0], [0.9, 1.6, 0, -1.2, 0.5], [-0.9, 1.6, 0, -1.2, -0.5]],
  urro: [[-0.6, -0.4, 0.4, 0.4, 0], [0.6, -0.4, 0.4, 0.4, 0], [0.9, 0.8, 0, -0.9, 0.5], [-0.9, 0.8, 0, -0.9, -0.5]],
};

export const ANIMS = Object.keys(POSES) as Anim[];

export type PoseState = {
  t: number;
  dt: number;
  id: number;
  phase: number;
  speed: number;
  /** Está no ar (voo, salto, mergulho). */
  flying: boolean;
  /** Notou o alvo: postura de luta. */
  alert: boolean;
  boss?: boolean;
  /** Tempo até o impacto desta parte do combo. */
  until?: number;
  anim: Anim | null;
  /** Quanto armou e quanto bateu, 0 a 1. */
  wind: number;
  hit: number;
  /** Segundos desde que o golpe saiu, para os que giram. */
  since: number;
  hurt: number;
  /** Atordoado: 0 a 1. */
  daze: number;
  /** 0 vivo, 1 no chão. */
  dead: number;
  /** Inclinação de curva em voo. */
  bank?: number;
  /** Boss adormecido: 0 a 1. */
  asleep: number;
};

const TAU = Math.PI * 2;

function push(list: Joint[] | undefined, x: number, y: number, z: number, k: number) {
  if (!list) return;
  // Uma cadeia divide o giro entre os gomos.
  const s = k / list.length;
  for (const j of list) {
    j.tx += x * s;
    j.ty += y * s;
    j.tz += z * s;
  }
}

function all(list: Joint[] | undefined, x: number, y: number, z: number) {
  if (!list) return;
  for (const j of list) {
    j.tx += x;
    j.ty += y;
    j.tz += z;
  }
}

function apply(rig: MonsterRig, pose: Pose, k: number, squash: { v: number }) {
  if (k <= 0.001) return;
  const tag = rig.tags;
  for (const key in pose) {
    const [x, y = 0, z = 0] = pose[key]!;
    if (key === "move") {
      const b = tag.get("body")![0];
      b.mx += x * k;
      b.my += y * k;
      b.mz += z * k;
    } else if (key === "rear") {
      if (tag.has("legFL")) push(tag.get("body"), x, y, z, k);
    } else if (key === "arms") {
      push(tag.get("armL"), x, y, z, k);
      push(tag.get("armR"), x, -y, -z, k);
    } else if (key === "fores") {
      push(tag.get("foreL"), x, y, z, k);
      push(tag.get("foreR"), x, y, z, k);
    } else if (key === "wings") {
      all(tag.get("wingL"), 0, 0, x * k);
      all(tag.get("wingR"), 0, 0, -x * k);
      all(tag.get("tipL"), 0, 0, y * k);
      all(tag.get("tipR"), 0, 0, -y * k);
    } else if (key === "fold") {
      all(tag.get("wingL"), 0, x * k, 0);
      all(tag.get("wingR"), 0, -x * k, 0);
    } else if (key === "squash") squash.v += x * k;
    else if (key === "legsL" || key === "legsR") all(tag.get(key), x * k, y * k, z * k);
    // O corpo de quem tem quatro patas usa `rear`; `body` é dos outros.
    else if (key === "body" && tag.has("legFL")) push(tag.get("body"), 0, y, 0, k);
    else push(tag.get(key), x, y, z, k);
  }
}

/** O peito conduz o golpe. As pontas das asas, do manto e da cauda
 * continuam o movimento depois do contato. Não desloca a origem da colisão. */
function followThrough(rig: MonsterRig, s: PoseState) {
  const { tags, look } = rig;
  const body = tags.get("body")![0];
  const { hit, wind, since, anim } = s;
  const side = anim === "corteE" ? -1 : 1;
  const force = hit * Math.exp(-since * 6);
  const recoil = force * Math.sin(since * 22);
  const attack = anim === "corteD" || anim === "corteE" || anim === "varrida" || anim === "garra";
  if (attack) {
    body.tz += side * (wind * 0.09 - force * 0.15);
    push(tags.get("chest"), 0.12, 0.34 * side, 0, recoil);
    push(tags.get("head"), -0.05, -0.23 * side, 0, recoil);
    push(tags.get("weapon"), 0.32, 0, 0.19 * side, recoil);
    push(tags.get("foreR"), -0.22, 0, 0.15, wind);
  } else if (anim === "pancada" || anim === "cutelo" || anim === "crava") {
    body.my += 0.055 * wind - 0.08 * recoil;
    push(tags.get("weapon"), -0.35, 0, 0, recoil);
    push(tags.get("chest"), 0.15, 0, 0, recoil);
    push(tags.get("neck"), -0.31, 0, 0, recoil);
    for (const key of ["floatL", "floatR"]) {
      const hand = tags.get(key)?.[0];
      if (hand) hand.my -= 0.36 * recoil;
    }
  } else if (anim === "investida") {
    // O galope normal cessa ao entrar na pose. Aqui os cascos continuam
    // alternando sob o peito enquanto a investida percorre o chão.
    const stride = s.phase * 0.82;
    const run = hit * Math.min(1, s.speed / 4);
    for (const [i, leg] of ["FL", "FR", "BL", "BR"].entries()) {
      const u = stride + (i > 1 ? Math.PI : 0) + (i % 2) * 0.72;
      push(tags.get("leg" + leg), -0.61 * Math.sin(u), 0, 0, run);
      push(tags.get("shin" + leg), 0.78 * Math.max(0, Math.cos(u)), 0, 0, run);
    }
    body.my += 0.11 * Math.max(0, Math.sin(stride)) * run;
    push(tags.get("neck"), -0.11 * Math.cos(stride), 0, 0, run);
  } else if (look.a === "hidra") {
    for (const [i, neck] of ["neckA", "neckB", "neckC"].entries()) {
      const wave = Math.sin(since * 13 - i * 1.1);
      push(tags.get(neck), 0.24 * wave, 0.09 * Math.cos(i * 3 + since * 9), 0, force);
    }
  }

  for (const [name, sign] of [["L", 1], ["R", -1]] as const) {
    tags.get("wing" + name)?.forEach((j, i) => {
      j.tz += sign * (0.16 * wind - 0.4 * Math.sin(since * 16 - i * 0.66) * force);
    });
    tags.get("tip" + name)?.forEach((j, i) => {
      j.tz -= sign * 0.52 * Math.sin(since * 16 - i * 0.66 - 0.84) * force;
    });
  }
  tags.get("cape")?.forEach((j, i) => {
    j.ty -= side * 0.18 * Math.sin(since * 18 - i * 0.75) * force;
  });
  tags.get("tail")?.forEach((j, i) => {
    j.ty -= side * 0.14 * Math.sin(since * 16 - i * 0.86) * force;
  });
}

const sq = { v: 0 };

/** Posa o monstro. O motor já pôs `group` no lugar e virado para o lado certo. */
export function poseMonster(rig: MonsterRig, s: PoseState) {
  const { look, tags } = rig;
  // Antecipar a aceleração do braço pelo atraso das juntas. Assim o golpe
  // chega à marca no instante do dano, inclusive entre os cortes de um combo.
  if (s.boss && s.anim && s.until !== undefined && s.until < 0.12 && s.since < 0.09) {
    const u = Math.min(1, 1 - s.until / 0.12);
    const swing = u * u * (3 - 2 * u);
    s = { ...s, wind: s.wind * (1 - swing), hit: Math.max(s.hit, swing) };
  }
  const { t, id } = s;
  for (const j of rig.joints) j.tx = j.ty = j.tz = j.mx = j.my = j.mz = 0;
  sq.v = 0;
  const g = rig.group;
  const calm = 1 - Math.min(1, s.wind + s.hit);
  const live = 1 - s.dead;
  rig.pulse?.((s.wind * .48 + s.hit * .2) * live);
  const n = t + id * 1.7;
  const breathe = Math.sin(n * 1.8);
  const walk = Math.min(1, s.speed / 1.6) * live;
  const run = Math.min(1, s.speed / 5) * live;
  const ph = s.phase;
  const tag = (k: string) => tags.get(k);
  const body = tag("body")![0];

  // Respirar e olhar em volta.
  push(tag("chest"), breathe * 0.025, 0, 0, live);
  push(tag("neck"), breathe * 0.03, s.alert ? 0 : Math.sin(n * 0.5) * 0.3, 0, calm * live);
  push(tag("head"), s.alert ? 0.04 : 0, s.alert ? 0 : Math.sin(n * 0.43 + 1) * 0.35, Math.sin(n * 0.31) * 0.05, calm * live);
  tag("cape")?.forEach((j, i) => {
    j.tx += (i === 0 ? 0.08 + run * 0.6 : run * 0.12) + Math.sin(n * (2.4 + run * 5) - i * 1.1) * (0.04 + run * 0.08);
  });
  const chain = tag("tail");
  const sway = look.a === "cobra" ? 0.42 : look.a === "dragao" || look.a === "hidra" ? 0.13 : look.a === "alma" || look.a === "genio" ? 0.12 : 0.18;
  chain?.forEach((j, i) => {
    if (look.sting) j.tx += Math.sin(n * 1.6 - i * 0.5) * 0.03;
    else {
      j.ty += Math.sin(n * (look.a === "cobra" ? 3 + s.speed * 1.2 : 1.7 + run * 4) - i * 0.85) * sway * calm * live;
      if (look.a === "alma" || look.a === "genio") j.tx += 0.12 + run * 0.35 + Math.sin(n * 2.2 - i) * 0.1;
      if (look.a === "olho") {
        j.tx += Math.sin(n * 1.8 + i * 0.9) * 0.25 + run * 0.6;
        j.tz += Math.cos(n * 1.5 + i * 1.3) * 0.2;
      }
    }
  });
  tag("stalk")?.forEach((j, i) => {
    j.tx += Math.sin(n * 1.4 + i * 1.9) * 0.16;
    j.tz += Math.cos(n * 1.1 + i * 2.3) * 0.14;
  });
  tag("halo")?.forEach((j) => (j.tz += look.boss ? n * 0.25 : 0));

  if (tag("orb")) {
    const spin = n * .9 + Math.sin(s.phase) * .11 + s.wind * 1.2 + s.hit * 1.4;
    tag("orb")!.forEach((j, i) => {
      const a = spin + (i / 6) * TAU;
      const r = 0.48 + s.wind * -0.2 + s.hit * 0.5;
      j.mx = Math.sin(a) * r - j.px;
      j.mz = Math.cos(a) * r - j.pz;
      j.my = Math.sin(n * 2 + i) * 0.08;
      j.ty = a - j.ry;
      j.tx += s.hit * 0.9;
    });
  }

  // Locomoção por tipo de corpo.
  const quad = tags.has("legFL");
  if (quad && s.flying) {
    // Recolhe as patas em voo. O ciclo de corrida só volta no pouso.
    for (const L of ["FL", "FR", "BL", "BR"]) {
      push(tag(`leg${L}`), 0.5, 0, 0, calm);
      push(tag(`shin${L}`), 0.5, 0, 0, calm);
    }
    body.tx += run * 0.14 * calm;
  } else if (quad && look.a !== "sapo") {
    const gallop = Math.max(0, Math.min(1, (s.speed - 3.2) / 1.6)) * calm;
    const amp = (0.34 + run * 0.42) * walk * calm;
    const lag = (trot: number, gal: number) => ph + trot + (gal - trot) * gallop;
    const step = (leg: string, shin: string, p: number, back: number) => {
      push(tag(leg), -Math.sin(p) * amp, 0, 0, 1);
      push(tag(shin), Math.max(0, Math.cos(p)) * amp * 1.5 * back, 0, 0, 1);
    };
    step("legFL", "shinFL", lag(0, 0), 1);
    step("legFR", "shinFR", lag(Math.PI, 0.5), 1);
    step("legBL", "shinBL", lag(Math.PI, Math.PI), 1);
    step("legBR", "shinBR", lag(0, Math.PI + 0.5), 1);
    body.tx += Math.sin(ph + 0.6) * 0.12 * gallop;
    body.my += Math.abs(Math.sin(ph)) * 0.05 * walk + Math.max(0, Math.sin(ph)) * 0.1 * gallop;
    push(tag("neck"), -Math.sin(ph + 0.6) * 0.16 * gallop + run * 0.12, 0, 0, 1);
    if (look.low) body.ty += Math.sin(ph) * 0.14 * walk;
    if (s.alert && calm > 0.5 && walk < 0.4) {
      // Parado diante da presa: abaixa a cabeça e pisa no lugar.
      push(tag("neck"), 0.28, 0, 0, calm);
      body.my -= 0.04;
      push(tag("jaw"), 0.18 + Math.sin(n * 7) * 0.05, 0, 0, 1);
    }
  } else if (look.a === "sapo") {
    const hop = Math.max(0, Math.sin(ph * 0.8)) * walk * calm;
    body.my += hop * 0.55;
    body.tx -= hop * 0.3;
    for (const S of ["L", "R"]) {
      push(tag(`legB${S}`), hop * 1.3, 0, 0, 1);
      push(tag(`shinB${S}`), -hop * 0.6, 0, 0, 1);
      push(tag(`legF${S}`), hop * 0.7, 0, 0, 1);
    }
    sq.v += hop * 0.12 + breathe * 0.02;
    push(tag("jaw"), Math.max(0, Math.sin(n * 2.4)) * 0.07, 0, 0, calm);
  } else if (look.a === "aranha") {
    const count = look.legs ?? 8;
    for (let i = 0; i < count; i++) {
      const side = i % 2 ? -1 : 1;
      const p = ph * 1.4 + ((i >> 1) + (i % 2)) * Math.PI;
      const hip = tag(`leg${i}`)![0];
      hip.ty += Math.sin(p) * 0.34 * walk * side;
      hip.tz += Math.max(0, Math.cos(p)) * 0.34 * walk * side + Math.sin(n * 1.3 + i) * 0.02 * side;
    }
    body.my += Math.sin(n * 2) * 0.015 + Math.abs(Math.sin(ph * 1.4)) * 0.03 * walk;
    push(tag("abd"), breathe * 0.05, Math.sin(ph) * 0.1 * walk, 0, 1);
    if (look.claws) {
      const snip = Math.max(0, Math.sin(n * 3)) * 0.12 * (s.alert ? 1 : 0.3);
      push(tag("armL"), 0, 0, snip, calm);
      push(tag("armR"), 0, 0, -snip, calm);
    }
  } else if (look.a === "gosma") {
    const hop = Math.sin(ph * 0.9);
    body.my += Math.max(0, hop) * 0.32 * walk * calm;
    sq.v += (hop * 0.22 * walk + breathe * 0.05) * calm;
  } else if (look.a === "cobra" || look.a === "planta") {
    tag("neck")?.forEach((j, i) => {
      j.ty += Math.sin(n * 1.6 - i * 0.7) * 0.09 * calm;
      j.tx += Math.sin(n * 1.2 - i * 0.6) * 0.05 * calm + (s.alert ? -0.04 : 0);
    });
    push(tag("jaw"), 0.1 + Math.max(0, Math.sin(n * 1.7)) * 0.12, 0, 0, calm);
    if (look.a === "planta") {
      push(tag("armL"), Math.sin(n * 1.3) * 0.2, 0, 0.1, calm);
      push(tag("armR"), Math.cos(n * 1.2) * 0.2, 0, -0.1, calm);
    }
  } else if (tag("legL") && look.a !== "ave" && !s.flying) {
    // De pé: gente, bruto, árvore.
    const heavy = look.a === "bruto" || look.a === "arvore";
    const amp = (heavy ? 0.42 : 0.36 + run * 0.4) * walk * calm;
    const sn = Math.sin(ph);
    const cs = Math.cos(ph);
    const drag = look.limp ? 0.35 : 1;
    push(tag("legL"), -sn * amp, 0, 0, 1);
    push(tag("legR"), sn * amp * drag, 0, 0, 1);
    push(tag("shinL"), Math.max(0, cs) * amp * 1.5, 0, 0, 1);
    push(tag("shinR"), Math.max(0, -cs) * amp * 1.5 * drag, 0, 0, 1);
    push(tag("chest"), run * 0.16, sn * 0.14 * walk, heavy ? cs * 0.09 * walk : 0, calm);
    body.my += Math.abs(cs) * 0.045 * walk - (look.limp ? Math.max(0, sn) * 0.07 * walk : 0);
    if (look.limp) {
      // Zumbi e múmia: braços à frente, corpo torto.
      push(tag("armL"), -1.15 + Math.sin(n * 1.1) * 0.12, 0, -0.1, calm);
      push(tag("armR"), -0.85 + Math.sin(n * 1.3) * 0.15, 0, 0.05, calm);
      push(tag("head"), 0.15, 0, 0.32, calm);
      push(tag("chest"), 0.14, 0, -0.12, calm);
    } else {
      push(tag("armL"), sn * amp * 0.8, 0, 0, calm);
      push(tag("armR"), -sn * amp * 0.5, 0, 0, calm);
      if (s.alert && !heavy) {
        // Guarda: arma à frente, joelho dobrado.
        push(tag("armR"), -0.5, 0, 0.1, calm);
        push(tag("foreR"), -0.35, 0, 0, calm);
        push(tag("armL"), look.shield ? -0.9 : -0.35, 0, look.shield ? -0.25 : 0.05, calm);
        push(tag("foreL"), look.shield ? -0.6 : -0.5, 0, 0, calm);
        push(tag("legL"), -0.22, 0, 0, calm);
        push(tag("shinL"), 0.32, 0, 0, calm);
        push(tag("shinR"), 0.2, 0, 0, calm);
        body.my -= 0.035;
      }
      if (look.fur && s.alert) push(tag("chest"), 0.18, 0, 0, calm);
    }
  }

  // Asas: batem no ar, descansam no chão.
  if (tag("wingL")) {
    const bug = look.a === "inseto";
    const bird = look.a === "ave";
    const up = s.flying || bird || bug;
    const rate = bug ? 46 : look.bat ? 13 : look.a === "dragao" ? 5.5 : bird ? 8 : 6.5;
    const flap = Math.sin(n * rate);
    const late = Math.sin(n * rate - 0.9);
    const glide = bird && s.speed > 3 && Math.sin(n * 0.6) > 0.2 ? 0.25 : 1;
    const amp = (bug ? 0.7 : 0.55) * glide * (up ? 1 : 0) * calm * live;
    for (const [S, side] of [["L", 1], ["R", -1]] as const) {
      tag(`wing${S}`)!.forEach((j, i) => {
        j.tz += side * (flap * amp * (1 - i * 0.18) + (up ? 0.12 : 0.1 + breathe * 0.05));
        // No chão a asa dobra para trás.
        if (!up) j.ty += side * (look.boss && look.a === "gente" ? 0.35 : 0.75) * (1 - s.hit * 0.8) * (1 - s.wind * 0.6);
      });
      tag(`tip${S}`)?.forEach((j) => {
        j.tz += side * (late * amp * 0.8 - (up ? 0.05 : 0.55 * calm));
        if (!up) j.ty += side * 0.7 * calm;
      });
    }
    if (up && !bug) body.my -= flap * 0.05 * amp;
  }
  if (s.flying || look.a === "ave" || look.a === "inseto") {
    if (look.a === "gente") {
      push(tag("legL"), 0.32 + Math.sin(n * 1.6) * 0.06 + run * 0.3, 0, 0, calm);
      push(tag("legR"), 0.12 + Math.sin(n * 1.6 + 1) * 0.06 + run * 0.45, 0, 0, calm);
      push(tag("shinL"), 0.45, 0, 0, calm);
      push(tag("shinR"), 0.3, 0, 0, calm);
      push(tag("chest"), run * 0.35, 0, 0, calm);
      push(tag("armR"), -0.35, 0, -0.1, calm);
    } else if (!quad) body.tx += run * 0.3 * calm;
    if (look.a === "inseto") tag("legs")?.forEach((j, i) => (j.tx += 0.25 + Math.sin(n * 5 + i) * 0.1));
  }

  if (look.a === "alma" || look.a === "genio") {
    push(tag("armL"), Math.sin(n * 1.2) * 0.14 - (s.alert ? 0.45 : 0), 0, 0.05, calm);
    push(tag("armR"), Math.sin(n * 1.2 + 1.4) * 0.14 - (s.alert ? 0.3 : 0), 0, -0.05, calm);
    push(tag("chest"), run * 0.3, 0, 0, calm);
  }
  if (look.a === "hidra") {
    // Cada cabeça pensa por si.
    for (const [i, h] of ["A", "B", "C"].entries()) {
      push(tag(`neck${h}`), Math.sin(n * 1.1 + i * 2.1) * 0.22, Math.sin(n * 0.8 + i * 1.7) * 0.4, 0, calm);
      push(tag(`head${h}`), 0, Math.sin(n * 0.9 + i * 2.9) * 0.25, 0, calm);
      push(tag(`jaw${h}`), Math.max(0, Math.sin(n * 1.9 + i * 2)) * 0.25, 0, 0, calm);
    }
  }

  // O golpe.
  let whirl = 0;
  if (s.anim) {
    const [wind, hit] = POSES[s.anim];
    apply(rig, wind, s.wind, sq);
    apply(rig, hit, s.hit, sq);
    if (s.boss) followThrough(rig, s);
    // Treme no fim de armar: é o último aviso.
    if (s.wind > 0.7) {
      const q = (s.wind - 0.7) * 0.1;
      body.tz += Math.sin(t * 60) * q;
      push(tag("head"), 0, Math.sin(t * 47) * q, 0, 1);
    }
    if (s.anim === "giro" && s.hit > 0) whirl = s.since * 12.5;
    else if (s.anim === "cauda" && s.hit > 0) whirl = -Math.min(1, s.since / 0.42) * TAU;
    if ((s.anim === "sopro" || s.anim === "feixe" || s.anim === "urro") && s.hit > 0.8) {
      push(tag("head"), Math.sin(t * 38) * 0.04, Math.sin(t * 31) * 0.05, 0, 1);
    }
  }

  if (look.a === "caoOssario") {
    const open = (s.wind * 0.92 + 0.07 * (1 + breathe) * calm) * live;
    push(tag("ribsL"), 0, 0, open, 1);
    push(tag("ribsR"), 0, 0, -open, 1);
    push(tag("jaw"), 0.5 * s.wind + 0.06 * Math.sin(n * 11) * calm, 0, 0, live);
  } else if (look.a === "sineiroOco") {
    // A cabeça pende para trás e o badalo atravessa o arco no instante do golpe.
    const arc = Math.sin(ph) * 0.29 * walk + Math.sin(n * 1.1) * 0.11;
    push(tag("head"), 0.18 * s.wind - 0.32 * s.hit, 0, arc * calm, live);
    push(tag("clapper"), 0.31 * s.wind - 0.42 * s.hit + arc * calm, 0, -0.52 * arc * calm, live);
    // Compensa a rotação do golpe genérico para o cabo não atravessar o antebraço.
    if (s.anim === "pancada" || s.anim === "crava")
      push(tag("weapon"), 0.68 * s.wind - 1.12 * s.hit, 0, 0, live);
  } else if (look.a === "mariposaLuto") {
    const opening = live * (s.wind * 1.59 + s.hit * 0.58 + 0.28 * (1 + breathe) * calm);
    all(tag("lidUp"), -opening, 0, 0);
    all(tag("lidDown"), opening, 0, 0);
    tag("hooks")?.forEach((j, i) => {
      j.tx += (Math.sin(n * 5 + i * 1.2) * 0.17 * calm + s.wind * 0.39 - s.hit * 0.89) * live;
    });
  }

  if (look.a === "lacraia") {
    tag("tail")!.forEach((j, i) => {
      j.ty += Math.sin(s.phase * 1.1 - i * 0.75) * 0.3 * Math.min(1, run * 1.5) + Math.sin(n * 1.2 - i * 0.6) * 0.08 * calm * live;
    });
    // Onda de pernas correndo da cabeça ao rabo.
    for (const [side, set] of [[0, "legA"], [Math.PI, "legB"]] as const) tag(set)!.forEach((j, i) => (j.tx += Math.sin(s.phase * 2.4 + side - i * 0.8) * 0.55 * Math.min(1, run * 2) + s.dead * 1.2));
    push(tag("body"), s.alert && live ? -0.12 : 0, 0, 0, calm);
  }
  if (look.a === "veio" && live) {
    const jaw = tag("jaw")![0];
    jaw.tx = -Math.min(1, Math.abs(jaw.tx));
    // Calmo é só pedra; caçando, abre a boca e balança a cada passo.
    push(tag("jaw"), s.alert ? -0.35 - Math.abs(Math.sin(n * 5)) * 0.25 : 0, 0, 0, calm);
  }
  if (look.a === "fungo") {
    push(tag("head"), Math.sin(n * 1.8) * 0.05, 0, Math.sin(s.phase) * 0.16 * run, calm * live);
    push(tag("armL"), -0.4 - Math.sin(s.phase) * 0.5 * run, 0, 0, calm);
    push(tag("armR"), -0.4 + Math.sin(s.phase) * 0.5 * run, 0, 0, calm);
  }
  if (look.a === "tita") {
    for (const [i, S] of ["L", "R"].entries()) {
      const h = tag(`float${S}`)![0];
      const drift = calm * live;
      h.mx += Math.sin(n * 0.9 + i * 2) * 0.08 * drift;
      h.my += Math.sin(n * 1.4 + i * 1.6) * 0.14 * drift;
      h.mz += Math.cos(n * 1.1 + i * 2.4) * 0.1 * drift - run * 0.4;
      h.tz += Math.sin(n * 1.2 + i) * 0.12 * drift;
      const set = s.anim ? (HANDS[s.anim] ?? HANDS.conjura!) : null;
      if (set) {
        for (const [pose, k] of [[set[i], s.wind], [set[2 + i], s.hit]] as const) {
          h.mx += pose[0] * k;
          h.my += pose[1] * k;
          h.mz += pose[2] * k;
          h.tx += pose[3] * k;
          h.ty += pose[4] * k;
        }
      }
      h.my -= (s.daze * 0.9 + s.asleep * 1.1 + s.dead * 1.15) * 1;
      h.tx += s.daze * 0.4;
    }
  }
  if (look.a === "abismo" || look.a === "titereiro") {
    push(tag("chest"), run * 0.3, 0, 0, calm);
    push(tag("jaw"), 0.12 + Math.max(0, Math.sin(n * 1.7)) * 0.18, 0, 0, calm * live);
    tag("tail")?.forEach((j, i) => (j.tx += 0.08 + run * 0.3 + Math.sin(n * 2 - i * 0.7) * 0.09));
    push(tag("armL"), Math.sin(n * 1.1) * 0.12 - (s.alert ? 0.4 : 0), 0, 0.12, calm);
    push(tag("armR"), Math.sin(n * 1.1 + 1.4) * 0.12 - (s.alert ? 0.4 : 0), 0, -0.12, calm);
    // O par de baixo repete o de cima com atraso, em vez de copiar.
    for (const S of ["L", "R"]) {
      for (const part of ["arm", "fore"]) {
        const up = tag(`${part}${S}`)![0];
        const low = tag(`low${part}${S}`)![0];
        const late = part === "arm" ? Math.sin(n * 1.6 + (S === "L" ? 0 : 2)) * 0.12 * calm : 0;
        low.tx += up.tx * 0.7 + late;
        low.tz += up.tz * 0.75;
      }
    }
  }

  if (live && !s.boss) rig.secondary?.(rig, s);

  if (s.hurt > 0) {
    const k = Math.min(1, s.hurt * 8);
    const side = id % 2 ? 1 : -1;
    push(tag("chest"), -0.3, 0.3 * side, 0, k);
    push(tag("head"), -0.3, 0.4 * side, 0.2 * side, k);
    push(tag("neck"), -0.3, 0.3 * side, 0, k);
    if (quad) body.tz += 0.1 * side * k;
    sq.v -= 0.14 * k;
  }
  if (s.daze > 0) {
    const k = s.daze;
    push(tag("chest"), 0.55, 0, Math.sin(n * 2.2) * 0.12, k);
    push(tag("head"), 0.4, Math.sin(n * 2.6) * 0.2, 0.2, k);
    push(tag("neck"), 0.7, Math.sin(n * 2) * 0.2, 0, k);
    push(tag("armL"), 0.5, 0, 0.1, k);
    push(tag("armR"), 0.5, 0, -0.1, k);
    push(tag("legL"), -1.1, 0, 0, k);
    push(tag("shinL"), 1.5, 0, 0, k);
    push(tag("legR"), 0.15, 0, 0, k);
    push(tag("shinR"), 1.35, 0, 0, k);
    push(tag("legFL"), -0.7, 0, 0, k);
    push(tag("legFR"), -0.6, 0, 0, k);
    push(tag("shinFL"), 1.3, 0, 0, k);
    push(tag("shinFR"), 1.2, 0, 0, k);
    if (quad) body.tx += 0.22 * k;
    body.my -= (tags.has("legL") ? 0.3 : 0.14) * k;
    all(tag("wingL"), 0, 0, -0.5 * k);
    all(tag("wingR"), 0, 0, 0.5 * k);
  }
  if (s.asleep > 0) {
    const k = s.asleep;
    push(tag("neck"), 1.1, 0.4, 0, k);
    push(tag("head"), 0.5, 0, 0, k);
    push(tag("chest"), 0.6, 0, 0, k);
    push(tag("armL"), -0.5, 0, -0.1, k);
    push(tag("armR"), -0.5, 0, 0.1, k);
    push(tag("legL"), -1.35, 0, 0, k);
    push(tag("shinL"), 1.45, 0, 0, k);
    push(tag("legR"), 0.1, 0, 0, k);
    push(tag("shinR"), 1.5, 0, 0, k);
    for (const L of ["FL", "FR", "BL", "BR"]) {
      push(tag(`leg${L}`), -1.05, 0, 0, k);
      push(tag(`shin${L}`), 1.9, 0, 0, k);
    }
    body.my -= (tags.has("legL") ? 0.42 : quad ? body.py * 0.45 : 0.24) * k;
    all(tag("wingL"), 0, 0.5 * k, -0.35 * k);
    all(tag("wingR"), 0, -0.5 * k, 0.35 * k);
  }

  // Morte: cada corpo cai de um jeito.
  let pitch = 0;
  let roll = 0;
  let melt = 1;
  if (s.dead > 0) {
    const d = Math.min(1, s.dead * 1.7);
    const fall = d * d * (3 - 2 * d);
    const side = id % 2 ? 1 : -1;
    if (look.a === "gosma" || look.a === "nucleo") {
      melt = 1 - fall * 0.88;
      tag("orb")?.forEach((j) => {
        j.mx *= 1 + fall * 2;
        j.mz *= 1 + fall * 2;
        j.my -= fall * 0.7;
      });
    } else if (look.a === "aranha" && look.boss) {
      // O faraó desaba sobre as próprias patas, e a cauda cai por último.
      body.my -= fall * 0.38;
      all(tag("legsL"), 0, 0, fall * 0.5);
      all(tag("legsR"), 0, 0, -fall * 0.5);
      push(tag("chest"), 1.1, 0, 0.3 * side, fall);
      push(tag("tail"), -2.2, 0.8 * side, 0, fall * fall);
    } else if (look.a === "aranha") {
      // De barriga para cima, patas fechadas.
      roll = fall * Math.PI * 0.94 * side;
      // O corpo gira em volta do chão: descer no próprio eixo o traz de volta para cima.
      body.my -= fall * (body.py + 0.24);
      all(tag("legsL"), 0, 0, fall * 0.75);
      all(tag("legsR"), 0, 0, -fall * 0.75);
      push(tag("tail"), 1.6, 0, 0, fall);
    } else if (quad) {
      roll = fall * 1.45 * side;
      push(tag("neck"), 0.3, -0.5 * side, 0, fall);
      for (const L of ["FL", "FR", "BL", "BR"]) push(tag(`leg${L}`), L[0] === "F" ? -0.5 : 0.5, 0, 0, fall);
      push(tag("jaw"), 0.6, 0, 0, fall);
    } else if (look.a === "cobra" || look.a === "planta" || look.a === "hidra") {
      push(tag("neck"), 2.4, 0.9 * side, 0, fall);
      push(tag("jaw"), 0.7, 0, 0, fall);
      body.my -= fall * 0.2;
    } else if (look.a === "alma" || look.a === "genio" || look.a === "olho" || look.a === "abismo") {
      melt = 1 - fall * 0.6;
      push(tag("chest"), -0.6, 0, 0, fall);
      push(tag("arms"), -2, 0, 0, fall);
      whirl += fall * 5;
    } else if (look.a === "tita") {
      // Racha e desce: as mãos já caíram, o rosto olha para cima.
      body.my -= fall * 0.85;
      push(tag("chest"), -0.7, 0.3 * side, 0.25 * side, fall);
      push(tag("head"), -0.6, 0.4 * side, 0, fall);
    } else if (id % 3 === 0 && look.a !== "arvore") {
      // Cai de joelhos e depois de cara.
      const knee = Math.min(1, fall * 2);
      const face = Math.max(0, fall * 2 - 1);
      push(tag("legL"), -0.5 * knee, 0, 0, 1);
      push(tag("legR"), -0.4 * knee, 0, 0, 1);
      push(tag("shinL"), 1.9 * knee, 0, 0, 1);
      push(tag("shinR"), 1.8 * knee, 0, 0, 1);
      body.my -= 0.36 * knee * (1 - face);
      pitch = face * 1.5;
    } else {
      pitch = -fall * 1.5;
      push(tag("armL"), -1, 0, 1, fall);
      push(tag("armR"), -0.8, 0, -1, fall);
      push(tag("legL"), -0.4, 0, 0, fall);
      push(tag("head"), -0.4, 0, 0, fall);
    }
  }

  // Aproxima cada junta do alvo. Bater é mais rápido que voltar.
  const rate = s.hit > 0.05 && s.hit >= s.wind ? 34 : s.wind > 0 ? 15 : 11;
  const k = s.dt <= 0 ? 1 : 1 - Math.exp(-s.dt * rate);
  for (const j of rig.joints) {
    const r = j.o.rotation;
    const p = j.o.position;
    if (j.name.startsWith("orb") || j.name === "halo" || look.a === "inseto") {
      r.set(j.rx + j.tx, j.ry + j.ty, j.rz + j.tz);
      p.set(j.px + j.mx, j.py + j.my, j.pz + j.mz);
      continue;
    }
    r.x += (j.rx + j.tx - r.x) * k;
    r.y += (j.ry + j.ty - r.y) * k;
    r.z += (j.rz + j.tz - r.z) * k;
    if (rig.secondary || j === body || j.name.startsWith("float")) {
      p.x += (j.px + j.mx - p.x) * k;
      p.y += (j.py + j.my - p.y) * k;
      p.z += (j.pz + j.mz - p.z) * k;
    }
  }
  // Só o corpo mole achata de verdade; os outros dobram as juntas.
  const soft = look.a === "gosma" ? 1 : look.a === "sapo" || look.a === "nucleo" ? 0.5 : look.a === "aranha" ? 0.15 : 0;
  const want = Math.max(0.25, 1 + sq.v * soft) * melt;
  body.o.scale.y += (want - body.o.scale.y) * k;
  const wide = 1 / Math.sqrt(Math.max(0.35, melt < 1 ? Math.max(melt, 0.45) : want));
  body.o.scale.x += (wide - body.o.scale.x) * k;
  body.o.scale.z = body.o.scale.x;

  g.rotation.y += whirl;
  g.rotation.x = pitch;
  // Voando em círculo, o corpo inteiro inclina para dentro da curva.
  g.rotation.z = roll + (s.bank ?? 0);
  rig.updatePortrait?.();
}
