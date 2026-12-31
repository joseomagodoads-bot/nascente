import { Droplet, Heart, Shield, Swords, Wind, type LucideIcon } from "lucide-react";
import type { HudSnap } from "@/game/content";
import "./compact-hud.css";

function Meter({ label, value, max, icon: Icon, tone }: {
  label: string; value: number; max: number; icon?: LucideIcon;
  tone: "hp" | "mana" | "blood" | "stamina" | "xp";
}) {
  const amount = Math.max(0, Math.min(max, value));
  const fill = 100 * amount / Math.max(1, max);
  return <div className="nv-meter" data-tone={tone} data-low={tone === "hp" && fill < 25}
    role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={amount}>
    <i style={{ width: fill + "%" }}/>
    {Icon && <strong><Icon size={13} fill={tone === "stamina" ? "none" : "currentColor"} aria-hidden/>{amount}</strong>}
  </div>;
}

export function Experience({ hud }: { hud: HudSnap }) {
  return <div className="nv-level">
    <span>Nv. {hud.level}</span>
    <Meter label="Experiência" value={hud.xp} max={hud.xpNeed} tone="xp"/>
  </div>;
}

/** O fôlego e os avisos crescem para fora da barra. Os botões nunca mudam de lugar. */
export function CompactVitals({ hud, touch = false }: { hud: HudSnap; touch?: boolean }) {
  const blood = hud.res.name === "Sangue";
  const worn = hud.weaponLife !== null && hud.weaponLife <= .15 ? Math.ceil(hud.weaponLife * 100) : null;
  return <section className="nv-readout" aria-label="Estado do personagem">
    <div className="nv-life">
      <Meter label="Vida" value={Math.ceil(hud.hp)} max={hud.maxHp} tone="hp" icon={Heart}/>
      {!hud.build && <Meter label={hud.res.name} value={hud.res.amount} max={hud.res.max}
        tone={blood ? "blood" : "mana"} icon={Droplet}/>}
    </div>
    {touch && !hud.build && <Experience hud={hud}/>}
    {(hud.stamina < .999 || hud.shield > 0 || worn !== null) && <div className="nv-condition">
      {hud.stamina < .999 && <Meter label="Fôlego" value={Math.floor(hud.stamina * hud.stamMax)}
        max={hud.stamMax} tone="stamina" icon={Wind}/>}
      {hud.shield > 0 && <span aria-label="Barreira"><Shield size={14} aria-hidden/>+{Math.ceil(hud.shield * hud.maxHp)}</span>}
      {worn !== null && <span aria-label="Durabilidade da arma"><Swords size={14} aria-hidden/>{worn}%</span>}
    </div>}
  </section>;
}
