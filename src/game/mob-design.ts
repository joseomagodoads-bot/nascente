import type { Kit, Look, MonsterRig } from "./monster-kit";
import type { PoseState } from "./monster-pose";
import { sculptDepths, poseDepths } from "./mob-depths";
import { sculptClans, poseClans } from "./mob-clans";
import { sculptFauna, poseFauna } from "./mob-fauna";
import { sculptWild, poseWild } from "./mob-wild";

const depths = new Set([
  "fungo",
  "veio",
  "lacraia",
  "slimeCristal",
  "golemMinerio",
  "mineiro",
  "geodo",
]);
const fauna = new Set(["fera", "ave", "dragao", "cobra"]);
type Style = {
  sculpt: (k: Kit, l: Look) => void;
  pose: (kind: string, rig: MonsterRig, s: PoseState) => void;
};
const under: Style = { sculpt: sculptDepths, pose: poseDepths };
const animals: Style = { sculpt: sculptFauna, pose: poseFauna };
const clans: Style = { sculpt: sculptClans, pose: poseClans };
const wild: Style = { sculpt: sculptWild, pose: poseWild };

export function design(kind: string, look: Look) {
  if (look.boss || kind === "celestial" || kind.startsWith("ensaio")) return;
  if (depths.has(kind)) return under;
  if (fauna.has(look.a)) return animals;
  if (look.a === "gente" || look.a === "bruto") return clans;
  return wild;
}
