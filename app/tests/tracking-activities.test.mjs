import test from 'node:test';
import assert from 'node:assert/strict';
import {initialNotebook,assertModel,migrateNotebook,addGroup,addStudent,removeStudent,removePeriod,addTrackingActivity,updateTrackingActivity,removeTrackingActivity,setTrackingStatus,trackingStatus,trackingDefinitions,trackingOptions,studentTracking,markTrackingPending} from '../src/model.js';
import {overallGrade,itacaGrade,finalGrade,competencyGrade,calculationBreakdown} from '../src/calculations.js';
import {reviewEvaluation,evaluationSignature,assertClosedEvaluationChanges} from '../src/evaluation-closure.js';
import {periodClassStatistics,finalClassStatistics} from '../src/statistics.js';
import {createVault,unlockVault,saltFromEnvelope} from '../src/vault.js';
import {ensureBookMetadata,createPortableCopy,readBackupFile} from '../src/cuaderno.js';
import {recordChange,stepHistory,emptyHistory} from '../src/history.js';
const setup=()=>{const doc=initialNotebook(),group=doc.groups[0],period=doc.periods[0],student=doc.students[0];return {doc,group,period,student};};
const add=(doc,group,period,extra={})=>addTrackingActivity(doc,{name:'Ficha de repaso',groupId:group.id,periodId:period.id,...extra});

test('seguimiento no evaluable no altera calificaciones, competencias, cierres ni estadísticas',()=>{
 const {doc,group,period,student}=setup();
 doc.evaluationClosures=[{groupId:group.id,periodId:period.id,closedAt:new Date().toISOString()}];
 const before=structuredClone(doc);
 const measure=d=>({grade:overallGrade(d,student.id,group.id,period.id),itaca:itacaGrade(d,student.id,group.id,period.id),final:finalGrade(d,student.id,group.id),competencies:d.competencies.map(c=>competencyGrade(d,student.id,c.id,group.id,period.id)),breakdown:calculationBreakdown(d,student.id,group.id,period.id),review:reviewEvaluation(d,group.id,period.id),periodStats:periodClassStatistics(d,group.id,period.id),finalStats:finalClassStatistics(d,group.id),signature:evaluationSignature(d,group.id,period.id)});
 const baseline=measure(doc),a=add(doc,group,period);
 for(const status of ['no','partial','late','excused','yes','']){setTrackingStatus(doc,a.id,student.id,status);assert.deepEqual(measure(doc),baseline);}
 markTrackingPending(doc,a.id);
 assert.deepEqual(doc.grades,before.grades);assert.deepEqual(doc.assessments,before.assessments);
 assertClosedEvaluationChanges(before,doc);assertModel(doc);
});

test('alta, edición, borrado, aislamiento por grupo y periodo, y estado inicial',()=>{
 const {doc,group,period,student}=setup();
 const a=add(doc,group,period,{name:'  Ficha  ',date:'2026-12-11'});
 assert.equal(a.name,'Ficha');assert.equal(a.visibleToStudent,false);assert.equal(trackingStatus(a,student.id),'');
 const otherPeriod=doc.periods[1],b=add(doc,group,otherPeriod,{kind:'completion'});
 const other=addGroup(doc,'Griego','Griego I','2026-2027','1bach'),outsider=addStudent(doc,other.id,'Otro alumno');
 const c=add(doc,other,period);
 assert.deepEqual(trackingDefinitions(doc,group.id,period.id),[a]);
 assert.throws(()=>setTrackingStatus(doc,a.id,outsider.id,'yes'),/ajeno/);
 setTrackingStatus(doc,a.id,student.id,'no');
 assert.equal(trackingStatus(b,student.id),'');assert.equal(trackingStatus(c,outsider.id),'');
 assert.throws(()=>updateTrackingActivity(doc,a.id,{kind:'review'}),/estados registrados/);
 updateTrackingActivity(doc,a.id,{name:'Ficha revisada',visibleToStudent:true});
 assert.equal(trackingStatus(a,student.id),'no');
 removeTrackingActivity(doc,b.id);assert.equal(trackingDefinitions(doc,group.id,otherPeriod.id).length,0);
 assertModel(doc);
});

