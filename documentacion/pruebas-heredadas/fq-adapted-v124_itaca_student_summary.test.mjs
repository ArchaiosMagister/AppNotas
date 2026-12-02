import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {emptyNotebook,addGroup,addStudent,addAssessment,setGrade,setItacaGroupRule,setItacaStudentRule,assertModel} from '../src/model.js';
import {overallGrade,itacaGrade} from '../src/calculations.js';

function fixture(){
  const doc=emptyNotebook();
  const group=addGroup(doc,'Optativa Física y Química 3.º','Física y Química 3.º','2026-2027','3eso');
  const student=addStudent(doc,group.id,{firstName:'Ana',lastName:'Pérez',originGroup:'1.º A'});
  const another=addStudent(doc,group.id,{firstName:'Luis',lastName:'López',originGroup:'1.º B'});
  const period=doc.periods[0];
  const assessment=addAssessment(doc,{name:'Prueba',groupId:group.id,periodId:period.id,categoryId:doc.categories[0].id,maxScore:10});
  setGrade(doc,student.id,assessment.id,6.65);
  return {doc,group,student,another,period};
}

test('la nota Ítaca se obtiene del cálculo central y respeta umbrales, excepciones y sin redondeo',()=>{
  const {doc,group,student,another,period}=fixture();
  const before=structuredClone(doc);
  assert.equal(overallGrade(doc,student.id,group.id,period.id),6.65);
  assert.equal(itacaGrade(doc,student.id,group.id,period.id),7);
  assert.equal(itacaGrade(doc,another.id,group.id,period.id),null);
  assert.equal(itacaGrade(doc,student.id,group.id,doc.periods[1].id),null);
  assert.deepEqual(doc,before,'La consulta de notas es de solo lectura');
  setItacaGroupRule(doc,group.id,'seven');
  assert.equal(itacaGrade(doc,student.id,group.id,period.id),6);
  setItacaStudentRule(doc,student.id,period.id,'half');
  assert.equal(itacaGrade(doc,student.id,group.id,period.id),7);
  setItacaStudentRule(doc,student.id,period.id,'general');
  assert.equal(itacaGrade(doc,student.id,group.id,period.id),6);
  setItacaGroupRule(doc,group.id,'none');
  assert.equal(itacaGrade(doc,student.id,group.id,period.id),6);
  assertModel(doc);
});

test('visor muestra media e Ítaca de la evaluación elegida, sin edición de reglas',async()=>{
  const [js,css,sw]=await Promise.all(['app.js','styles.css','sw.js']
    .map(path=>readFile(new URL('../'+path,import.meta.url),'utf8')));
  const start=js.indexOf('function renderStudentView(){');
  const end=js.indexOf('function bindStudentView(){',start);
  assert(start>=0&&end>start);
  const view=js.slice(start,end);
  assert(view.includes('id="student-period-select"'));
  assert(view.includes('data-student-explanation="academic"'));
  assert(view.includes('data-student-explanation="itaca"'));
  assert(view.includes('gradeChip(overallGrade(doc,student.id,groupId,p.id))'));
  assert(view.includes('itacaChip(doc,student.id,groupId,p.id)'));
  assert(css.includes('.student-evaluation-summary{display:grid'));
  assert(view.includes('categoryGrade(doc,student.id,c.id,groupId,p.id)'));
  assert(js.includes('itacaChip('),'La nota Ítaca sigue disponible en el cuaderno');
  assert(!view.includes('setItacaStudentRule('));
  assert(!view.includes('setItacaGroupRule('));
  assert(!view.includes('commit('));
  assert(css.includes('.student-period-grades{display:flex'));
  assert(css.includes('.student-period-summary>.student-period-name'));
  assert(css.includes('.student-period-itaca'));
  const activeCache=sw.match(/const CACHE='(appnotas-fq-static-v(\d+))'/)?.[1];
  assert(activeCache,'El SW debe declarar una caché versionada');
  assert(Number(activeCache.match(/v(\d+)/)[1])>=6);
  assert(js.includes("caches.open('"+activeCache+"')"),'El visor y la comprobación offline deben usar la versión del SW');
});
