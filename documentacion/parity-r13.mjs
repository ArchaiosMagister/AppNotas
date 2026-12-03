import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {initialNotebook,emptyNotebook,addGroup,addStudent,addAssessment,setGrade,assertModel,updateGroupInfo} from '../dist-fq/src/model.js';
import {closeEvaluation,reopenEvaluation,evaluationEditability,assertClosedEvaluationChanges} from '../dist-fq/src/evaluation-closure.js';
import {closedTargetReason,previewClassesCsv,importClassesCsv,replicateActivity} from '../dist-fq/src/fq-parallel.js';
import {previewGradeBatch,applyGradeBatch,gradeBatchEligible,setNotSubmitted,setPendingJustified} from '../dist-fq/src/model.js';
import {linkStudentRecords,unlinkStudentRecord,suggestStudentLinks,saveTutorship} from '../dist-fq/src/evaluation-groups.js';
const level='3eso',subject='Física y Química 3.º',course='2026-2027';
function fixture(){
 const d=initialNotebook(),a=d.groups[0],b=addGroup(d,'3.º B',subject,course,level),c=addGroup(d,'3.º C',subject,course,level),p=d.periods[0].id,q=d.periods[1].id;
 const student=addStudent(d,c.id,'Ficticio C');const exam=addAssessment(d,{name:'Examen C',groupId:c.id,periodId:p,categoryId:d.categories[0].id,orthography:null});
 setGrade(d,student.id,exam.id,8);closeEvaluation(d,c.id,p);assertModel(d);
 return {d,a,b,c,p,q,exam,student};
}
test('la editabilidad distingue clase cerrada y período cerrado',()=>{
 const {d,b,c,p,q}=fixture();assert.deepEqual(evaluationEditability(d,c.id,p),{periodClosed:true,groupHasClosed:true});
 assert.deepEqual(evaluationEditability(d,c.id,q),{periodClosed:false,groupHasClosed:true});
 assert.deepEqual(evaluationEditability(d,b.id,p),{periodClosed:false,groupHasClosed:false});
 reopenEvaluation(d,c.id,p);assert.deepEqual(evaluationEditability(d,c.id,p),{periodClosed:false,groupHasClosed:false});
});
test('los destinos muestran el bloqueo del período al compartir, y cualquier cierre al copiar programación',()=>{
 const {d,b,c,p,q}=fixture();assert.match(closedTargetReason(d,c.id,p,'activity'),/cerrada/);
 assert.equal(closedTargetReason(d,c.id,q,'activity'),null);
 assert.match(closedTargetReason(d,c.id,q,'configuration'),/cerrada/);
 assert.equal(closedTargetReason(d,b.id,p,'configuration'),null);
 assert.throws(()=>closedTargetReason(d,c.id,p,'unknown'),/desconocida/);
});
test('CSV reconoce la clase 3.º B mediante variantes explícitas sin cambiar su nombre',()=>{
 const {d,b}=fixture(),options={level,subject,course,text:'nombre;grupo\nFicticio Uno;3B\nFicticio Dos;3 ESO B'};
 const before=JSON.stringify(d),expected=previewClassesCsv(d,options);
 assert.equal(JSON.stringify(d),before);assert.deepEqual(expected,[{id:b.id,name:'3.º B',count:2}]);
 assert.deepEqual(importClassesCsv(d,{...options,expected}),[{id:b.id,count:2}]);
 assert.equal(d.students.filter(s=>s.groupId===b.id).length,2);assert.equal(d.groups.find(g=>g.id===b.id).name,'3.º B');assertModel(d);
});
test('CSV alias hacia un destino cerrado cancela toda la importación',()=>{
 const {d}=fixture(),before=JSON.stringify(d),options={level,subject,course,text:'nombre;grupo\nFicticio B;3B\nFicticio C nuevo;3C'};
 assert.throws(()=>previewClassesCsv(d,options),/cerrada/);assert.throws(()=>importClassesCsv(d,options),/cerrada/);assert.equal(JSON.stringify(d),before);
});
test('CSV no adivina clases en desdobles ni en variantes históricas ambiguas',()=>{
 const {d,b}=fixture();const x=addGroup(d,'3.º B desdoble',subject,course,level);assert.ok(x.id);
 const options={level,subject,course,text:'nombre;grupo\nFicticio;3B'};
 assert.equal(previewClassesCsv(d,options)[0].id,b.id);
 // Datos históricos anteriores a la comprobación de equivalencias: no fusionarlos.
 const historical=structuredClone(d);historical.groups.push({...historical.groups.find(g=>g.id===b.id),id:'legacy-other',name:'3 ESO B'});
 assert.throws(()=>previewClassesCsv(historical,options),/ambiguo/);
 assert.equal(previewClassesCsv(historical,{...options,text:'nombre;grupo\nFicticio;3.º B'})[0].id,b.id);
 assert.throws(()=>previewClassesCsv(d,{...options,text:'nombre;grupo\nFicticio;3 B laboratorio'}),/desconocido/);
});
test('la protección de la transacción persiste independientemente del estado de los controles',()=>{
 const {d,c,p,exam,student}=fixture();const changed=structuredClone(d);setGrade(changed,student.id,exam.id,2);
 assert.throws(()=>assertClosedEvaluationChanges(d,changed),/cerrada/);
 const reopened=structuredClone(d);reopenEvaluation(reopened,c.id,p);setGrade(reopened,student.id,exam.id,2);
 assert.throws(()=>assertClosedEvaluationChanges(d,reopened,{groupId:c.id,periodId:p}),/cerrada/);
});
test('integración: aviso, solo lectura, revisión directa, filtros de destino y versiones de caché consistentes',()=>{
 const read=f=>fs.readFileSync(new URL('../dist-fq/'+f,import.meta.url),'utf8'),app=read('app.js'),index=read('index.html'),sw=read('sw.js'),ui=read('src/fq-parallel-ui.js');
 assert.match(app,/\$\{renderClosureNotice\(\)\}<div id="tab-content">/);assert.match(app,/bindClosureControls\(\);\s*paintGrades/);
 assert.match(app,/el\.readOnly=true/);assert.match(app,/fq-closure-review.*openEvaluationReview/);assert.match(app,/Reabre la evaluación cerrada/);
 assert.match(ui,/closedTargetReason\(state\.doc,g\.id,periodId,operation\)/);assert.match(ui,/reason\?' disabled'/);
 assert.match(app,/R0\.13/);assert.match(index,/R0\.13/);assert.match(sw,/appnotas-fq-static-v013/);assert.match(app,/appnotas-fq-static-v013/);
});