test('acción colectiva solo asigna los estados sin registrar, y reponer el estado vacío no crea nota',()=>{
 const {doc,group,period,student}=setup(),a=add(doc,group,period),second=doc.students[1];
 setTrackingStatus(doc,a.id,student.id,'no');setTrackingStatus(doc,a.id,second.id,'excused');
 assert.equal(markTrackingPending(doc,a.id),doc.students.length-2);
 assert.equal(trackingStatus(a,student.id),'no');assert.equal(trackingStatus(a,second.id),'excused');
 const before=structuredClone(doc);assert.equal(markTrackingPending(doc,a.id),0);assert.deepEqual(doc,before);
 setTrackingStatus(doc,a.id,student.id,'');assert.equal(trackingStatus(a,student.id),'');
 assert(!a.records.some(r=>r.studentId===student.id));assertModel(doc);
});

test('privacidad: en sesión individual se muestran solo registros autorizados del alumno',()=>{
 const {doc,group,period,student}=setup(),a=add(doc,group,period),b=add(doc,group,period,{name:'Visible',visibleToStudent:true,kind:'review'});
 setTrackingStatus(doc,a.id,student.id,'no');setTrackingStatus(doc,b.id,student.id,'yes');
 setTrackingStatus(doc,b.id,doc.students[1].id,'no');
 assert.equal(studentTracking(doc,group.id,period.id,student.id).length,2);
 const visible=studentTracking(doc,group.id,period.id,student.id,true);
 assert.deepEqual(visible,[{id:b.id,name:'Visible',date:'',visibleToStudent:true,status:'yes',label:'Revisado'}]);
 assert.deepEqual(studentTracking(doc,group.id,period.id,'no-existe',true),[]);
});

test('valida fechas, estados, tipos, duplicados y referencias antes de guardar',()=>{
 const {doc,group,period,student}=setup();
 for(const extra of [{kind:'constructor'},{name:' '},{date:'2026-02-31'},{date:'no'},{visibleToStudent:'sí'}]){
  assert.throws(()=>add(doc,group,period,extra),/inválida/);
 }
 assert.equal(doc.trackingActivities,undefined);
 const a=add(doc,group,period);assert.throws(()=>setTrackingStatus(doc,a.id,student.id,'0'),/inválido/);
 setTrackingStatus(doc,a.id,student.id,'yes');assertModel(doc);
 for(const mutate of [d=>d.trackingActivities.push(structuredClone(d.trackingActivities[0])),d=>d.trackingActivities[0].records.push({studentId:student.id,status:'no'}),d=>d.trackingActivities[0].records[0].status='bogus',d=>d.trackingActivities[0].periodId='missing']){
  const copy=structuredClone(doc);mutate(copy);assert.throws(()=>assertModel(copy));
 }
 assert.deepEqual(trackingOptions('completion').map(x=>x[1]),['Sin registrar','Realizado','No realizado','Realización parcial','Justificado']);
});

test('compatibilidad antigua, eliminación en cascada y deshacer',()=>{
 const {doc,group,period,student}=setup();
 assert.equal(doc.trackingActivities,undefined);assert.equal(migrateNotebook(doc).migrated,false);
 const a=add(doc,group,period),b=add(doc,group,doc.periods[1]);setTrackingStatus(doc,a.id,student.id,'yes');setTrackingStatus(doc,b.id,student.id,'no');
 const original=structuredClone(doc);removeStudent(doc,student.id);assert.equal(a.records.length,0);assert.equal(b.records.length,0);
 removePeriod(doc,period.id);assert.deepEqual(doc.trackingActivities,[b]);assertModel(doc);
 const history=recordChange(emptyHistory(),original,doc,'Borrado');
 assert.deepEqual(stepHistory(history,doc,'undo').doc,original);
});

