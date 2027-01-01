import { build } from 'vite';
import { readFile, writeFile, copyFile, readdir, mkdir, cp } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = root + 'dist-solo/';
const edition = '2.18.0-solo.1';
const version = await readFile(root+'desktop/package.json','utf8');
const models = root+'public/modelos';
const modelFiles = (await readdir(models).catch(()=>[])).sort();
const digest = createHash('sha256');
for (const name of modelFiles) digest.update(await readFile(models+'/'+name));
const modelId = digest.digest('hex').slice(0,12);
await build({
  mode:'production', configFile:root+'desktop/vite.config.mjs', base:'/',
  define:{
    __NASCENTE_OWNER__: 'false', __NASCENTE_SOLO__: 'true',
    __SOLO_VERSION__: JSON.stringify(edition),
  },
  build:{outDir:dist,emptyOutDir:true,assetsInlineLimit:4096,sourcemap:false},
});
if (modelFiles.length) {
  await mkdir(dist+'modelos',{recursive:true});
  await cp(models,dist+'modelos',{recursive:true});
}
await copyFile(root+'desktop/icon/icon.ico',dist+'favicon.ico');
const html = (await readFile(dist+'index.html','utf8'))
  .replace('Caminhos de Valdória','Valdória Solo')
  .replace('content="'+JSON.parse(version).version+'"','content="'+edition+'"')
  .replace('<head>', '<head><meta name="robots" content="noindex,nofollow"><link rel="icon" href="/favicon.ico">')
  .replace('<div id="root"></div>', '<div id="root"><div role="status" style="display:grid;place-content:center;min-height:100dvh;background:#07131f;color:#ffe2a5;font:20px Georgia;text-align:center">Preparando Valdória…</div></div>');
await writeFile(dist+'index.html',html);
await writeFile(dist+'versao.json',JSON.stringify({version:edition,edition:'solo',multiplayer:false,models:modelFiles.length,modelId})+'\n');
