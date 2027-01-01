import { build } from 'vite';
import { readFile, writeFile, copyFile, readdir, mkdir, cp } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { esculturas } from '../src/game/esculturas.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
// A descoberta de estilos e arquivos é idêntica mesmo quando o npm começa em desktop/.
process.chdir(root);
// Nunca escreve a compilação de ensaio em dist-solo (diretório publicado).
const owner = process.argv.includes('--owner');
const desktop = process.argv.includes('--desktop');
if (desktop && owner) throw Error('O instalador inclui apenas a campanha pública.');
const dist = root + (owner ? 'privado/qa/' : desktop ? 'desktop/game/' : 'dist-solo/');
const version = await readFile(root+'desktop/package.json','utf8');
const edition = JSON.parse(version).version + (owner ? '-developer' : '-solo.1');
const models = root+'public/modelos';
const modelFiles = (await readdir(models).catch(()=>[])).sort();
for (const file of Object.values(esculturas))
  if (!modelFiles.includes(file)) throw Error('Modelo ausente em public/modelos/' + file);
const digest = createHash('sha256');
for (const name of modelFiles) digest.update(await readFile(models+'/'+name));
const modelId = digest.digest('hex').slice(0,12);
await build({
  mode:owner?'owner':'production', configFile:root+'desktop/vite.config.mjs', base:'/',
  define:{
    __NASCENTE_OWNER__: JSON.stringify(owner), __NASCENTE_SOLO__: 'true',
    __SOLO_VERSION__: JSON.stringify(edition),
  },
  build:{outDir:dist,emptyOutDir:true,assetsInlineLimit:4096,sourcemap:false},
});
if (modelFiles.length) {
  await mkdir(dist+'modelos',{recursive:true});
  await cp(models,dist+'modelos',{recursive:true});
}
await cp(root+'public/caca',dist+'caca',{recursive:true});
await copyFile(root+'desktop/icon/icon.ico',dist+'favicon.ico');
const html = (await readFile(dist+'index.html','utf8'))
  .replace('Caminhos de Valdória','Valdória Solo')
  .replace('content="'+JSON.parse(version).version+'"','content="'+(desktop ? JSON.parse(version).version : edition)+'"')
  .replace('<head>', '<head><meta name="robots" content="noindex,nofollow"><link rel="icon" href="/favicon.ico">')
  .replace('<div id="root"></div>', '<div id="root"><div role="status" style="display:grid;place-content:center;min-height:100dvh;background:#07131f;color:#ffe2a5;font:20px Georgia;text-align:center">Preparando Valdória…</div></div>');
await writeFile(dist+'index.html',html);
await writeFile(dist+'versao.json',JSON.stringify({version:edition,edition:owner?'developer':'solo',multiplayer:false,models:modelFiles.length,modelId})+'\n');

// Uma alteração no menu nunca deve publicar as ferramentas de ensaio.
if (!owner) {
  const privateMarkers = ['Treinos e visitas','Treinar voo livre','__controlsTest','Duelo de treino','Oficina de construção',
    'Aberturas dos chefes','nascente-dev-','Treinar com','Invocar Canglong','Teste do Mundo','Gata do Brasil','gata-do-brasil.n3d'];
  for (const script of await readdir(dist+'assets')) {
    if (!script.endsWith('.js')) continue;
    const code = await readFile(dist+'assets/'+script,'utf8');
    for (const label of privateMarkers) {
      if (code.includes(label)) throw new Error('Ferramenta privada na compilação pública: '+label);
    }
  }
}