test('copia cifrada y restauración mantienen los estados sin texto identificable en el archivo',async()=>{
 const {doc,group,period,student}=setup(),a=add(doc,group,period,{name:'Seguimiento ficticio confidencial'});
 setTrackingStatus(doc,a.id,student.id,'late');ensureBookMetadata(doc);
 const password='Frase muy larga para prueba de seguimiento 2026!';
 const {key,envelope}=await createVault(password,doc);
 assert.deepEqual((await unlockVault(password,envelope)).doc.trackingActivities,doc.trackingActivities);
 const portable=await createPortableCopy(doc,key,saltFromEnvelope(envelope));
 const bytes=JSON.stringify(portable.file);assert(!bytes.includes(a.name));
 const restored=await readBackupFile({size:bytes.length,text:async()=>bytes},password);
 assert.deepEqual(restored.doc.trackingActivities,doc.trackingActivities);assertModel(restored.doc);
});

test('entrega tardía: estado independiente, visible, válido solo para entregas y respetado por la acción colectiva',()=>{
 const {doc,group,period,student}=setup(),a=add(doc,group,period,{visibleToStudent:true}),b=add(doc,group,period,{kind:'completion'}),c=add(doc,group,period,{kind:'review'});
 assert.deepEqual(trackingOptions('delivery').map(x=>x[1]),['Sin registrar','Entregado','Entrega tardía','No entregado','Entrega parcial','Justificado']);
 assert.throws(()=>setTrackingStatus(doc,b.id,student.id,'late'),/inválido/);
 assert.throws(()=>setTrackingStatus(doc,c.id,student.id,'late'),/inválido/);
 const initial=structuredClone(doc.grades);
 setTrackingStatus(doc,a.id,student.id,'no');setTrackingStatus(doc,a.id,student.id,'late');
 assert.equal(trackingStatus(a,student.id),'late');
 assert.equal(markTrackingPending(doc,a.id),doc.students.length-1);
 assert.equal(trackingStatus(a,student.id),'late');
 assert.equal(studentTracking(doc,group.id,period.id,student.id,true)[0].label,'Entrega tardía');
 const invalid=structuredClone(doc);invalid.trackingActivities.find(x=>x.id===b.id).records.push({studentId:student.id,status:'late'});
 assert.throws(()=>assertModel(invalid),/seguimiento inválido/);
 assert.deepEqual(doc.grades,initial);assertModel(doc);
});

test('penalizaciones reversibles por estado y actividad, sin modificar las notas',async()=>{
 const {doc,group,period,student}=setup();
 const {effectiveAssessmentScore}=await import('../src/calculations.js');
 const targets=doc.assessments.filter(a=>a.groupId===group.id&&a.periodId===period.id).slice(0,2);
 assert.equal(targets.length,2);
 const grades=targets.map(a=>({studentId:student.id,assessmentId:a.id,score:7}));
 const scores=()=>targets.map((a,i)=>effectiveAssessmentScore(doc,a,grades[i]));
 const base=scores();
 const t=add(doc,group,period,{penalties:targets.flatMap(({id:assessmentId})=>[
  {assessmentId,status:'no',points:10},{assessmentId,status:'partial',points:0.5}
 ])});
 assertModel(doc);
 assert.deepEqual(scores(),base);
 setTrackingStatus(doc,t.id,student.id,'partial');
 assert.deepEqual(scores(),base.map(x=>Math.max(0,x-0.5)));
 setTrackingStatus(doc,t.id,student.id,'no');
 assert.deepEqual(scores(),[0,0]);
 setTrackingStatus(doc,t.id,student.id,'yes');
 assert.deepEqual(scores(),base);
 assert.throws(()=>updateTrackingActivity(doc,t.id,{penalties:[{...t.penalties[0],points:-1}]}));
});
