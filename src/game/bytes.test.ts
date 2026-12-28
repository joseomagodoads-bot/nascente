import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { readBytes } from "./bytes.ts";

test("o modelo de chefe embutido abre mesmo com fetch bloqueado pela página", async () => {
  const dir = new URL("./bosses/", import.meta.url);
  const file = readFileSync(new URL("10_Ysmir.glb.gz", dir));
  const before = globalThis.fetch;
  globalThis.fetch = () => Promise.reject(new TypeError("Failed to fetch"));
  try {
    const got = await readBytes("data:application/gzip;base64," + file.toString("base64"), "Ysmir");
    assert.ok(file.equals(got));
  } finally {
    globalThis.fetch = before;
  }
});

test("nenhum modelo embutido é lido direto por fetch", () => {
  const dir = new URL("./", import.meta.url);
  for (const name of readdirSync(dir)) {
    if (!name.endsWith(".ts") || name.endsWith(".test.ts")) continue;
    const text = readFileSync(new URL(name, dir), "utf8");
    if (/\bfetch\(url/.test(text)) assert.match(text, /startsWith\("data:"\)/, name);
  }
});
