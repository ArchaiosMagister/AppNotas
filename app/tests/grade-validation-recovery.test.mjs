import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const settle=app.slice(app.indexOf('function settleGradeField('),app.indexOf('function paintDeferredGradeCells('));
function fixture({connected=true,current=true,fieldValue='5',active=true,pending=0}={}){
 const field={isConnected:connected,value:fieldValue,defaultValue:'2'};
 const marks=new Map(),calls=[];
 const ctx={STATE:{pending},sameView:()=>current,deferredGradePaints:marks,deferredRender:false,
 canRefreshView:()=>!active,paintDeferredGradeCells:()=>calls.push('paint'),
 scheduleDeferredRefresh:()=>calls.push('schedule'),render:()=>calls.push('render'),
 $:()=>null,window:{scrollX:0,scrollY:0,scrollTo(){}}};
 const run=runInNewContext(settle+';settleGradeField;',ctx);
 return {field,marks,calls,ctx,run};
}
test('rechazo: restaura la nota persistida sin quitar el foco de otro editor',()=>{
 const f=fixture();f.run(f.field,{},'5',()=> '2');
 assert.equal(f.field.value,'2');assert.equal(f.field.defaultValue,'2');
 assert.equal(f.marks.size,1);assert(f.ctx.deferredRender);
 assert.deepEqual(f.calls,['paint','schedule']);
});
test('la recuperación nunca pisa un borrador posterior ni un campo de otra vista',()=>{
 for(const args of [{fieldValue:'3'},{connected:false},{current:false}]){
  const f=fixture(args);const before=f.field.value;f.run(f.field,{},'5',()=>{throw Error('No debe leer el modelo');});
  assert.equal(f.field.value,before);assert.equal(f.marks.size,0);assert.deepEqual(f.calls,[]);
 }
});
test('aceptación y no-op: valor canónico con decimales, cero y borrado',()=>{
 for(const value of ['3,5','0','']){
  const f=fixture({fieldValue:'3.50'});f.run(f.field,{},'3.50',()=>value);
  assert.equal(f.field.value,value);assert.equal(f.field.defaultValue,value);assert.equal(f.marks.size,1);
 }
});
test('sin editor ni operaciones pendientes se conserva la reconstrucción ordinaria',()=>{
 const f=fixture({active:false});f.run(f.field,{},'5',()=> '2');assert.deepEqual(f.calls,['render']);
 const pending=fixture({active:false,pending:1});pending.run(pending.field,{},'5',()=> '2');assert.deepEqual(pending.calls,['paint','schedule']);
});
test('la pintura local se reinicia al reconstruir, cerrar o restaurar el cuaderno',()=>{
 assert(app.includes('deferredGradePaints.clear();deferredRender=false;applyDeferredPeriod();'));
 assert(app.includes('deferredRender=false;deferredGradePaints.clear();clearTimeout(refreshTimer)'));
 assert(app.includes('if(!canRefreshView()){paintDeferredGradeCells();return;}'));
 assert(app.includes('!cell.contains(document.activeElement)&&field.value===field.defaultValue'));
 assert(app.includes('if(attempt!==revision)return;'));
});
