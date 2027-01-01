// Exercita a compilação Solo no navegador sem publicar nem abrir uma porta.
// Apenas a cópia em memória expõe o motor e permite avançar um passo de cada vez.
import { execFileSync } from 'node:child_process';
import { chromium } from "playwright";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve, sep, extname } from "node:path";
import assert from "node:assert/strict";

execFileSync(process.execPath, [fileURLToPath(new URL("./solo.mjs",import.meta.url)), "--owner"], {stdio:"inherit"});
const dist = fileURLToPath(new URL("../privado/qa/", import.meta.url));
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".woff2": "font/woff2",
  ".css": "text/css",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.setDefaultTimeout(90000);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== "http://127.0.0.1:8087") return route.abort();
    const path = resolve(
      dist,
      "." + (url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname)),
    );
    if (!path.startsWith(resolve(dist) + sep)) return route.abort();
    let body = await readFile(path).catch(() => null);
    if (!body) return route.fulfill({ status: 404, body: "" });
    if (url.pathname.startsWith("/assets/index-") && path.endsWith(".js")) {
      const call = "this.renderer.setAnimationLoop(()=>this.frame())";
      assert.ok(
        body.includes(call),
        "Confira a inicialização do renderer na nova versão do empacotador.",
      );
      body = body.toString("utf8").replace(call, "window.G=this");
    }
    return route.fulfill({
      status: 200,
      body,
      contentType: mime[extname(path)] || "application/octet-stream",
    });
  });
  await page.addInitScript(() => {
    localStorage.setItem(
      "nascente-prefs-v1",
      JSON.stringify({ quality: "minima", muted: true, steady: true, compactHud: true }),
    );
  });
  await page.goto("http://127.0.0.1:8087/", { waitUntil: "domcontentloaded" });
  await page.locator(".nv-owner").click();
  await page.getByText("Treinos e visitas", { exact: true }).first().click();
  await page.getByText("Leve", { exact: true }).first().click();
  await page.waitForFunction(() => !!window.G);
  const results = await page.evaluate(() => {
    const g = G,
      p = g.player,
      results = {};
    const run = (n = 1) => {
      for (let i = 0; i < n; i++) g.step(1 / 60);
    };
    const record = (label, ok, v) => {
      results[label] = [!!ok, v];
    };
    const reset = () => {
      g.resetSparring();
      p.invuln = 0;
      return g.partner;
    };
    const hit = (m, k = "blade", dmg = 29, front = true) =>
      g.hurtPlayer(dmg, m, false, "golpe", undefined, { kind: k, dx: 0, dz: front ? -1 : 1 });
    const touch = (m, basic = true, melee = true) =>
      g.hurtMob(m, 10, 0, 0, basic, false, "hero", melee);
    let m = reset();
    let d = g.defense;
    let limit = 270;
    while (limit-- > 0 && !(m.act && m.act.t >= m.act.wind - 0.13)) run();
    const wind = m.act?.wind;
    g.pressGuard(true);
    run(2);
    g.pressGuard(false);
    const v = [];
    for (let i = 0; i < 13; i++) {
      run();
      v.push([d.raised.toFixed(2), d.deflecting, m.act?.t.toFixed(2), d.riposte.toFixed(2), p.hp]);
    }
    record("duelo.aparar", p.hp === p.maxHp && d.riposte > 0.9 && m.stun > 0.9 && !m.act, [
      wind,
      p.stamina,
      d.riposte,
      m.stun,
      v,
    ]);
    const before = m.hp;
    g.beginAttack();
    g.releaseAttack();
    run(20);
    record("duelo.riposta", before - m.hp > 24 && !d.riposte, [before - m.hp, d.riposte]);
    m = reset();
    d = g.defense;
    p.stamina = 1;
    record(
      "ataque sem saldo",
      !g.basicAttack() && !g.startRoll({ x: 0, y: 1 }) && !g.jump(),
      p.stamina,
    );
    p.stamina = 15;
    g.basicAttack();
    g.setBuild(true);
    run(10);
    record("construção bloqueada", !g.build, [g.build, p.poseT]);
    record("esgotamento", p.stamina === 0 && d.exhausted, [p.stamina, d.exhausted, p.stamWait]);
    run(44);
    record("pausa a 900 ms", p.stamina === 0, p.stamina);
    run(38);
    record("fôlego abaixo de 18%", p.stamina > 0 && d.exhausted, [p.stamina, d.exhausted]);
    run(7);
    record("recarga", p.stamina > 0 && !d.exhausted, [p.stamina, d.exhausted]);
    m = reset();
    d = g.defense;
    g.pressGuard(true);
    run(30);
    const bal = p.stamina;
    hit(m);
    record("bloqueio", p.hp < p.maxHp && p.hp > p.maxHp - 10 && p.stamina < bal, [
      p.maxHp - p.hp,
      bal - p.stamina,
    ]);
    m = reset();
    d = g.defense;
    g.pressGuard(true);
    run(28);
    p.stamina = 2;
    hit(m, "crush");
    record(
      "quebra",
      d.broken && d.stun > 1 && p.stamina === 0 && !g.basicAttack() && !g.startRoll({ x: 1, y: 0 }),
      [d.stun, p.hp, p.stamina],
    );
    m = reset();
    d = g.defense;
    g.pressGuard(true);
    run(28);
    const bal2 = p.stamina;
    hit(m, "blade", 32, false);
    record("costas vulneráveis", p.hp < p.maxHp - 13 && p.stamina === bal2, [p.hp, p.stamina]);
    m = reset();
    d = g.defense;
    Object.assign(m, { x: p.x, z: p.z - 1.6, yaw: 0, stun: 0 });
    const a = touch(m),
      b = touch(m);
    record("costas uma vez", a >= b * 2 && b > 0, [a, b]);
    m = reset();
    d = g.defense;
    Object.assign(m, { x: p.x, z: p.z - 1.5, yaw: Math.PI });
    d.target = m.id;
    d.riposte = 1;
    const c = touch(m, false, false),
      e = touch(m),
      f = touch(m);
    record("riposta só na lâmina", c === f && e > f * 2.9 && !d.riposte, [c, e, f]);
    m = reset();
    d = g.defense;
    g.basicAttack(true);
    p.poseT = 0.36;
    hit(m, "crush", 55);
    const bracket = [d.braced, p.hp, d.stun, p.poseT];
    run(13);
    record(
      "hiperarmadura",
      bracket[0] && bracket[1] < p.maxHp && bracket[2] === 0 && d.stun > 0 && !g.swing,
      [bracket, d.stun, p.poseT],
    );
    m = reset();
    d = g.defense;
    g.basicAttack(false);
    p.poseT = 0.14;
    hit(m, "crush", 55);
    record("interrupção", d.stun > 0 && !g.swing && p.poseT === 0, [d.stun, p.poseT]);
    m = reset();
    const rollSample = {};
    for (const n of [1, 2, 22, 23]) {
      m = reset();
      g.startRoll({ x: 1, y: 0 });
      run(n);
      hit(m, "area");
      rollSample[n] = [g.rollSafe(), p.hp === p.maxHp, p.rollT];
    }
    record(
      "limites do roll",
      Object.values(rollSample).every(([r, h], i) => r === h && r === (i === 1 || i === 2)),
      rollSample,
    );
    m = reset();
    g.startRoll({ x: 0, y: 1 });
    run(7);
    g.hurtPlayer(4, m, true, "sangue", undefined, { kind: "tick", dx: 0, dz: 0 });
    record("sangramento atravessa esquiva", p.hp < p.maxHp, p.hp);
    m = reset();
    g.hurtMob(m, 99999, 0, 0, false, false, "hero", false);
    run(140);
    record("reinício após vitória", g.partner.alive && g.partner.hp === 270 && p.hp === p.maxHp, [
      p.hp,
      g.partner.hp,
      g.lock,
      g.partner.id,
    ]);
    for (const [key, sign] of [
      ["KeyA", -1],
      ["KeyD", 1],
    ]) {
      m = reset();
      g.keys.add("KeyW");
      g.keys.add(key);
      const startX = p.x,
        startZ = p.z;
      run(9);
      g.keys.clear();
      record("passo " + key, sign * (p.x - startX) > 0.12 && p.z < startZ, [
        p.x - startX,
        p.z - startZ,
      ]);
    }
    record(
      "treino isolado",
      !g.save.soul.developer && Object.keys(localStorage).every((k) => k === "nascente-prefs-v1"),
      Object.keys(localStorage),
    );
    return results;
  });
  for (const [key, [ok, info]] of Object.entries(results))
    console.log(ok ? "OK" : "FALHOU", key, ok ? "" : info);
  assert.deepEqual(errors, []);
  assert.ok(
    Object.values(results).every(([ok]) => ok),
    "Falhou um cenário do duelo",
  );
  console.log(Object.keys(results).length, "cenários passaram");
} finally {
  await browser.close();
}
