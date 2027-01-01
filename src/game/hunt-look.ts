import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { BOSS_BY_KIND, MONSTERS } from "@/game/bestiary";
import { DROPS } from "@/game/drops";
import { MATERIALS, RELICS } from "@/game/hunt-loot";

export type HuntRarity = "comum" | "raro" | "reliquia";

export const RARITY_NAME: Record<HuntRarity, string> = {
  comum: "Comum",
  raro: "Raro",
  reliquia: "Relíquia",
};

export const RARITY_COLOR: Record<HuntRarity, string> = {
  comum: "#c4b49a",
  raro: "#7eb6e8",
  reliquia: "#ffca68",
};

const rareAspect = new Set(["essencia", "placa"]);

export function huntRarity(id: string): HuntRarity | null {
  if (id.startsWith("reliquia:")) return "reliquia";
  const material = MATERIALS.find((entry) => entry.id === id);
  if (!material) return null;
  return rareAspect.has(material.aspect) ? "raro" : "comum";
}

export function huntSources(id: string): string[] {
  if (id.startsWith("reliquia:")) {
    const relic = Object.values(RELICS).find((entry) => entry.id === id);
    return relic ? [relic.boss] : [];
  }
  const names = new Set<string>();
  for (const [kind, table] of Object.entries(DROPS)) {
    if (!table.some((drop) => drop.id === id)) continue;
    names.add(RELICS[kind]?.boss ?? MONSTERS[kind]?.name ?? BOSS_BY_KIND[kind]?.name ?? kind);
  }
  return [...names];
}

export function huntLookText(id: string): string {
  const rarity = huntRarity(id);
  if (!rarity) return "";
  const sources = huntSources(id);
  const from = sources.length ? " Vem de " + sources.slice(0, 4).join(", ") + (sources.length > 4 ? " e outros." : ".") : "";
  return RARITY_NAME[rarity] + "." + from;
}

function mesh(...parts: THREE.BufferGeometry[]) {
  const geo = parts.length === 1 ? parts[0] : mergeGeometries(parts.map((part) => part.index ? part.toNonIndexed() : part))!;
  geo.computeBoundingBox();
  const box = geo.boundingBox!;
  geo.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
  geo.computeBoundingBox();
  return geo;
}

const fang = () => {
  const geo = new THREE.ConeGeometry(0.16, 0.72, 6);
  geo.rotateZ(-0.7);
  return geo;
};
const bone = () => mesh(
  new THREE.CylinderGeometry(0.07, 0.07, 0.62, 6).rotateZ(Math.PI / 2),
  new THREE.SphereGeometry(0.13, 6, 5).translate(-0.32, 0, 0),
  new THREE.SphereGeometry(0.13, 6, 5).translate(0.32, 0, 0),
);
const hide = () => mesh(
  new THREE.BoxGeometry(0.62, 0.08, 0.46),
  new THREE.BoxGeometry(0.5, 0.07, 0.34).translate(0.04, 0.08, 0.02).rotateZ(0.18),
);
const ball = (r: number, y = r) => new THREE.SphereGeometry(r, 8, 6).translate(0, y, 0);
const crystal = (h: number) => mesh(
  new THREE.OctahedronGeometry(0.22).scale(0.7, h, 0.7).translate(0, 0.28, 0),
  new THREE.OctahedronGeometry(0.12).scale(0.6, 1.2, 0.6).translate(0.16, 0.16, 0.04),
);

