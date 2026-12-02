import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sameEnvelope,writeEnvelope,replaceEnvelopeWithRecovery,
  readRecoveryEnvelope,swapRecoveryEnvelope,recordExportReceipt,readPreviousSave,readPreviousSaves,LOCAL_SAVE_LIMIT
} from '../src/storage.js';

/** Modelo mínimo de transacción: lecturas asíncronas, cambios provisionales,
 * commit al terminar y rollback íntegro en abort; NO sustituye a Safari real. */
function memoryDb(initial={},options={}){
  let actual=structuredClone(initial);
  const db={
    snapshot:()=>structuredClone(actual),
    transaction(){
      let staged=structuredClone(actual),pending=0,aborted=false,complete=false;
      const tx={
        oncomplete:null,onerror:null,onabort:null,
        abort(){if(aborted||complete)return;aborted=true;queueMicrotask(()=>tx.onabort?.());},
        objectStore(){
          return {
            get(key){
              const req={result:undefined,onsuccess:null,onerror:null};
              pending++;
              queueMicrotask(()=>{
                if(aborted)return;
                req.result=structuredClone(staged[key]);
                req.onsuccess?.();
                pending--;
                if(pending===0)queueMicrotask(()=>{
                  if(aborted||complete)return;
                  actual=staged;complete=true;tx.oncomplete?.();
                });
              });
              return req;
            },
            put(value,key){
              if(aborted||complete)throw Error('Transacción cerrada');
              if(options.failPut===key)throw Error('Fallo de escritura simulado: '+key);
              staged[key]=structuredClone(value);
            },
            delete(key){
              if(aborted||complete)throw Error('Transacción cerrada');
              delete staged[key];
            }
          };
        }
      };
      return tx;
    }
  };
  return db;
}
const envelope=label=>({
  format:'CuadernoDocenteEncrypted',version:1,kdf:'PBKDF2-SHA-256',
  iterations:310000,salt:'salt-'+label,iv:'iv-'+label,data:'data-'+label
});
test('restauración válida sustituye principal y conserva rescate cifrado',async()=>{
  const old=envelope('ipad'),next=envelope('iphone');
  const db=memoryDb({main:old});
  const rescue=await replaceEnvelopeWithRecovery(db,next,old);
  assert.equal(rescue.version,1);
  assert.deepEqual(rescue.envelope,old);
  assert.deepEqual(db.snapshot().main,next);
  assert.deepEqual((await readRecoveryEnvelope(db)).envelope,old);
});
test('restauración con versión esperada antigua se rechaza sin tocar ninguna copia',async()=>{
  const old=envelope('ipad'),concurrent=envelope('other-tab'),incoming=envelope('iphone');
  const db=memoryDb({main:concurrent,'pre-restore':{version:1,createdAt:'2026-11-22T08:00:00Z',envelope:old}});
  const before=db.snapshot();
  await assert.rejects(replaceEnvelopeWithRecovery(db,incoming,old),/Otra pestaña/);
  assert.deepEqual(db.snapshot(),before);
});
test('fallo al escribir principal revierte también el rescate provisional',async()=>{
  const old=envelope('ipad'),incoming=envelope('iphone');
  const prior={version:1,createdAt:'2026-11-20T08:00:00Z',envelope:envelope('older')};
  const db=memoryDb({main:old,'pre-restore':prior},{failPut:'main'});
  const before=db.snapshot();
  await assert.rejects(replaceEnvelopeWithRecovery(db,incoming,old),/Fallo de escritura/);
  assert.deepEqual(db.snapshot(),before);
});
test('rescate invierte la restauración y guarda la versión nueva como recuperación',async()=>{
  const old=envelope('ipad'),incoming=envelope('iphone');
  const db=memoryDb({main:old});
  const rescue=await replaceEnvelopeWithRecovery(db,incoming,old);
  const reverse=await swapRecoveryEnvelope(db,incoming,rescue);
  assert.deepEqual(db.snapshot().main,old);
  assert.deepEqual(reverse.envelope,incoming);
  assert.deepEqual(db.snapshot()['pre-restore'].envelope,incoming);
  assert.deepEqual((await readRecoveryEnvelope(db)).envelope,incoming);
});
test('no se puede recuperar con un rescate modificado por otra pestaña',async()=>{
  const old=envelope('ipad'),newer=envelope('iphone');
  const rescue={version:1,createdAt:'2026-11-20T08:00:00Z',envelope:old};
  const db=memoryDb({main:newer,'pre-restore':rescue});
  const before=db.snapshot(),stale={...rescue,createdAt:'2026-11-19T08:00:00Z'};
  await assert.rejects(swapRecoveryEnvelope(db,newer,stale),/Otra pestaña/);
  assert.deepEqual(db.snapshot(),before);
});
test('guardado y acuse de exportación rechazan copias desactualizadas',async()=>{
  const original=envelope('ipad'),saved=envelope('iphone'),stale=envelope('old');
  const db=memoryDb({main:original}),receipt={
    version:1,bookId:'cuaderno-1',head:'revision-2',exportedAt:'2026-11-22T08:00:00Z'
  };
  await writeEnvelope(db,saved,original);
  assert.deepEqual(db.snapshot().main,saved);
  const before=db.snapshot();
  await assert.rejects(writeEnvelope(db,stale,original),/Otra pestaña/);
  await assert.rejects(recordExportReceipt(db,receipt,original),/Otra pestaña/);
  assert.deepEqual(db.snapshot(),before);
  assert(sameEnvelope(db.snapshot().main,saved));
});

