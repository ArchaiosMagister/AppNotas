import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {initialNotebook,emptyNotebook,addGroup,addStudent,addAssessment,setGrade,assertModel,updateGroupInfo} from '../dist-fq/src/model.js';
import {closeEvaluation,reopenEvaluation,evaluationEditability,assertClosedEvaluationChanges} from '../dist-fq/src/evaluation-closure.js';
import {closedTargetReason,previewClassesCsv,importClassesCsv,replicateActivity} from '../dist-fq/src/fq-parallel.js';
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