/** Uma silhueta por material e por relíquia. As geometrias nascem uma vez e são reaproveitadas. */
export function huntGeometry(id: string): THREE.BufferGeometry {
  switch (id) {
    case "caca:presa": return mesh(fang(), fang().rotateY(0.8).translate(0.12, 0, 0.04));
    case "caca:garra": return mesh(new THREE.ConeGeometry(0.12, 0.7, 5).rotateZ(-1.1), new THREE.ConeGeometry(0.1, 0.55, 5).rotateZ(-0.8).translate(0.14, 0, 0.08));
    case "caca:chifre": return mesh(new THREE.ConeGeometry(0.14, 0.78, 6).rotateZ(-0.45), new THREE.ConeGeometry(0.1, 0.42, 5).rotateZ(0.5).translate(0.16, 0.05, 0));
    case "caca:osso": return bone();
    case "caca:ferrao": return mesh(new THREE.ConeGeometry(0.1, 0.7, 5).rotateX(0.9), ball(0.16, 0.16).translate(0, 0, -0.18));
    case "caca:pele": return hide();
    case "caca:seda": return mesh(ball(0.28), new THREE.TorusGeometry(0.3, 0.025, 4, 10).rotateX(1.2), new THREE.TorusGeometry(0.22, 0.02, 4, 8).rotateY(0.8));
    case "caca:membrana": return mesh(new THREE.CircleGeometry(0.38, 7).rotateX(-Math.PI / 2.4), new THREE.CylinderGeometry(0.02, 0.02, 0.7, 4).rotateZ(0.4));
    case "caca:tecido": return mesh(new THREE.BoxGeometry(0.55, 0.05, 0.4), new THREE.BoxGeometry(0.42, 0.05, 0.28).translate(0.04, 0.06, 0).rotateY(0.3));
    case "caca:pena": return mesh(new THREE.ConeGeometry(0.12, 0.78, 5).scale(1, 1, 0.28).rotateZ(-0.5), new THREE.CylinderGeometry(0.015, 0.02, 0.7, 4).rotateZ(-0.5));
    case "caca:seiva": return mesh(ball(0.2), new THREE.SphereGeometry(0.1, 6, 5).translate(0.12, 0.12, 0.04));
    case "caca:gel": return mesh(ball(0.3), ball(0.16, 0.42).translate(0.08, 0, 0.02));
    case "caca:veneno": return mesh(ball(0.22), new THREE.CylinderGeometry(0.05, 0.08, 0.16, 6).translate(0, 0.4, 0));
    case "caca:espectro": return mesh(ball(0.2, 0.28), new THREE.ConeGeometry(0.16, 0.34, 6).translate(0, 0.08, 0));
    case "caca:brasa": return mesh(new THREE.DodecahedronGeometry(0.22), new THREE.ConeGeometry(0.1, 0.28, 5).translate(0, 0.28, 0));
    case "caca:luz": return mesh(ball(0.16, 0.2), new THREE.OctahedronGeometry(0.1).translate(0.16, 0.28, 0));
    case "caca:raio": return mesh(new THREE.OctahedronGeometry(0.18).scale(0.45, 1.4, 0.45).rotateZ(0.5), new THREE.OctahedronGeometry(0.1).translate(0.12, 0.1, 0));
    case "caca:casca": return mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.16, 6), new THREE.BoxGeometry(0.18, 0.22, 0.08).translate(0.08, 0.16, 0));
    case "caca:quitina": return mesh(new THREE.SphereGeometry(0.32, 7, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1.15));
    case "caca:escama": return mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.08, 5).scale(1, 1, 0.75), new THREE.CylinderGeometry(0.2, 0.24, 0.07, 5).translate(0.08, 0.08, 0.04));
    case "caca:malha": return mesh(new THREE.TorusGeometry(0.2, 0.05, 5, 10), new THREE.TorusGeometry(0.2, 0.05, 5, 10).rotateY(Math.PI / 2).translate(0.16, 0, 0));
    case "caca:cristal": return crystal(1.7);
    case "reliquia:galhardo": return mesh(new THREE.ConeGeometry(0.12, 0.7, 6).rotateZ(-0.6), new THREE.ConeGeometry(0.12, 0.7, 6).rotateZ(0.6), new THREE.TorusGeometry(0.22, 0.035, 4, 10).rotateX(Math.PI / 2).translate(0, 0.08, 0));
    case "reliquia:avo": return mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.05, 10), ball(0.1, 0.12));
    case "reliquia:oleiro": return mesh(new THREE.SphereGeometry(0.28, 8, 6, 0, Math.PI * 2, 0, Math.PI / 1.6), new THREE.BoxGeometry(0.22, 0.06, 0.04).translate(0, 0.16, 0.18));
    case "reliquia:viuvaLago": return mesh(ball(0.16, 0.22), new THREE.ConeGeometry(0.1, 0.22, 6).translate(0, 0.4, 0));
    case "reliquia:colecionador": return mesh(new THREE.TorusGeometry(0.22, 0.04, 5, 12).rotateX(1.1), ball(0.08, 0.1));
    case "reliquia:sacristao": return mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.28, 8), ball(0.07, 0.08).translate(0, -0.02, 0));
    case "reliquia:fornalha": return mesh(ball(0.22), new THREE.TorusGeometry(0.26, 0.035, 4, 10).rotateX(Math.PI / 2));
    case "reliquia:bossFloresta": return mesh(new THREE.TorusGeometry(0.26, 0.045, 5, 8), new THREE.ConeGeometry(0.07, 0.28, 5).translate(0, 0.28, 0.2), new THREE.ConeGeometry(0.07, 0.28, 5).translate(0.18, 0.24, -0.1));
    case "reliquia:bossPantano": return mesh(new THREE.ConeGeometry(0.12, 0.7, 5).rotateX(1.2), ball(0.12, 0.12).translate(0, 0, -0.28));
    case "reliquia:bossDeserto": return mesh(ball(0.22), new THREE.SphereGeometry(0.08, 6, 5).translate(0, 0.22, 0.16));
    case "reliquia:bossGelo": return mesh(fang().scale(1.2, 1.2, 1.2), crystal(1.1).scale(0.6, 0.6, 0.6).translate(0.16, 0, 0));
    case "reliquia:bossTrevas": return mesh(new THREE.ConeGeometry(0.16, 0.55, 6), ball(0.12, 0.08));
    case "reliquia:bossSagrado": return mesh(new THREE.ConeGeometry(0.1, 0.8, 5).scale(1, 1, 0.25).rotateZ(-0.3), ball(0.08, 0.1));
    case "reliquia:bossVulcao": return mesh(ball(0.24), crystal(0.8).scale(0.5, 0.5, 0.5));
    case "reliquia:secretoDragao": return mesh(new THREE.OctahedronGeometry(0.26), new THREE.TorusGeometry(0.34, 0.03, 4, 12).rotateX(0.6));
    case "reliquia:secretoDemonio": return mesh(fang().scale(1.3, 1.1, 1.3), fang().rotateY(Math.PI).translate(0.1, 0, 0));
    case "reliquia:secretoGelo": return crystal(2.1);
    case "reliquia:canglong": return mesh(ball(0.24), new THREE.TorusGeometry(0.3, 0.03, 4, 12).rotateX(0.4));
    case "reliquia:orvath": return mesh(ball(0.26), new THREE.SphereGeometry(0.1, 6, 5).translate(0, 0.26, 0.16));
    default: return crystal(1.4);
  }
}

export const HUNT_MODEL_IDS = [
  ...MATERIALS.map((item) => item.id),
  ...Object.values(RELICS).map((item) => item.id),
];

export function glowOf(rarity: HuntRarity) {
  if (rarity === "reliquia") return { emissive: 0.85, aura: 0.72, scale: 1.15 };
  if (rarity === "raro") return { emissive: 0.38, aura: 0.4, scale: 0.85 };
  return { emissive: 0.08, aura: 0.16, scale: 0.62 };
}
