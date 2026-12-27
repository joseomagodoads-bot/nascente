import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});
const { TEX, TEX_COUNT } = await import("./blocks.ts");
const { makeBlockTextures, makeNoiseTexture } = await import("./textures.ts");
const { bindBlockPixels } = await import("./block-image.ts");

test("a resolução alta preserva as máscaras, o ruído do céu e os ícones dos dois perfis", (t) => {
  const sky = makeNoiseTexture();
  const hd = makeBlockTextures(4, true);
  const secondSky = makeNoiseTexture();
  const lite = makeBlockTextures(1);
  t.after(() => {
    for (const item of [sky, secondSky, hd, lite]) item.dispose();
  });
  assert.deepEqual(secondSky.image.data, sky.image.data);
  assert.equal(hd.size, 256);
  assert.equal(lite.size, 128);
  for (const atlas of [hd, lite]) {
    const stride = atlas.size * atlas.size * 4;
    for (const tex of [atlas.albedo, atlas.relief]) {
      assert.equal(tex.image.width, atlas.size);
      assert.equal(tex.image.height, atlas.size);
      assert.equal(tex.image.depth, TEX_COUNT);
      assert.equal(tex.image.data?.byteLength, TEX_COUNT * stride);
    }
    assert.equal(atlas.pixels, atlas.albedo.image.data);
    assert.doesNotThrow(() => bindBlockPixels(atlas.pixels, atlas.size));
    for (const layer of [TEX.ore, TEX.oreDeep, TEX.oreRift, TEX.oreHex, TEX.grassSide, TEX.holySide, TEX.glass]) {
      let empty = 0, solid = 0;
      for (let i = layer * stride + 3; i < (layer + 1) * stride; i += 4) {
        if (atlas.pixels[i] === 0) empty++;
        if (atlas.pixels[i] === 255) solid++;
      }
      assert.ok(empty > 0 && solid > 0, `máscara na camada ${layer} em ${atlas.size}`);
    }
  }
  assert.throws(() => bindBlockPixels(hd.pixels, lite.size), /Resolução/);
  // A camada em alta é amostrada em cada texel, sem duplicar pixels de 128.
  const row = hd.size * 4;
  for (const layer of [TEX.brick, TEX.boards, TEX.roof, TEX.royalMetal, TEX.ore]) {
    let unique = 0;
    const start: number = row * hd.size * layer;
    for (let y = 0; y < hd.size; y += 2) for (let x = 0; x < row; x += 8) {
      const i = start + y * row + x;
      if (hd.pixels[i] !== hd.pixels[i + 4] || hd.pixels[i] !== hd.pixels[i + row]) unique++;
    }
    assert.ok(unique > hd.size * hd.size / 8, `detalhes nativos na camada ${layer}`);
  }
});
