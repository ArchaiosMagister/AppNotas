import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {deploymentConfig,renderDropboxTestConfig,buildFqPages} from './build-fq-pages.mjs';
const env={CF_PAGES:'1',CF_PAGES_BRANCH:'edition/fq-preview',CF_PAGES_URL:'https://appnotas-fq.pages.dev',APPNOTAS_FQ_PROJECT:'appnotas-fq'};
const testEnv={...env,CF_PAGES_BRANCH:'edition/fq-dropbox-test',CF_PAGES_URL:'https://abcd1234.appnotas-fq.pages.dev',APPNOTAS_FQ_MODE:'dropbox-test',APPNOTAS_FQ_DROPBOX_APP_KEY:'fictitious-test-key'};
test('local defaults to offline; exact independent Pages branch and project',()=>{
 assert.deepEqual(deploymentConfig({}),{mode:'offline',test:false});
 assert.equal(deploymentConfig(env).test,false);
 for(const e of [{...env,APPNOTAS_FQ_PROJECT:'appnotas-docente'},{...env,CF_PAGES_URL:'https://appnotas-docente.pages.dev'},{...env,CF_PAGES_BRANCH:'main'},{...env,APPNOTAS_FQ_MODE:'production'}])
  assert.throws(()=>deploymentConfig(e));
});
test('Dropbox can only enter isolated test branch, never Clásicas or production',()=>{
 for(const e of [{...testEnv,CF_PAGES:'0'},{...testEnv,CF_PAGES_BRANCH:'edition/fq-preview'},{...testEnv,CF_PAGES_URL:'https://appnotas-fq.pages.dev'},{...testEnv,APPNOTAS_FQ_DROPBOX_APP_KEY:'o39qi482kibhdv6'},{...testEnv,APPNOTAS_FQ_DROPBOX_APP_KEY:''}])
  assert.throws(()=>deploymentConfig(e));
 const cfg=deploymentConfig(testEnv);assert.equal(cfg.testOrigin,'https://edition-fq-dropbox-test.appnotas-fq.pages.dev');
 const m=renderDropboxTestConfig(cfg);assert.match(m,/DROPBOX_PRODUCTION_ENABLED=false/);assert.match(m,/appnotas-fq-pruebas\.json/);
});
test('static build emits only application files; test-only config and CSP are consistent',async()=>{
 const base=await mkdtemp(path.join(tmpdir(),'fq-build-'));
 try{
  const offline=path.join(base,'offline'),preview=path.join(base,'preview');
  const a=await buildFqPages({output:offline,env:{}}),b=await buildFqPages({output:preview,env:testEnv});
  assert.equal(a.count,b.count);assert.equal(b.productionCertified,false);
  await assert.rejects(access(path.join(offline,'package.json')));await assert.rejects(access(path.join(offline,'documentacion')));
  const config=await readFile(path.join(preview,'src/dropbox-config.js'),'utf8');
  const mod=await import('data:text/javascript;base64,'+Buffer.from(config).toString('base64'));
  assert.equal(mod.dropboxConfigured('https://appnotas-fq.pages.dev'),false);
  assert.throws(()=>mod.dropboxFilePath('https://appnotas-docente.pages.dev'));
  assert.equal(mod.dropboxFilePath('https://edition-fq-dropbox-test.appnotas-fq.pages.dev'),'/appnotas-fq-pruebas.json');
  assert.equal(mod.validDropboxRedirect('https://appnotas-fq.pages.dev/'),false);
  for(const f of ['index.html','_headers']){
   const x=await readFile(path.join(offline,f),'utf8'),y=await readFile(path.join(preview,f),'utf8');
   assert.ok(!x.includes('https://api.dropboxapi.com'));assert.ok(y.includes('https://api.dropboxapi.com/oauth2/token'));assert.ok(!y.includes("'unsafe-inline'"));
  }
  const sw=await readFile(path.join(preview,'sw.js'),'utf8'),app=await readFile(path.join(preview,'app.js'),'utf8');
  const cache=sw.match(/const CACHE='([^']+)'/)[1];assert.ok(app.includes(cache));
  await assert.rejects(buildFqPages({output:preview,env:testEnv}),/ya existe/);
 }finally{await rm(base,{recursive:true,force:true});}
});
