import type { RUIN_KINDS } from "@/game/bestiary";
import type { Place, Stage } from "@/game/puppets";
import { SPAWN_X, SPAWN_Z, WATER, type World } from "@/game/world";

type Kind = (typeof RUIN_KINDS)[number];
type Site = ReturnType<World["ruinsNear"]>[number];
type Watcher = Place & { alive: boolean };
type Visit = {
  kind: Kind;
  at: Place;
  name: string;
  warning: "bell" | "howl" | "crack";
};

const residents: Record<Site["kind"], Kind> = {
  catedral: "sineiroOco",
  sino: "sineiroOco",
  aqueduto: "mariposaLuto",
  ossuario: "caoOssario",
  casario: "caoOssario",
};

const distance = (a: Place, b: Place) => Math.hypot(a.x - b.x, a.z - b.z);
type Terrain = Pick<World, "ruined" | "ruinsNear" | "solid" | "cell" | "has">;

// A obra do jogador pode cobrir até o centro de uma ruína. Só acordar no chão livre.
function landing(w: Terrain, s: Site, p: Place): Place | undefined {
  for (const [dx, dz] of [
    [0, 0],
    [-2, 0],
    [2, 0],
    [0, 2],
    [0, -2],
    [3, 3],
    [-3, -3],
    [3, -3],
    [-3, 3],
  ]) {
    const x = s.x + dx,
      z = s.z + dz,
      y = s.y;
    if (!w.has(x, z) || y < WATER || Math.hypot(x + 0.5 - p.x, z + 0.5 - p.z) < 7) continue;
    if (w.solid(x, y - 1, z) && !w.cell(x, y, z) && !w.cell(x, y + 1, z) && !w.cell(x, y + 2, z))
      return { x: x + 0.5, y, z: z + 0.5 };
  }
}

/** Uma sentinela por vez. A vila e a cena do Titereiro têm prioridade sobre a exploração. */
export class RuinWatch<T extends Watcher> {
  private active?: { mob: T; home: Place; key: string };
  private readonly quietUntil = new Map<string, number>();
  private checkAt = 0;
  private resumeAt = 0;

  /** true suspende o relógio da cena até o fim da luta e das últimas áreas de dano. */
  step(
    now: number,
    world: Terrain,
    hero: Place & { dead: boolean },
    puppet: { stage: Stage; body: Place },
    wake: (visit: Visit) => T,
    retire: (mob: T) => void,
  ): boolean {
    if (!world.ruined) return false;
    const camp = Math.hypot(hero.x - SPAWN_X, hero.z - SPAWN_Z);
    if (this.active) {
      const { mob, home, key } = this.active;
      if (
        mob.alive &&
        !hero.dead &&
        camp > 9 &&
        distance(hero, home) < 42 &&
        distance(hero, mob) < 40 &&
        Math.abs(home.y - hero.y) < 14
      )
        return true;
      const fled = mob.alive;
      if (fled) retire(mob);
      this.active = undefined;
      this.quietUntil.set(key, now + (fled ? 36 : 180));
      this.resumeAt = now + 4;
      this.checkAt = now + 7;
    }
    if (now < this.resumeAt) return true;
    if (hero.dead || camp < 13 || now < this.checkAt) return false;
    if (
      puppet.stage !== "espera" &&
      !(puppet.stage === "passeia" && distance(puppet.body, hero) > 26)
    )
      return false;
    this.checkAt = now + 0.4;
    for (const [key, until] of this.quietUntil) if (until <= now) this.quietUntil.delete(key);
    for (const site of world.ruinsNear(hero.x, hero.z, 22)) {
      if (Math.abs(site.y - hero.y) > 6) continue;
      const key = site.x + "/" + site.z;
      if (this.quietUntil.has(key)) continue;
      const at = landing(world, site, hero);
      if (!at) continue;
      const kind = residents[site.kind];
      const warning = kind === "sineiroOco" ? "bell" : kind === "caoOssario" ? "howl" : "crack";
      const mob = wake({ kind, at, warning, name: site.name });
      this.active = { mob, home: at, key };
      return true;
    }
    return false;
  }
}
