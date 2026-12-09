import test from 'node:test';
import assert from 'node:assert/strict';
import {initialNotebook,assertModel,removeStudent} from '../src/model.js';
import {createClassroomLayout,addFurniture,assignSeat,toggleSeatLock,randomizeSeats,setClassroomAvatar,defaultAvatar,assertClassrooms} from '../src/classroom.js';
import {studentRubricDisclosure} from '../src/student-rubrics.js';
test('Plano: distribución, intercambio, bloqueo y eliminación sin alterar notas',()=>{
 const doc=initialNotebook(),g=doc.groups[0],before=JSON.stringify(doc.grades);
 const [a,b]=doc.students;
 createClassroomLayout(doc,g.id);
 const desk=addFurniture(doc,g.id,'pareja');
 assignSeat(doc,g.id,desk.id,0,a.id);assignSeat(doc,g.id,desk.id,1,b.id);
 assignSeat(doc,g.id,desk.id,1,a.id);
 assert.deepEqual(desk.occupants,[b.id,a.id]);
 toggleSeatLock(doc,g.id,desk.id,1);
 assert.throws(()=>assignSeat(doc,g.id,desk.id,0,a.id),/bloqueado/);
 randomizeSeats(doc,g.id,()=>0);assert.equal(desk.occupants[1],a.id);
 setClassroomAvatar(doc,g.id,a.id,{...defaultAvatar('Latín I'),skin:'griego'});
 assertClassrooms(doc);assertModel(doc);assert.equal(a.classroomAvatar.skin,'griego');
 assert.equal(JSON.stringify(doc.grades),before);
 removeStudent(doc,a.id);assert.equal(desk.occupants[1],null);assert.equal(desk.locks[1],false);assertModel(doc);
});
test('Rúbrica de consulta: criterios, nivel y descripción, sólo del alumno solicitado',()=>{
 const assessment={id:'a',rubricId:'r'},doc={rubrics:[{id:'r',name:'Oral',criteria:[{id:'c',name:'Claridad',weight:2,maxScore:4,levels:[{score:3,label:'Bien',description:'Se entiende'}]}]}],grades:[{studentId:'s',assessmentId:'a',rubricRatings:[{criterionId:'c',score:3}]},{studentId:'otro',assessmentId:'a',rubricRatings:[{criterionId:'c',score:1}]}]};
 const html=studentRubricDisclosure(doc,'s',assessment);
 assert.match(html,/<details/);assert.match(html,/Claridad/);assert.match(html,/3 \/ 4/);assert.match(html,/Se entiende/);assert.doesNotMatch(html,/1 \/ 4|<input|<button/);
 doc.grades[0].pendingJustified=true;
 assert.doesNotMatch(studentRubricDisclosure(doc,'s',assessment),/3 \/ 4|Se entiende/);
 assert.equal(studentRubricDisclosure(doc,'s',{id:'plain'}),'');
});
