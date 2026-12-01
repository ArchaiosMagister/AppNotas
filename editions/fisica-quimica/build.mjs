import {cp,mkdir,readFile,writeFile,rm,stat} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {adaptSources,COURSES,COLORS} from './adapt.mjs';
const root=path.resolve(fileURLToPath(new URL('../..',import.meta.url)));
const src=path.join(root,'app'),out=path.join(root,'dist-fq');
const names=['src/model.js','app.js','src/storage.js','src/dropbox-config.js','src/curriculum-data.js','sw.js','manifest.webmanifest','index.html','styles.css'];
const original=Object.fromEntries(await Promise.all(names.map(async p=>[p,await readFile(path.join(src,p),'utf8')])));
const updated=adaptSources(original,COURSES,COLORS);
// Aplicar las transformaciones antes de tocar la salida: si cambia una ancla, abortar.
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
for(const p of ['index.html','styles.css','app.js','sw.js','manifest.webmanifest','icons','src','vendor']){
 await cp(path.join(src,p),path.join(out,p),{recursive:true,dereference:false});
}
for(const [p,content] of Object.entries(updated))await writeFile(path.join(out,p),content,'utf8');
for(const name of ['fq-navigation','fq-parallel','fq-parallel-ui'])await cp(new URL('./'+name+'.mjs',import.meta.url),path.join(out,'src/'+name+'.js'));
await writeFile(path.join(out,'package.json'),'{"type":"module","private":true}\n');
const csp="default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
await writeFile(path.join(out,'_headers'),['/*','  Content-Security-Policy: '+csp,'  X-Content-Type-Options: nosniff','  X-Frame-Options: DENY','  Referrer-Policy: no-referrer','  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()','  Cross-Origin-Resource-Policy: same-origin','','/','  Cache-Control: no-cache, must-revalidate','','/index.html','  Cache-Control: no-cache, must-revalidate','','/sw.js','  Cache-Control: no-cache, no-store, must-revalidate',''].join('\n'));
for(const p of [...names.filter(p=>p.endsWith('.js')),'src/fq-navigation.js','src/fq-parallel.js','src/fq-parallel-ui.js']){
 const r=spawnSync(process.execPath,['--check',path.join(out,p)],{encoding:'utf8'});if(r.status!==0)throw new Error(p+': '+r.stderr);
}
const assets=[...updated['sw.js'].match(/const ASSETS=\[([^\]]+)\]/)[1].matchAll(/'(\.[^']+)'/g)].map(m=>m[1]);
for(const p of assets)if(p!=='./'&&!(await stat(path.join(out,p))).isFile())throw Error('Recurso PWA ausente: '+p);
console.log('Edición FQ de desarrollo: dist-fq; '+assets.length+' recursos comprobados. NO publicar todavía.');
