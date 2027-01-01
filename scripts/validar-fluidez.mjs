// Exercita a compilação Solo no navegador sem publicar nem abrir uma porta.
// Apenas a cópia em memória expõe o motor e permite avançar um passo de cada vez.
import { chromium } from "playwright";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve, sep, extname } from "node:path";
import assert from "node:assert/strict";

const dist = fileURLToPath(new URL("../dist-solo/", import.meta.url));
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
  args: ["--enable-unsafe-swiftshader", "--disable-gpu-watchdog"],
});
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 420 } });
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
  const press = async (name) => page.getByRole("button", { name, exact: true }).first().click();
  await page.getByRole("button", { name: "Entrar no mundo", exact: true }).waitFor();
  assert.equal(await page.locator(".nv-owner, .nv-yard-entry, .nv-trials").count(), 0);
  await press("Entrar no mundo");
  await press("Nascer");
  await page.waitForFunction(() => !!window.G);
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 250));
  });
  for (const [quality, size, passes] of [
    ["alta", 1024, 4],
    ["ultra", 2048, 7],
  ]) {
    await page.evaluate((quality) => {
      const g = window.G;
      g.prefs.quality = quality;
      g.prefs.fluid = true;
      g.retune();
    }, quality);
    await page.waitForFunction(() => !!G.terrain.surface.staging);
    const data = await page.evaluate(() => {
      const g = G,
        renderer = g.renderer,
        gl = renderer.getContext(),
        surface = g.terrain.surface;
      const old = surface.sampler.value;
      const sizes = [];
      while (surface.staging && sizes.length < 10) {
        g.terrain.uploadSurface(renderer);
        sizes.push(g.terrain.reliefSize);
        if (surface.staging && old !== surface.sampler.value) throw Error("Troca prematura");
      }
      const tex = surface.sampler.value;
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      const layers = [];
      for (let i = 0; i < tex.image.depth; i++) {
        gl.framebufferTextureLayer(
          gl.FRAMEBUFFER,
          gl.COLOR_ATTACHMENT0,
          renderer.properties.get(tex).__webglTexture,
          0,
          i,
        );
        const sample = new Uint8Array(4);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, sample);
        const start = i * 4 * tex.image.width * tex.image.height;
        layers.push(sample.every((v, k) => v === tex.image.data[start + k]));
      }
      gl.framebufferTextureLayer(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        renderer.properties.get(tex).__webglTexture,
        Math.log2(tex.image.width),
        0,
      );
      const mip = new Uint8Array(4);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, mip);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(fb);
      const sun = g.air.sun.target.position;
      const test = (beat) => g.frameBudget.shadow(true, beat, g.world.changes, false, false, sun);
      const refresh = [test(1), test(2)];
      const p = g.player;
      let placed = false;
      for (let i = 2; i < 50 && !placed; i += 2)
        for (let j = -4; j < 5 && !placed; j++) {
          const x = Math.floor(p.x) + i,
            z = Math.floor(p.z) + j;
          for (let y = Math.floor(p.y) + 12; y >= Math.floor(p.y) - 12 && !placed; y--) {
            if (!g.world.cell(x, y, z) && g.world.solid(x, y - 1, z))
              placed = g.world.placeCell(x, y, z, 2);
          }
        }
      refresh.push(test(3));
      return { sizes, layers, mip: [...mip], refresh, placed, glError: gl.getError() };
    });
    console.log(quality, JSON.stringify(data));
    assert.equal(data.glError, 0);
    assert.ok(data.layers.length === 7 && data.layers.every(Boolean));
    assert.ok(data.mip.some((v) => v > 0));
    assert.equal(data.sizes.length, passes);
    assert.equal(data.sizes.at(-1), size);
    assert.ok(data.placed);
    assert.deepEqual(data.refresh, [true, false, true]);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