test('restauraciones consecutivas conservan solamente el rescate inmediato sin alterar sobres ajenos',async()=>{
  const original=envelope('ipad'),version2=envelope('iphone'),version3=envelope('ipad-again');
  const db=memoryDb({main:original,'last-verified-export-v1':{version:1,bookId:'ficticio',head:'revision-1',exportedAt:'2026-11-22T08:00:00Z'}});
  const first=await replaceEnvelopeWithRecovery(db,version2,original);
  assert.deepEqual(first.envelope,original);
  const second=await replaceEnvelopeWithRecovery(db,version3,version2);
  assert.deepEqual(second.envelope,version2);
  assert.deepEqual(db.snapshot().main,version3);
  const restored=await swapRecoveryEnvelope(db,version3,second);
  assert.deepEqual(db.snapshot().main,version2);
  assert.deepEqual(restored.envelope,version3);
  const restoredAgain=await swapRecoveryEnvelope(db,version2,restored);
  assert.deepEqual(db.snapshot().main,version3);
  assert.deepEqual(restoredAgain.envelope,version2);
  assert.deepEqual(db.snapshot()['last-verified-export-v1'].bookId,'ficticio');
});
test('interrupción al guardar el rescate revierte el principal y no elimina un rescate anterior',async()=>{
  const previous=envelope('version-anterior'),replacement=envelope('nueva');
  const existingRescue={version:1,createdAt:'2026-11-19T08:00:00Z',envelope:envelope('anterior-al-anterior')};
  const db=memoryDb({main:previous,'pre-restore':existingRescue},{failPut:'pre-restore'});
  const before=db.snapshot();
  await assert.rejects(replaceEnvelopeWithRecovery(db,replacement,previous),/Fallo de escritura/);
  assert.deepEqual(db.snapshot(),before);
});
test('sin versión esperada nunca se inicia una sustitución',async()=>{
  const previous=envelope('actual'),db=memoryDb({main:previous});
  const before=db.snapshot();
  await assert.rejects(replaceEnvelopeWithRecovery(db,envelope('otra'),undefined),/versión esperada/);
  assert.deepEqual(db.snapshot(),before);
});

