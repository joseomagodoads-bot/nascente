// Compact distribution only. Joint compression can reuse geometry among
// characters. Keep the full offline build and .n3d sources independent of this.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import * as zlib from "node:zlib";

const require = createRequire(import.meta.url);
export function packCast(script, parts) {
  const entries = [];
  const models = /data:application\/octet-stream;base64,(TkhE[A-Za-z0-9+/]+=*)/g;
  const code = script.replace(models, (original, encoded) => {
    const model = Buffer.from(encoded, "base64");
    if (!["NHD1", "NHD2"].includes(model.toString("ascii", 0, 4))) return original;
    const offset = 16 + model.readUInt32LE(12);
    const vertices = zlib.gunzipSync(model.subarray(16, offset));
    const header = model.subarray(0, 16);
    header.write("NHR");
    header.writeUInt32LE(vertices.length, 12);
    entries.push(Buffer.concat([header, vertices, model.subarray(offset)]));
    return "__VALDORIA_MODEL__";
  });
  if (!entries.length) throw Error("Missing HD models");
  const app = Buffer.from(code);
  const raw = Buffer.concat([app, ...entries]);
  const compressed = zlib.zstdCompressSync(raw, {
    params: {
      [zlib.constants.ZSTD_c_compressionLevel]: 19,
      [zlib.constants.ZSTD_c_windowLog]: 26,
    },
  });
  const directory = join(dirname(require.resolve("fzstd")), "..");
  const licence = readFileSync(join(directory, "LICENSE"), "utf8");
  const decoder = readFileSync(join(directory, "umd/index.js"), "utf8");
  // Check the exact browser decoder against the archive before publishing.
  if (!raw.equals(require("fzstd").decompress(compressed))) throw Error("Archive mismatch");
  // Whole base64 quanta can be joined without changing a single compressed
  // byte. Only the repository distribution needs separate classic scripts.
  const archive = compressed.toString("base64");
  const chunk = 8500000;
  if (parts) {
    for (let start = 0; start < archive.length; start += chunk)
      parts.push(archive.slice(start, start + chunk));
  }
  const encoded = parts ? 'globalThis.nascenteCast.join("")' : JSON.stringify(archive);
  return `/* fzstd
${licence}
*/
${decoder}
{
  const unpack = () => {
    const bytes = Uint8Array.from(atob(${encoded}), c => c.charCodeAt(0));
    ${parts ? "delete globalThis.nascenteCast;" : ""}
    const raw = self.fzstd.decompress(bytes);
    const lengths = ${JSON.stringify(entries.map(b => b.length))};
    let offset = ${app.length}, index = 0;
    const source = new TextDecoder().decode(raw.subarray(0, offset));
    return source.replace(/__VALDORIA_MODEL__/g, () => {
      const start = offset;
      offset += lengths[index++];
      // Each model remains addressable by the game's on-demand asset loader.
      return URL.createObjectURL(new Blob([raw.subarray(start, offset)], {type:"application/octet-stream"}));
    });
  };
  const game = document.createElement("script");
  game.type = "module";
  game.textContent = unpack();
  document.body.appendChild(game);
}`;
}
