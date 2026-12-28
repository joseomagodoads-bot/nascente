import type { Soul } from "./content";
import { ROSTER } from "@/game/roster";

// A entrada só existe na compilação do site privado do dono. A autorização é
// feita pela hospedagem, nunca por um nome digitado, uma URL ou um save.
declare const __NASCENTE_OWNER__: boolean;
export const OWNER_EDITION = typeof __NASCENTE_OWNER__ !== "undefined" && __NASCENTE_OWNER__;

export function isDeveloper(soul?: { developer?: true }) {
  return OWNER_EDITION && soul?.developer === true;
}

export const DEV_NAME = "???";

export function developerSoul(): Soul {
  const knight = ROSTER.find(row => row.cls === "cavaleiroMorte")!;
  return {
    ...knight, developer: true, dom: "lamina", ranks: ["S", "S", "S", "S"],
    look: { ...knight.look, cape: 0 },
  };
}
