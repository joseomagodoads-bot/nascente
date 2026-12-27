import { into, look, out, spring, type Rite, type Script, type Stage } from "@/game/rites/stage";
import { bossFloresta } from "@/game/rites/boss/floresta";
import { bossPantano } from "@/game/rites/boss/pantano";
import { bossDeserto } from "@/game/rites/boss/deserto";
import { bossGelo } from "@/game/rites/boss/gelo";
import { bossTrevas } from "@/game/rites/boss/trevas";
import { bossSagrado } from "@/game/rites/boss/sagrado";
import { bossVulcao } from "@/game/rites/boss/vulcao";
import { secretoDragao } from "@/game/rites/boss/dragao";
import { secretoDemonio } from "@/game/rites/boss/demonio";
import { secretoGelo } from "@/game/rites/boss/geloSecreto";

/** A ult de cada chefe: cenário, modelo e jeito de fugir são só dela. */
export const BOSS_RITES: Record<string, Rite> = { bossFloresta, bossPantano, bossDeserto, bossGelo, bossTrevas, bossSagrado, bossVulcao, secretoDragao, secretoDemonio, secretoGelo };

/** Uma peça de `rite` sobe atrás do chefe, paira e se desfaz: é o que aparece quando ele muda de forma. */
const rise = (names: string[], size: number, up: number, back: number, spin = 0) => function* (s: Stage, dur: number): Script {
  const g = s.group(), parts = names.map((n) => s.part(n, g, { alpha: 0.75 }));
  yield* s.go(dur, (u) => {
    g.position.set(0, up - size * 1.4 * (1 - spring(u * 2.6)), -back);
    g.scale.setScalar(size * (0.7 + 0.3 * out(u * 3)));
    g.rotation.y = Math.sin(u * 3) * 0.12;
    if (spin) g.rotation.z = u * spin;
    for (const p of parts) look(p, { gone: into((u - 0.65) / 0.35), heat: Math.max(0, 1 - u * 4) });
  });
};
export const OMENS: Record<string, (s: Stage, dur: number) => Script> = {
  bossFloresta: rise(["leg"], 0.8, 0, 6),
  bossPantano: rise(["head", "jaw"], 1.5, 7, 5),
  bossDeserto: rise(["pyramid", "crown"], 0.6, 9, 8),
  bossGelo: rise(["prow"], 1.2, 2, 6),
  bossTrevas: rise(["skull"], 1.6, 5, 5),
  bossSagrado: rise(["stamp"], 2.6, 3, 6),
  bossVulcao: rise(["core", "loop"], 2.6, 6, 6),
  secretoDragao: rise(["head"], 2.2, 7, 6),
  secretoDemonio: rise(["wheel"], 1, 6, 6),
  secretoGelo: rise(["frame", "pane"], 1.1, 0, 6),
};