test('guardado anterior cifrado se conserva después del commit y rota sin alterar rescate',async()=>{
 const original=envelope('same-key'),next={...original,iv:'next',data:'cipher-next'},last={...next,iv:'last',data:'cipher-last'};
 const rescue={version:1,createdAt:'2026-11-20T08:00:00Z',envelope:envelope('older')};
 const db=memoryDb({main:original,'pre-restore':rescue});
 await writeEnvelope(db,next,original,undefined,true);
 assert.deepEqual((await readPreviousSave(db)).envelope,original);
 await writeEnvelope(db,last,next,undefined,true);
 assert.deepEqual((await readPreviousSave(db)).envelope,next);
 assert.deepEqual(db.snapshot().main,last);
 assert.deepEqual(db.snapshot()['pre-restore'],rescue);
});
test('guardado anterior y principal revierten juntos ante fallo o versión concurrente',async()=>{
 const original=envelope('same-key'),next={...original,iv:'next',data:'next'},stale={...original,iv:'stale'};
 for(const failPut of ['main','previous-save-v1']){
  const db=memoryDb({main:original},{failPut}),before=db.snapshot();
  await assert.rejects(writeEnvelope(db,next,original,undefined,true),/Fallo de escritura/);
  assert.deepEqual(db.snapshot(),before);
 }
 const db=memoryDb({main:original}),before=db.snapshot();
 await assert.rejects(writeEnvelope(db,next,stale,undefined,true),/Otra pestaña/);
 assert.deepEqual(db.snapshot(),before);
});
test('restauración, actualización remota y cambio de clave descartan el guardado anterior',async()=>{
 const original=envelope('same-key'),next={...original,iv:'next',data:'next'},remote={...next,iv:'remote',data:'remote'};
 for(const mode of ['restore','remote','key']){
  const db=memoryDb({main:original});
  await writeEnvelope(db,next,original,undefined,true);
  assert.ok(await readPreviousSave(db));
  if(mode==='restore')await replaceEnvelopeWithRecovery(db,remote,next);
  if(mode==='remote')await writeEnvelope(db,remote,next);
  if(mode==='key')await writeEnvelope(db,envelope('different-key'),next,undefined,true);
  assert.equal(await readPreviousSave(db),null);
 }
});

test('historial conserva las cinco versiones anteriores más recientes y migra un rescate singular',async()=>{
 const original=envelope('same-key');
 const db=memoryDb({main:original,'previous-save-v1':{version:1,createdAt:'2026-11-20T08:00:00Z',envelope:{...original,iv:'legacy',data:'legacy'}}});
 let current=original;
 for(let i=0;i<8;i++){
   const next={...original,iv:'iv-'+i,data:'cipher-'+i};
   await writeEnvelope(db,next,current,undefined,true);current=next;
 }
 const list=await readPreviousSaves(db);
 assert.equal(list.length,LOCAL_SAVE_LIMIT);
 assert.deepEqual(list.map(x=>x.envelope.data),['cipher-6','cipher-5','cipher-4','cipher-3','cipher-2']);
 assert.deepEqual(db.snapshot().main,current);
});
test('un historial demasiado grande nunca impide el guardado por el límite lógico',async()=>{
 const original={...envelope('same-key'),data:'x'.repeat(12_000_001)},next={...original,iv:'new',data:'new'};
 const db=memoryDb({main:original});
 await writeEnvelope(db,next,original,undefined,true);
 assert.deepEqual(await readPreviousSaves(db),[]);
 assert.deepEqual(db.snapshot().main,next);
});

test('historial transaccional conserva un sobre AES-GCM realmente descifrable de la revisión anterior',async()=>{
 const {createVault,seal,saltFromEnvelope,unlockVault}=await import('../src/vault.js');
 const password='Ficticio R12 suficientemente largo';
 const before={marker:'datos ficticios anteriores',edition:'fisica-quimica'};
 const {key,envelope:original}=await createVault(password,before);
 const after={...before,marker:'datos ficticios actuales'};
 const next=await seal(after,key,saltFromEnvelope(original));
 const db=memoryDb({main:original});await writeEnvelope(db,next,original,undefined,true);
 const previous=await readPreviousSave(db);assert.deepEqual((await unlockVault(password,previous.envelope)).doc,before);
 assert.deepEqual((await unlockVault(password,db.snapshot().main)).doc,after);
 assert.equal(JSON.stringify(db.snapshot()).includes('datos ficticios anteriores'),false);
 await assert.rejects(unlockVault('contraseña incorrecta larga',previous.envelope));
});
