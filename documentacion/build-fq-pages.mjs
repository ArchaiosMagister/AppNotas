#!/usr/bin/env node
/** Prepublication builder. No deploy/network calls and no credentials read.
 * Only explicit isolated Cloudflare preview may enable the Dropbox test file. */
import {readFile,readdir,writeFile,mkdir,cp,lstat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const classicKey='o39qi482kibhdv6';
export function deploymentConfig(env={}){
 const mode=env.APPNOTAS_FQ_MODE||'offline';
 if(!['offline','dropbox-test'].includes(mode))throw Error('Modo de despliegue no autorizado.');
 const cloud=env.CF_PAGES==='1',project=env.APPNOTAS_FQ_PROJECT||'';
 if(!cloud){
  if(mode!=='offline')throw Error('Dropbox de prueba solo está permitido en Cloudflare Pages.');
  return {mode:'offline',test:false};
 }
 if(!/^appnotas-fq(?:-[a-z0-9]+)*$/.test(project)||project.length>48)
  throw Error('Se requiere un proyecto independiente appnotas-fq (o sufijo).');
 const origin='https://'+project+'.pages.dev',testOrigin='https://edition-fq-dropbox-test.'+project+'.pages.dev';
 const u=new URL(env.CF_PAGES_URL||'invalid');
 const host=project+'.pages.dev';
 if(u.protocol!=='https:'||u.port||u.username||u.password||u.pathname!=='/'||u.search||u.hash||
    !(u.hostname===host||u.hostname.endsWith('.'+host)&&u.hostname.slice(0,-host.length-1).match(/^[a-z0-9-]+$/)))
  throw Error('El origen de construcción no corresponde al proyecto científico dedicado.');
 if(mode==='offline'){
  if(env.CF_PAGES_BRANCH!=='edition/fq-preview')throw Error('Solo se admite la rama de prepublicación FQ.');
  return {mode,test:false,origin};
 }
 const key=env.APPNOTAS_FQ_DROPBOX_APP_KEY||'';
 if(env.CF_PAGES_BRANCH!=='edition/fq-dropbox-test'||u.hostname===host||!/^[A-Za-z0-9_-]{5,128}$/.test(key)||key===classicKey)
  throw Error('Dropbox requiere rama de pruebas, alias independiente y una aplicación OAuth distinta.');
 return {mode,test:true,origin,testOrigin,key};
}
export function renderDropboxTestConfig(cfg){
 if(!cfg.test)throw Error('Configuración de prueba requerida.');
 return [
  '// Generated for a dedicated FQ preview. Public OAuth key only.',
  'export const DROPBOX_CLIENT_ID='+JSON.stringify(cfg.key)+';',
  'export const DROPBOX_ORIGIN='+JSON.stringify(cfg.origin)+';',
  'export const DROPBOX_TEST_ORIGIN='+JSON.stringify(cfg.testOrigin)+';',
  "export const DROPBOX_TEST_PATH='/appnotas-fq-pruebas.json';",
  "export const DROPBOX_PRODUCTION_PATH='/appnotas-fq-cifrado.json';",
  'export const DROPBOX_PRODUCTION_ENABLED=false;',
  'export const dropboxConfigured=origin=>origin===DROPBOX_TEST_ORIGIN;',
  'export const isDropboxTest=origin=>origin===DROPBOX_TEST_ORIGIN;',
  'export const dropboxFilePath=origin=>{if(!isDropboxTest(origin))throw Error("Origen de Dropbox no autorizado.");return DROPBOX_TEST_PATH;};',
  'export const validDropboxRedirect=uri=>uri===DROPBOX_TEST_ORIGIN+"/";',
  ''
 ].join('\n');
}
const required=new Set(['index.html','app.js','styles.css','sw.js','manifest.webmanifest','_headers']);
const folders=new Set(['src','icons','vendor','data']);
export async function buildFqPages({sourceRoot=root,output,env=process.env}){
 const cfg=deploymentConfig(env),source=path.join(sourceRoot,'dist-fq');
 if(!output||path.resolve(output)===path.resolve(sourceRoot)||path.resolve(output).startsWith(path.resolve(source)+path.sep)||path.resolve(output)===path.resolve(source))
  throw Error('Destino de construcción inseguro.');
 try{await lstat(output);throw Error('El destino ya existe; utiliza una carpeta nueva.');}catch(e){if(e.code!=='ENOENT')throw e;}
 const manifest=await readFile(path.join(sourceRoot,'SHA256SUMS'),'utf8'),expected=new Map();
 for(const line of manifest.split('\n')){
  const m=/^([a-f0-9]{64})  \.\/(dist-fq\/.+)$/.exec(line);
  if(m)expected.set(m[2].slice(8),m[1]);
 }
 const assets=[];
 async function walk(dir){
  for(const entry of await readdir(path.join(source,dir),{withFileTypes:true})){
   const rel=path.join(dir,entry.name),full=path.join(source,rel);
   if(entry.isSymbolicLink()||!entry.isDirectory()&&!entry.isFile())throw Error('Recurso no ordinario: '+rel);
   if(entry.isDirectory()){if(!folders.has(rel.split(path.sep)[0]))throw Error('Directorio inesperado: '+rel);await walk(rel);continue;}
   if(rel==='package.json')continue;
   if(!required.has(rel)&&!folders.has(rel.split(path.sep)[0]))throw Error('Recurso inesperado: '+rel);
   if(!required.has(rel)&&!/\.(js|css|html|svg|png|pdf|webmanifest|md)$/.test(rel))throw Error('Tipo inesperado: '+rel);
   const actual=sha(await readFile(full));
   if(expected.get(rel)!==actual)throw Error('Integridad no verificada: '+rel);
   assets.push(rel);
  }
 }
 await walk('');
 for(const name of required)if(!assets.includes(name))throw Error('Falta '+name);
 for(const name of expected.keys())if(name!=='package.json'&&!assets.includes(name))throw Error('Recurso del manifiesto ausente: '+name);
 await mkdir(output,{recursive:false});
 for(const name of assets){
  const dest=path.join(output,name);
  await mkdir(path.dirname(dest),{recursive:true});await cp(path.join(source,name),dest);
 }
 if(cfg.test){
  const file=path.join(output,'src','dropbox-config.js');
  const configuration=renderDropboxTestConfig(cfg);
  await writeFile(file,configuration,'utf8');
  const endpoints=' https://api.dropboxapi.com/oauth2/token https://content.dropboxapi.com/2/files/download https://content.dropboxapi.com/2/files/upload';
  for(const name of ['_headers','index.html']){
   const file=path.join(output,name),raw=await readFile(file,'utf8');
   if(raw.split("connect-src 'self'").length!==2)throw Error('CSP inesperada: '+name);
   await writeFile(file,raw.replace("connect-src 'self'","connect-src 'self'"+endpoints),'utf8');
  }
  // Distinct version for each test configuration, including changed OAuth key.
  const worker=await readFile(path.join(output,'sw.js'),'utf8'),cache=worker.match(/const CACHE='(appnotas-fq-static-v\d+)'/)?.[1];
  if(!cache)throw Error('Caché no reconocida.');
  const next=cache+BigInt('0x'+sha(configuration).slice(0,12)).toString().padStart(15,'0');
  for(const name of ['sw.js','app.js']){
   const file=path.join(output,name),raw=await readFile(file,'utf8');
   if(raw.split(cache).length!==2)throw Error('Diagnóstico de caché no reconocido: '+name);
   await writeFile(file,raw.replace(cache,next),'utf8');
  }
 }
 return {mode:cfg.mode,count:assets.length,productionCertified:false};
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 const result=await buildFqPages({output:path.join(root,'dist-fq-deploy')});
 console.log(JSON.stringify(result));
}
