import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Ejecuta el código real del service worker; no sustituye pruebas de navegador.
const source=fs.readFileSync(new URL('../dist-fq/sw.js',import.meta.url),'utf8');
function fixture(base='https://fq-prueba.example/curso/',{redirectTo=null,rangeVary=false}={}){
 const callbacks=new Map(),requests=[];const entries=new Map();
 const fullPdf=new TextEncoder().encode('%PDF-0123456789ABCDEFGHIJ');
 const cached=(path,body,init)=>entries.set(new URL(path,base).href,new Response(body,init));
 cached('./','shell',{headers:{'content-type':'text/html','content-security-policy':"default-src 'self'"}});
 cached('./data/curriculos/test.pdf',fullPdf,{headers:{'content-type':'application/pdf','content-length':String(fullPdf.length),etag:'"a"'}});
 cached('./asset.js','script',{headers:{'content-type':'text/javascript'}});
 const self={location:{origin:new URL(base).origin},registration:{scope:base},addEventListener:(name,fn)=>callbacks.set(name,fn)};
 const cache={match:async req=>{
  const url=new URL(typeof req==='string'?req:req.url,base);
  if(rangeVary&&typeof req!=='string'&&req.headers?.get('range'))return undefined;
  const result=entries.get(url.href)?.clone();
  if(result&&redirectTo&&url.href===base)Object.defineProperties(result,{redirected:{value:true},url:{value:redirectTo}});
  return result;
 }};
 vm.runInNewContext(source,{URL,Response,Headers,self,caches:{open:async()=>cache},fetch:async req=>{requests.push(req.url);throw Error('offline');}});
 function get(path,{mode='cors',headers={},method='GET'}={}){let result;callbacks.get('fetch')({request:{url:new URL(path,base).href,method,mode,headers:new Headers(headers)},respondWith:p=>{result=p;}});return result;}
 return {get,fullPdf,requests,base};
}
const pdf='./data/curriculos/test.pdf';
test('Offline: ruta canónica, index y parámetros de la PWA reciben el shell sin red',async()=>{const f=fixture();for(const path of ['./','./?source=pwa','./index.html','./index.html?version=10']){const r=await f.get(path,{mode:'navigate'});assert.equal(await r.text(),'shell');assert.equal(r.headers.get('content-security-policy'),"default-src 'self'");}assert.equal(f.requests.length,0);});
test('No devolver HTML por un recurso ausente o navegación fuera del ámbito',async()=>{const f=fixture();for(const path of ['./missing.js','./data/curriculos/otro.pdf','/otra-app/index.html','./?source=pwa'])await assert.rejects(f.get(path,{mode:path==='./?source=pwa'?'cors':'navigate'}),/offline/);assert.equal(f.get('https://otra.example/'),undefined);assert.equal(f.get('./',{method:'POST'}),undefined);});
test('PDF precargado: rango cerrado, abierto y sufijo con código 206',async()=>{const f=fixture(),n=f.fullPdf.length;for(const [range,start,end] of [['bytes=0-4',0,4],['bytes=5-',5,n-1],['bytes=-7',n-7,n-1],['bytes=2-999',2,n-1],['bytes=-999',0,n-1]]){const r=await f.get(pdf,{headers:{Range:range}});assert.equal(r.status,206);assert.equal(r.headers.get('content-range'),`bytes ${start}-${end}/${n}`);assert.equal(r.headers.get('content-length'),String(end-start+1));assert.equal(r.headers.get('accept-ranges'),'bytes');assert.deepEqual(new Uint8Array(await r.arrayBuffer()),f.fullPdf.slice(start,end+1));}assert.equal(f.requests.length,0);});
test('PDF precargado: rangos no satisfacibles 416, sin cuerpo ni red',async()=>{const f=fixture(),n=f.fullPdf.length;for(const range of ['bytes=999-','bytes=-0']){const r=await f.get(pdf,{headers:{Range:range}});assert.equal(r.status,416);assert.equal(r.headers.get('content-range'),`bytes */${n}`);assert.equal((await r.arrayBuffer()).byteLength,0);}assert.equal(f.requests.length,0);});
test('PDF precargado: no inventar rangos múltiples, inválidos o If-Range de otra versión',async()=>{const f=fixture();for(const headers of [{Range:'bytes=0-4,9-12'},{Range:'bytes=4-2'},{Range:'bytes=-'},{Range:'bytes=0-5','If-Range':'"b"'},{Range:'bytes=0-5','If-Range':'W/"a"'}]){const r=await f.get(pdf,{headers});assert.equal(r.status,200);assert.deepEqual(new Uint8Array(await r.arrayBuffer()),f.fullPdf);}assert.equal((await f.get(pdf,{headers:{Range:'bytes=0-5','If-Range':'"a"'}})).status,206);assert.equal(f.requests.length,0);});
test('La URL de inicio instalada es la ruta canónica y la identidad de PWA no cambia',()=>{const manifest=JSON.parse(fs.readFileSync(new URL('../dist-fq/manifest.webmanifest',import.meta.url),'utf8'));assert.equal(manifest.start_url,'./');assert.equal(manifest.id,'./appnotas-fq');assert.equal(manifest.scope,'./');});

test('Normalizar la redirección del shell en WebKit sin perder cabeceras ni cuerpo',async()=>{const base='https://fq-prueba.example/curso/';const f=fixture(base,{redirectTo:base});const r=await f.get('./index.html?inicio=pwa',{mode:'navigate'});assert.equal(r.redirected,false);assert.equal(r.status,200);assert.equal(r.headers.get('content-security-policy'),"default-src 'self'");assert.equal(await r.text(),'shell');assert.equal(f.requests.length,0);});
test('No normalizar una redirección a otra aplicación u origen',async()=>{const base='https://fq-prueba.example/curso/';for(const target of ['https://otro.example/','https://fq-prueba.example/otra-app/']){const f=fixture(base,{redirectTo:target});const r=await f.get('./',{mode:'navigate'});assert.equal(r.redirected,true);assert.equal(r.url,target);}});
test('PDF: recuperar el documento completo si la cabecera Range no coincide con Vary',async()=>{const f=fixture(undefined,{rangeVary:true});const r=await f.get(pdf,{headers:{Range:'bytes=0-4'}});assert.equal(r.status,206);assert.equal(await r.text(),'%PDF-');assert.equal(f.requests.length,0);});
