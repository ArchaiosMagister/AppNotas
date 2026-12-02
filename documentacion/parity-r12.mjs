import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {initialNotebook,emptyNotebook,addGroup,addStudent,addAssessment,setGrade,addCompetency,setCompetencyLink,assertModel} from '../dist-fq/src/model.js';
import {evaluationClosure,reviewEvaluation,closeEvaluation,reopenEvaluation,assertClosedEvaluationChanges} from '../dist-fq/src/evaluation-closure.js';
import {replicateActivity,replicateConfiguration,previewClassesCsv,importClassesCsv,classSummary} from '../dist-fq/src/fq-parallel.js';
import {officialCompetenciesForGroup} from '../dist-fq/src/official-competencies.js';
const subject='Física y Química 3.º',level='3eso',course='2026-2027';
function fixture(){
 const d=initialNotebook(),a=d.groups[0],b=addGroup(d,'3B',subject,course,level),c=addGroup(d,'3C',subject,course,level),p=d.periods[0].id;
 const student=addStudent(d,c.id,'Alumno ficticio C');
 const exam=addAssessment(d,{name:'Control C',groupId:c.id,periodId:p,categoryId:d.categories[0].id,orthography:null});
 setGrade(d,student.id,exam.id,8);
 closeEvaluation(d,c.id,p);
 assertModel(d);
 return {d,a,b,c,p,exam,student};
}
test('una actividad compartida no puede modificar una evaluación cerrada; rollback de todos los grupos',()=>{
 const {d,a,b,c,p}=fixture(),before=JSON.stringify(d),activityId=d.assessments.find(x=>x.groupId===a.id).id;
 assert.throws(()=>replicateActivity(d,{sourceId:a.id,targetIds:[b.id,c.id],periodId:p,activityId}),/Evaluación cerrada en 3C/);
 assert.equal(JSON.stringify(d),before);
 assert.equal(replicateActivity(d,{sourceId:a.id,targetIds:[b.id],periodId:p,activityId}),1);
 assert.equal(JSON.stringify(d.grades),JSON.stringify(JSON.parse(before).grades));assertModel(d);
});
test('no se copia programación a una clase que tenga alguna evaluación cerrada',()=>{
 const {d,a,b,c}=fixture(),before=JSON.stringify(d);
 assert.throws(()=>replicateConfiguration(d,{sourceId:a.id,targetIds:[b.id,c.id]}),/Evaluación cerrada en 3C/);
 assert.equal(JSON.stringify(d),before);
});
test('CSV con una clase cerrada se rechaza tanto en vista previa como en la transacción',()=>{
 const {d}=fixture(),before=JSON.stringify(d),options={level,subject,course,text:'nombre;grupo\nFicticio B;3B\nFicticio C nuevo;3C'};
 assert.throws(()=>previewClassesCsv(d,options),/evaluación cerrada/);
 assert.throws(()=>importClassesCsv(d,options),/evaluación cerrada/);
 assert.equal(JSON.stringify(d),before);
});
test('un grupo cerrado se puede utilizar como origen sin desbloquearlo ni copiar calificaciones',()=>{
 const {d,b,c,p,exam}=fixture(),before=structuredClone(d);
 assert.equal(replicateActivity(d,{sourceId:c.id,targetIds:[b.id],periodId:p,activityId:exam.id}),1);
 assert.deepEqual(d.grades,before.grades);assert.deepEqual(d.evaluationClosures,before.evaluationClosures);
 assert.doesNotThrow(()=>assertClosedEvaluationChanges(before,d));assertModel(d);
});
test('vista de curso diferencia cierre de cada clase y cada período sin modificar las medias',()=>{
 const {d,c,p}=fixture();const opts={level,subject,course,periodId:p};
 const before=classSummary(d,opts);assert.equal(before.find(x=>x.id===c.id).closed,true);assert.equal(before.filter(x=>x.closed).length,1);
 assert.equal(classSummary(d,{...opts,periodId:d.periods[1].id}).some(x=>x.closed),false);
 reopenEvaluation(d,c.id,p);const after=classSummary(d,opts);
 assert.deepEqual(after,before.map(x=>({...x,closed:false})));assertModel(d);
});
test('revisión de evaluación utiliza el catálogo legal vigente aunque se consulte otra versión',()=>{
 const d=emptyNotebook(),g=addGroup(d,'2A','Física',course,'2bach'),p=d.periods[0].id,s=addStudent(d,g.id,'Alumno ficticio');
 const current=officialCompetenciesForGroup(g);assert.ok(current?.competencias.length);
 const a=addAssessment(d,{name:'Control',groupId:g.id,periodId:p,categoryId:d.categories[0].id,orthography:null});setGrade(d,s.id,a.id,8);
 const linked=addCompetency(d,'CE1',g.id,current.competencias[0].key);setCompetencyLink(d,linked.id,d.categories[0].id,1);
 const expected=reviewEvaluation(d,g.id,p,'auto');assert.equal(expected.students[0].missingCompetencies.length,current.competencias.length-1);
 assert.deepEqual(reviewEvaluation(d,g.id,p,'2026'),expected);
});
test('ámbito científico usa competencias propias en el informe de cierre',()=>{
 const d=emptyNotebook(),g=addGroup(d,'3A','Ámbito Científico 3.º',course,level),p=d.periods[0].id,s=addStudent(d,g.id,'Alumno ficticio');
 const ce=addCompetency(d,'Investigación',g.id),a=addAssessment(d,{name:'Práctica',groupId:g.id,periodId:p,categoryId:d.categories[0].id,orthography:null});setGrade(d,s.id,a.id,9);
 assert.deepEqual(reviewEvaluation(d,g.id,p).students[0].missingCompetencies,['Investigación']);setCompetencyLink(d,ce.id,d.categories[0].id,1);
 assert.deepEqual(reviewEvaluation(d,g.id,p).students[0].missingCompetencies,[]);closeEvaluation(d,g.id,p);assert.ok(evaluationClosure(d,g.id,p));assertModel(d);
});
test('evaluación cerrada y reapertura persisten con el modelo validado y no se copian al crear otras clases',()=>{
 const {d,c,p}=fixture();const before=JSON.stringify(d.evaluationClosures);const newGroup=addGroup(d,'3D',subject,course,level);
 assert.equal(evaluationClosure(d,newGroup.id,p),null);assert.equal(JSON.stringify(d.evaluationClosures),before);assertModel(d);
 const bad=structuredClone(d);bad.evaluationClosures.push({...bad.evaluationClosures[0]});assert.throws(()=>assertModel(bad),/Cierres/);
 assert.equal(evaluationClosure(JSON.parse(JSON.stringify(d)),c.id,p).closedAt,d.evaluationClosures[0].closedAt);
});
test('ruta de persistencia protege cierres antes de cifrar y guarda historial; precarga incluye el módulo',()=>{
 const read=f=>fs.readFileSync(new URL('../dist-fq/'+f,import.meta.url),'utf8'),app=read('app.js'),sw=read('sw.js');
 assert.match(app,/action\(next\);assertClosedEvaluationChanges\(before,next,reopen\);assertModel\(next\)/);
 assert.match(app,/assertClosedEvaluationChanges\(STATE.doc,step.doc\);assertModel\(step.doc\)/);
 assert.match(app,/writeEnvelope\(STATE.db,envelope,STATE.envelope,undefined,true\)/);
 assert.match(app,/id="backup-previous-save"/);assert.match(app,/AppNotas-FQ-guardado-/);
 assert.match(sw,/'\.\/src\/evaluation-closure\.js'/);assert.match(app,/'\.\/src\/evaluation-closure\.js'/);
});
test('la copia portátil preserva cierre, nota, condición de edición y posibilidad de reapertura',async()=>{
 const {createVault,saltFromEnvelope}=await import('../dist-fq/src/vault.js');
 const {ensureBookMetadata,createPortableCopy,decodeBackupContent}=await import('../dist-fq/src/cuaderno.js');
 const {d,c,p,exam,student}=fixture();ensureBookMetadata(d);
 const password='Contraseña de prueba R12 no real';const {key,envelope}=await createVault(password,d);
 const {file}=await createPortableCopy(d,key,saltFromEnvelope(envelope));
 assert.ok(!JSON.stringify(file).includes(student.name));
 const restored=(await decodeBackupContent(file,password)).doc;assertModel(restored);assert.deepEqual(restored.evaluationClosures,d.evaluationClosures);
 const changed=structuredClone(restored);setGrade(changed,student.id,exam.id,3);assert.throws(()=>assertClosedEvaluationChanges(restored,changed),/cerrada/);
 const reopened=structuredClone(restored);reopenEvaluation(reopened,c.id,p);assert.doesNotThrow(()=>assertClosedEvaluationChanges(restored,reopened,{groupId:c.id,periodId:p}));
 setGrade(reopened,student.id,exam.id,3);assertModel(reopened);
});
