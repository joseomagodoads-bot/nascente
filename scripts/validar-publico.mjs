// Verifica as saídas que o jogador recebe. Nenhum acesso de teste é injetado no motor.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve, sep, extname } from "node:path";

const dist = fileURLToPath(new URL("../dist-solo/", import.meta.url));
const version = JSON.parse(await readFile(dist+"versao.json", "utf8"));
assert.equal(version.edition, "solo");
assert.equal(version.multiplayer, false);
const origin = "http://127.0.0.1:8087";
const mime = {".html":"text/html; charset=utf-8",".js":"text/javascript",".css":"text/css",
  ".woff2":"font/woff2",".webp":"image/webp",".png":"image/png",".svg":"image/svg+xml",".json":"application/json"};
const offline = new URL("../Nascente.html", import.meta.url);
const browser = await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH || undefined,
  headless:true, args:["--enable-unsafe-swiftshader","--allow-file-access-from-files"]
});
const shortcuts = "?treinos=1&aberturas=1&materiais=1&developer=1&owner=1&dev=1";
const privateMenu = ".nv-owner,.nv-trials,.nv-private-hero,.nv-reel-entry,.nv-yard-entry,.nv-material-link";
const privateText = /treino|treinar|desenvolvedor|oficina de construção|aberturas dos chefes|teste d[oea]|invocar canglong/i;
// A mesma partida em voo, sem ferramentas de desenvolvedor ou mudanças no motor.
let inOrbit;
async function checkOrbit(page, mobile, press) {
  if (!inOrbit) inOrbit = await page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem("nascente-save-v1"));
    save.y = 880;
    save.inFlight = true;
    save.gear.items.asas = 1;
    return {save, edits: localStorage.getItem("nascente-obras-v1")};
  });
  await page.addInitScript(({save, edits}) => {
    localStorage.setItem("nascente-save-v1", JSON.stringify(save));
    localStorage.setItem("nascente-obras-v1", edits);
  }, inOrbit);
  await page.reload({waitUntil:"domcontentloaded"});
  await press(page.getByText("Continuar", {exact:true}).first());
  const view = name => page.locator('[data-sky="' + name + '"]');
  await view("solar").waitFor();
  assert.match(await page.locator(".nv-flight-readout").innerText(), /880/);
  for (const name of ["solar","lunar","world"]) {
    if (mobile) await press(view(name));
    else await page.keyboard.press("o");
    await page.locator('[data-sky="' + name + '"][aria-pressed=true]').waitFor();
  }
  if (mobile) {
    // O primeiro comando de um teclado conectado também deve contar.
    await page.keyboard.press("o");
    await page.locator('.nv-run[data-device="desk"] [data-sky="solar"][aria-pressed=true]').waitFor();
    await press(view("lunar"));
    await page.locator('.nv-run[data-device="touch"] [data-sky="lunar"][aria-pressed=true]').waitFor();
  }
}
try {
  for(const mode of ["PC","celular","offline"]) {
    const mobile = mode === "celular";
    const page = await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1240,height:720},
      isMobile:mobile, hasTouch:mobile});
    page.setDefaultTimeout(90000);
    const errors = [];
    page.on("pageerror", e=>errors.push(e.message));
    if (mode !== "offline") await page.route("**/*", async route=>{
      const url = new URL(route.request().url());
      if(url.origin !== origin) return route.abort();
      const path = resolve(dist, "."+(url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname)));
      if(!path.startsWith(resolve(dist)+sep)) return route.abort();
      const body = await readFile(path).catch(()=>null);
      if(!body) return route.fulfill({status:404,body:""});
      await route.fulfill({body,contentType:mime[extname(path)] || "application/octet-stream"});
    });
    await page.addInitScript(()=>{
      window.__NASCENTE_OWNER__ = true;
      localStorage.setItem("nascente-dev-save-v1", '{"developer":true,"training":true}');
      localStorage.setItem("nascente-prefs-v1",JSON.stringify({quality:"minima",muted:true,steady:true,compactHud:true}));
    });
    const verify = async()=>{
      assert.equal(await page.locator(privateMenu).count(),0);
      assert.doesNotMatch(await page.locator("body").innerText(),privateText);
      assert.equal(await page.evaluate(()=>typeof window.__controlsTest),"undefined");
      assert.equal(await page.evaluate(()=>localStorage.getItem("nascente-dev-save-v1")),'{"developer":true,"training":true}');
      assert.deepEqual(errors,[]);
    };
    const press = async locator=>mobile ? locator.tap() : locator.click();
    const play = page.getByText("Entrar no mundo",{exact:true});
    try {
      await page.goto((mode==="offline"?offline.href:origin+"/")+shortcuts,{waitUntil:"domcontentloaded"});
      await play.waitFor();
      await verify();
      assert.doesNotMatch(await page.locator("nav.nv-links").innerText(),/oficina|projetos|blocos|materiais/i);
      if(mode==="offline") assert.equal(await page.locator('script[src^="offline/"]').count(),7);
      await press(page.getByText("Como jogar",{exact:true}));
      const close = page.getByRole("button",{name:"Fechar",exact:true});
      await close.waitFor();
      await verify();
      await press(close);
      if(mode !== "offline"){
        await press(play);
        await press(page.getByRole("button",{name:"Nascer",exact:true}));
        await page.locator(".nv-duel").first().waitFor({state:"visible"});
        const costs = page.locator(mobile ? ".nv-touch-actions .nv-cost" : ".nv-skills .nv-skill-price");
        await costs.first().waitFor();
        assert.equal(await costs.count(),4);
        for (const cost of await costs.all()) {
          assert.ok(await cost.isVisible());
          assert.match(await cost.innerText(), /^\d+$/);
        }
        await verify();
        // O primeiro projeto deve abrir na campanha, com a mochila real,
        // e preservar a obra e o minério durante a consulta de uma receita.
        const button = name=>page.getByRole("button",{name,exact:true}).first();
        if (mobile) {
          await press(button("Mochila"));
          await press(page.locator(".nv-bag").getByText("Fabricar",{exact:true}).first());
        } else {
          await page.keyboard.press("c");
        }
        await press(button("Projetos"));
        const material = page.locator(".bp-sheet select");
        assert.equal(await material.locator("option").count(),25);
        await material.selectOption("ferro");
        await press(button("Abrigo de mina"));
        assert.ok(await page.locator(".bp-build").isDisabled());
        await press(page.locator(".bp-stock button",{hasText:"Porta de ferro"}));
        await page.locator('input[aria-label="Buscar receita"]').waitFor();
        assert.equal(await page.locator('input[aria-label="Buscar receita"]').inputValue(),"Porta de ferro");
        await press(button("Projetos"));
        assert.equal(await page.locator(".bp-tabs [aria-pressed=true]").innerText(),"Abrigo de mina");
        assert.equal(await material.inputValue(),"ferro");
        await checkOrbit(page, mobile, press);
        await verify();
        assert.deepEqual(errors,[]);
      }
      console.log("OK",mode,version.version);
    } catch (error) {
      console.error(mode,errors,(await page.locator("body").innerText()).slice(0,480));
      throw error;
    } finally { await page.close(); }
  }
} finally { await browser.close(); }
