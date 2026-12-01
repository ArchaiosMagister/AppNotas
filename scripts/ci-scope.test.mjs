import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyChanges,manualScope,scopeForGit} from './ci-scope.mjs';
const css='app/styles.css',app='app/app.js',sw='app/sw.js',manifest='app/MANIFEST_SHA256.txt';
const base={ [css]:'.note{background:#ffffff;color:#123456;border-color:#abc}\n', [app]:"const cache='cuaderno-docente-static-v225-dev';", [sw]:"const CACHE='cuaderno-docente-static-v225-dev';"};
const check=(paths,changes={},original=base)=>classifyChanges(paths,p=>original[p],p=>Object.hasOwn(changes,p)?changes[p]:original[p]);
test('solo documentación, incluida la actualización de su manifiesto',()=>{
 assert.equal(check(['README.md','docs/guia.md']).mode,'fast');
 assert.equal(check(['app/docs/guia.md',manifest]).mode,'fast');
 assert.equal(check([manifest]).mode,'full');
});
test('solo intercambio de colores literales, sin cambios de geometría',()=>{
 const next='.note{background:#000000;color:#654321;border-color:#def}\n';
 assert.equal(check([css,manifest],{[css]:next}).mode,'fast');
 assert.equal(check([css,manifest],{[css]:next.replace('.note','.other')}).mode,'full');
 assert.equal(check([css],{[css]:next.replace('color:#654321','color:#654321;padding:10px')}).mode,'full');
 assert.equal(check([css],{[css]:next.replace('#000000','#00000000')}).mode,'full');
 assert.equal(check([css],{[css]:next.replace('#654321','transparent')}).mode,'full');
 assert.equal(check([css],{[css]:undefined}).mode,'full');
});
test('cambio de paleta y caché coordinada, sin modificación del código',()=>{
 const changes={[css]:'.note{background:#000;color:#234;border-color:#def}\n',[app]:base[app].replace('225','226'),[sw]:base[sw].replace('225','226')};
 assert.equal(check([css,app,sw,manifest],changes).mode,'fast');
 assert.equal(check([css,app,manifest],changes).mode,'full');
 assert.equal(check([css,app,sw],{...changes,[sw]:base[sw].replace('225','227')}).mode,'full');
 assert.equal(check([css,app,sw],{...changes,[app]:changes[app]+'doSomething();'}).mode,'full');
 assert.equal(check([css,app,sw],{...changes,[app]:base[app].replace('225','224'),[sw]:base[sw].replace('225','224')}).mode,'full');
});
test('cualquier cambio funcional, de infraestructura o desconocido activa auditoría completa',()=>{
 for(const path of ['app/src/calculations.js','app/src/model.js','app/src/vault.js','app/src/storage.js','app/src/dropbox-sync.js','app/index.html','app/data/curriculos/foo.pdf','scripts/build-static-site.mjs','scripts/mobile-webkit-smoke.mjs','.github/workflows/browser-audit.yml','app/tests/a.test.mjs','package.json']){
  assert.equal(check([path]).mode,'full',path);
 }
 assert.equal(check([app]).mode,'full');
 assert.equal(check([]).mode,'full');
});
test('errores de lectura o base Git desconocida no omiten auditorías',()=>{
 assert.equal(classifyChanges([css],()=>{throw Error('missing');},()=> '').mode,'full');
 assert.equal(scopeForGit('invalid').mode,'full');
 assert.equal(scopeForGit('a'.repeat(40),()=>{throw Error('missing');}).mode,'full');
 const calls=[];
 const result=scopeForGit('a'.repeat(40),args=>{calls.push(args);return args[0]==='diff'?'README.md\0':'';});
 assert.equal(result.mode,'fast');
 assert.equal(calls[0][0],'merge-base');
});
test('auditoría manual permite cada suite y una completa',()=>{
 for(const suite of ['all','header','mobile','redesign','dropbox'])assert.deepEqual(manualScope(suite),{mode:'full',suite,reason:'Auditoría solicitada manualmente'});
 assert.equal(manualScope('invalid').suite,'all');
});
