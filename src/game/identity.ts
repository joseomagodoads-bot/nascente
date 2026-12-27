import type { Soul } from "./content";
import { fitLook } from "./looks";
import { ROSTER } from "./roster";

/** Antes de escolher a raça, a classe sugere a aparência inicial. Depois da
 * escolha explícita, a classe só troca o equipamento e os golpes. */
export function selectClass(soul: Soul, cls: Soul["cls"], keepRace: boolean, customized = false): Soul {
  const preset = ROSTER.find(p => p.cls === cls)!;
  if (keepRace) return { ...soul, cls, look: customized ? soul.look : { ...soul.look, cape: preset.look.cape, head: preset.look.head } };
  return { ...soul, ...preset, look: { ...preset.look } };
}

export function selectRace(soul: Soul, race: Soul["race"], customized: boolean): Soul {
  if (race === soul.race) return soul;
  if (customized) return { ...soul, race, look: fitLook(soul.look, race) };
  const outfit = ROSTER.find(p => p.cls === soul.cls)!;
  const native = outfit.race === race ? outfit : ROSTER.find(p => p.race === race)!;
  return { ...soul, race, look: fitLook({ ...native.look,
    cape: outfit.look.cape, head: outfit.look.head, dye: outfit.look.dye }, race) };
}
