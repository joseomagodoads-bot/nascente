/* eslint-disable @typescript-eslint/no-require-imports */
// Abre o aplicativo já instalado, nasce, anda, sai pelo menu e confere se o save voltou.
// Uso: node smoke.cjs <Nascente.exe> <pasta das telas>
const { _electron } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const { version } = require("./package.json");

const [exe, shots] = process.argv.slice(2);
const faults = [];

async function launch() {
  // A máquina de teste não tem placa de vídeo: o desenho sai pelo processador.
  const app = await _electron.launch({ executablePath: exe, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const page = await app.firstWindow();
  page.on("pageerror", (e) => faults.push(String(e)));
  page.on("requestfailed", (r) => faults.push(r.url()));
  await page.waitForSelector("button");
  assert.equal(await app.evaluate(({ app }) => app.getVersion()), version, "versão do instalador");
  assert.equal(await page.locator('meta[name="game-revision"]').getAttribute("content"), version, "versão do jogo");
  const catalog = await page.evaluate(async () => (await fetch("/versao.json")).json());
  assert.equal(catalog.version, version + "-solo.1");
  assert.equal(catalog.edition, "solo");
  assert.equal(await page.locator(".nv-owner").count(), 0);
  return { app, page };
}

const press = (page, text) => page.getByRole("button", { name: text }).first().click({ timeout: 60_000 });
const readSave = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("nascente-save-v1") ?? "null"));

async function main() {
  let { app, page } = await launch();
  const { esculturas } = await import("../src/game/esculturas.ts");
  const loaded = await page.evaluate(async names => {
    for (const name of names) {
      const res = await fetch("/modelos/" + name);
      if (!res.ok) return name;
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (bytes.length < 1000 || (bytes[0] !== 31 && bytes[0] !== 103)) return name;
    }
    return true;
  }, Object.values(esculturas));
  assert.equal(loaded, true, "As esculturas devem abrir no protocolo do instalador.");
  await page.waitForTimeout(2000);
  await page.screenshot({ path: path.join(shots, "1-inicio.png"), timeout: 60_000 });
  await press(page, "Entrar no mundo");
  await press(page, "Nascer");
  await page.waitForFunction(() => localStorage.getItem("nascente-save-v1"), null, { timeout: 90_000 });
  await page.keyboard.down("w");
  await page.waitForTimeout(3000);
  await page.keyboard.up("w");
  await page.screenshot({ path: path.join(shots, "2-mundo.png"), timeout: 60_000 });
  await page.keyboard.press("m");
  const closed = app.waitForEvent("close");
  await press(page, "Salvar e sair");
  await closed;

  ({ app, page } = await launch());
  const save = await readSave(page);
  assert.ok(save?.soul?.cls, "o save não voltou");
  await page.getByRole("button", { name: "Continuar" }).first().waitFor();
  await page.screenshot({ path: path.join(shots, "3-continuar.png"), timeout: 60_000 });
  await app.close();
  assert.deepEqual(faults, []);
  console.log("ok", save.soul.race, save.soul.cls);
}

main().catch((err) => {
  console.error(err, faults);
  process.exit(1);
});