test('la interfaz de rúbricas, faltas y NP/AJ conserva la consulta y desactiva cambios cerrados',()=>{
 const app=fs.readFileSync(new URL('../dist-fq/app.js',import.meta.url),'utf8');
 assert.match(app,/Valoración de solo lectura/);assert.match(app,/Calificación de solo lectura/);
 assert.match(app,/\[data-rating-id\],\[data-rating-quick\],button\[type=submit\],#clear-rubric-grade/);
 assert.match(app,/#grade-action-np',dialog\)\.disabled=true;\$\('#grade-action-aj',dialog\)\.disabled=true/);
});

function linkedFixture(){
 const d=emptyNotebook(),a=addGroup(d,'3A',subject,course,level),b=addGroup(d,'3.º A','Biología y Geología 3.º',course,level);
 const x=addStudent(d,a.id,'Alumno ficticio'),y=addStudent(d,b.id,'Alumno ficticio');
 linkStudentRecords(d,[x.id,y.id]);return {d,a,b,x,y};
}
test('renombrar un grupo vinculado a otra clase paralela se rechaza sin modificar ningún dato',()=>{
 const {d,b,x,y}=linkedFixture(),before=JSON.stringify(d);
 assert.throws(()=>updateGroupInfo(d,b.id,'3B',course),/alumnos vinculados/);
 assert.equal(JSON.stringify(d),before);
 updateGroupInfo(d,b.id,'3 ESO A',course);assert.equal(x.personId,y.personId);assertModel(d);
 unlinkStudentRecord(d,y.id);updateGroupInfo(d,b.id,'3B',course);assertModel(d);
});
test('un grupo de tutoría no puede cambiar de curso silenciosamente, ni perder sus convocatorias',()=>{
 const d=emptyNotebook(),g=addGroup(d,'3A',subject,course,level);
 saveTutorship(d,{name:'3A',sources:[{groupId:g.id,originGroup:''}]});
 const before=JSON.stringify(d);assert.throws(()=>updateGroupInfo(d,g.id,'3A','2027-2028'),/tutoría/);assert.equal(JSON.stringify(d),before);assertModel(d);
});
test('sugerencias de identidad revisan la familia completa antes de proponer un enlace',()=>{
 const {d,a,b,x,y}=linkedFixture();
 // Third subject can share records with A; another record in the existing
 // subject must never be proposed via the linked Biology record.
 const z=addGroup(d,'3.º A desdoble',subject,course,level),duplicate=addStudent(d,z.id,'Alumno ficticio');
 const c=addGroup(d,'3A','Ámbito Científico 3.º',course,level),valid=addStudent(d,c.id,'Alumno ficticio');
 const before=JSON.stringify(d),p=suggestStudentLinks(d,course);
 assert.equal(JSON.stringify(d),before);
 assert.ok(!p.some(q=>[q.a.id,q.b.id].includes(duplicate.id)&&[q.a.id,q.b.id].includes(y.id)));
 assert.ok(p.some(q=>[q.a.id,q.b.id].includes(valid.id)&&[q.a.id,q.b.id].includes(x.id)));
 assert.throws(()=>linkStudentRecords(d,[y.id,duplicate.id]),/grupos distintos/);
 assert.equal(JSON.stringify(d),before);
});
test('un vínculo histórico incompatible no impide abrir el cuaderno ni se borra al renombrar otro grupo',()=>{
 const {d,a,b,x,y}=linkedFixture();b.name='3B';assertModel(d);
 const c=addGroup(d,'3C',subject,course,level);
 updateGroupInfo(d,c.id,'3 ESO C',course);assert.equal(x.personId,y.personId);assertModel(d);
 updateGroupInfo(d,b.id,'3.º A',course);assert.equal(x.personId,y.personId);assertModel(d);
});

function batchFixture(){
 const d=emptyNotebook(),g=addGroup(d,'3A',subject,course,level),p=d.periods[0].id;
 const students=['Uno','Dos','Tres'].map(n=>addStudent(d,g.id,'Ficticio '+n));
 const exam=addAssessment(d,{name:'Prueba',groupId:g.id,periodId:p,categoryId:d.categories[0].id,maxScore:5,orthography:null});
 const options={groupId:g.id,periodId:p,assessmentId:exam.id,studentIds:students.map(s=>s.id),text:'4,25\n—\n0'};
 return {d,g,p,students,exam,options};
}
test('notas por lotes: decimales, cero y huecos conservados, una vista previa sin mutaciones',()=>{
 const {d,students,exam,options}=batchFixture();setGrade(d,students[1].id,exam.id,3);const before=JSON.stringify(d);
 const preview=previewGradeBatch(d,options);assert.equal(JSON.stringify(d),before);
 assert.deepEqual(preview.rows.map(r=>r.after),[4.25,3,0]);
 assert.equal(applyGradeBatch(d,options,preview),2);assertModel(d);
 assert.equal(d.grades.find(g=>g.studentId===students[1].id).score,3);
 assert.equal(applyGradeBatch(d,options,previewGradeBatch(d,options)),0);
});
test('notas por lotes: última fila inválida no modifica ninguna nota',()=>{
 const {d,options}=batchFixture(),before=JSON.stringify(d);
 for(const text of ['4\n2\n6','4\n2','4\n2\n3,123','4\t2\n2\n1']){
  assert.throws(()=>previewGradeBatch(d,{...options,text}));assert.throws(()=>applyGradeBatch(d,{...options,text},{}));assert.equal(JSON.stringify(d),before);
 }
 assert.equal(previewGradeBatch(d,{...options,text:'4\r\n\r\n0\r\n'}).rows.length,3);
});
test('notas por lotes: NP y AJ nunca se sustituyen inadvertidamente',()=>{
 const {d,students,exam,options}=batchFixture();setNotSubmitted(d,students[0].id,exam.id,true);setPendingJustified(d,students[1].id,exam.id,true);
 const before=JSON.stringify(d);assert.throws(()=>previewGradeBatch(d,options),/NP\/AJ/);assert.equal(JSON.stringify(d),before);
 const safe={...options,text:'—\n\n2'};applyGradeBatch(d,safe,previewGradeBatch(d,safe));
 assert.ok(d.grades.find(g=>g.studentId===students[0].id).notSubmitted);assert.ok(d.grades.find(g=>g.studentId===students[1].id).pendingJustified);assertModel(d);
});
test('notas por lotes: una previsualización obsoleta no sobrescribe cambios ni alumnado',()=>{
 const {d,g,students,exam,options}=batchFixture(),preview=previewGradeBatch(d,options);
 setGrade(d,students[0].id,exam.id,2);const before=JSON.stringify(d);
 assert.throws(()=>applyGradeBatch(d,options,preview),/han cambiado/);assert.equal(JSON.stringify(d),before);
 addStudent(d,g.id,'Otro alumno');assert.throws(()=>applyGradeBatch(d,options,preview),/lista de alumnos/);
});
test('notas por lotes: cierre de evaluación, rúbricas y ortografía protegidos',()=>{
 const {d,g,p,students,exam,options}=batchFixture();for(const s of students)setGrade(d,s.id,exam.id,3);
 const preview=previewGradeBatch(d,options);closeEvaluation(d,g.id,p);
 assert.throws(()=>applyGradeBatch(d,options,preview),/cerrada/);assert.equal(gradeBatchEligible({...exam,rubricId:'rubric'}),false);assert.equal(gradeBatchEligible({...exam,orthography:{enabled:true}}),false);
});

test('un refresco diferido respeta el menú contextual y se reprograma al cerrarlo',()=>{
 const app=fs.readFileSync(new URL('../dist-fq/app.js',import.meta.url),'utf8');
 assert.match(app,/function canRefreshView\(\).*&&!periodMenu/);
 assert.match(app,/if\(activePointers.size\|\|activeEditor\(\)\|\|periodMenu\|\|STATE.pending>1\)/);
 assert.match(app,/function closePeriodMenu[\s\S]*?scheduleDeferredRefresh\(\);\n}/);
});
test('un guardado fallido ofrece rescate desde la vista actual y no afirma que el intento está guardado',()=>{
 const app=fs.readFileSync(new URL('../dist-fq/app.js',import.meta.url),'utf8');
 assert.match(app,/id="save-rescue" class="section-note hidden" role="alert"/);
 assert.match(app,/rescue.classList.toggle\('hidden',!error\)/);
 assert.match(app,/disabled=!error\|\|!STATE.failedEnvelope/);
 assert.match(app,/Descarga el intento cifrado si está disponible antes de recargar/);
});


test('la interfaz científica no ofrece creación de bonificación clásica ni selectores normativos de Clásicas',()=>{
 const app=fs.readFileSync(new URL('../dist-fq/app.js',import.meta.url),'utf8');
 assert.ok(!app.includes('activity-greek-etymology'));
 assert.ok(!app.includes('comp-curr-version'));
 assert.ok(!app.includes('data-curr-version='));
 assert.ok(app.includes('data-fq-pdc-component'));
 assert.ok(app.includes('fq-curr-version'));
 assert.match(app,/addAssessment\(d,\{name:actionName[^\n]*greekEtymologyBonusEnabled:false/);
 // Historical evaluation remains supported, including the original display.
 assert.ok(app.includes('greekEtymologyBonusApplied(STATE.doc,assessment,candidate)'));
 assert.ok(app.includes('assessment.greekEtymologyBonusEnabled'));
});


test('Dropbox no presenta controles en el origen offline, tampoco en Ajustes',()=>{
 const app=fs.readFileSync(new URL('../dist-fq/app.js',import.meta.url),'utf8');
 assert.match(app,/function renderDropboxSettings\(\)\{\s*if\(!dropboxConfigured\(location.origin\)\)return '';/);
 assert.match(app,/function openDropboxSettings\(\)\{if\(!dropboxConfigured\(location.origin\)\)return;/);
 assert.match(app,/const lockedDropbox=dropboxConfigured\(location.origin\)\?/);
 const config=fs.readFileSync(new URL('../dist-fq/src/dropbox-config.js',import.meta.url),'utf8');
 assert.match(config,/DROPBOX_PRODUCTION_ENABLED=false/);
 assert.match(config,/dropboxConfigured=\(\)=>false/);
});
