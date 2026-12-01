import {cp,mkdir,readFile,writeFile,rm,stat} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {adaptSources,COURSES,COLORS} from './adapt.mjs';
const root=path.resolve(fileURLToPath(new URL('../..',import.meta.url)));
const src=path.join(root,'app'),out=path.join(root,'dist-fq');
const names=['src/model.js','app.js','src/storage.js','src/dropbox-config.js','src/curriculum-data.js','src/official-competencies.js','sw.js','manifest.webmanifest','index.html','styles.css'];
const original=Object.fromEntries(await Promise.all(names.map(async p=>[p,await readFile(path.join(src,p),'utf8')])));
const updated=adaptSources(original,COURSES,COLORS);
// Aplicar las transformaciones antes de tocar la salida: si cambia una ancla, abortar.
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
for(const p of ['index.html','styles.css','app.js','sw.js','manifest.webmanifest','icons','src','vendor']){
 await cp(path.join(src,p),path.join(out,p),{recursive:true,dereference:false});
}
for(const [p,content] of Object.entries(updated))await writeFile(path.join(out,p),content,'utf8');
for(const name of ['fq-navigation','fq-parallel','fq-parallel-ui','fq-curriculum'])await cp(new URL('./'+name+'.mjs',import.meta.url),path.join(out,'src/'+name+'.js'));
await writeFile(path.join(out,'package.json'),'{"type":"module","private":true}\n');
if(process.env.FQ_CURRICULUM_CANDIDATE){
 const candidate=path.resolve(process.env.FQ_CURRICULUM_CANDIDATE);
 const data=JSON.parse(await readFile(path.join(candidate,'curricula.json'),'utf8'));
 if(Object.keys(data).length!==4||Object.values(data).some(d=>d.review!=='pending-visual'||!d.fuente_pdf.match(/^\.\/data\/curriculos\/[a-z0-9-]+\.pdf$/)))throw Error('Paquete curricular de desarrollo inválido.');
 await writeFile(path.join(out,'src/curriculum-data.js'),'export const CURRICULA=Object.freeze('+JSON.stringify(data)+');\n');
 await mkdir(path.join(out,'data','curriculos'),{recursive:true});
 for(const d of Object.values(data))await cp(path.join(candidate,path.basename(d.fuente_pdf)),path.join(out,d.fuente_pdf));
 const paths=Object.values(data).map(d=>JSON.stringify(d.fuente_pdf)).join(',').replaceAll('"',"'");
 for(const p of ['sw.js','app.js']){
   const file=path.join(out,p),content=await readFile(file,'utf8');
   const marker="'./src/fq-curriculum.js'];";
   if(content.split(marker).length!==2)throw Error('Inventario curricular ausente: '+p);
   updated[p]=content.replace(marker,"'./src/fq-curriculum.js',"+paths+'];');
   await writeFile(file,updated[p],'utf8');
 }
}
const csp="default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
await writeFile(path.join(out,'_headers'),['/*','  Content-Security-Policy: '+csp,'  X-Content-Type-Options: nosniff','  X-Frame-Options: DENY','  Referrer-Policy: no-referrer','  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()','  Cross-Origin-Resource-Policy: same-origin','','/','  Cache-Control: no-cache, must-revalidate','','/index.html','  Cache-Control: no-cache, must-revalidate','','/sw.js','  Cache-Control: no-cache, no-store, must-revalidate',''].join('\n'));
for(const p of [...names.filter(p=>p.endsWith('.js')),'src/fq-navigation.js','src/fq-parallel.js','src/fq-parallel-ui.js','src/fq-curriculum.js']){
 const r=spawnSync(process.execPath,['--check',path.join(out,p)],{encoding:'utf8'});if(r.status!==0)throw new Error(p+': '+r.stderr);
}
const assets=[...updated['sw.js'].match(/const ASSETS=\[([^\]]+)\]/)[1].matchAll(/'(\.[^']+)'/g)].map(m=>m[1]);
for(const p of assets)if(p!=='./'&&!(await stat(path.join(out,p))).isFile())throw Error('Recurso PWA ausente: '+p);
console.log('Edición FQ de desarrollo: dist-fq; '+assets.length+' recursos comprobados. NO publicar todavía.');
