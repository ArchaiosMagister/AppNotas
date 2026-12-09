import test from 'node:test';
import assert from 'node:assert/strict';
import {initialNotebook,assertModel,addStudent,removeStudent} from '../src/model.js';
import {createClassroomLayout,addFurniture,assignSeat,toggleSeatLock,randomizeSeats,setClassroomAvatar,defaultAvatar,assertClassrooms} from '../src/classroom.js';
import {studentRubricDisclosure} from '../src/student-rubrics.js';
test('Plano: distribución, intercambio, bloqueo y eliminación sin alterar notas',()=>{
 const doc=initialNotebook(),g=doc.groups[0],before=JSON.stringify(doc.grades);
 // Use isolated synthetic members; never real pupil data.
 doc.students=doc.students.filter(s=>s.groupId!==g.id);
 doc.grades=[];doc.finalOverrides=[];doc.individualCategoryRules=[];
 const a={id:'a',groupId:g.id,name:'Prueba A'},b={id:'b',groupId:g.id,name:'Prueba B'};
 doc.students.push(a,b);
 createClassroomLayout(doc,g.id);
 const desk=addFurniture(doc,g.id,'pareja');
 assignSeat(doc,g.id,desk.id,0,a.id);assignSeat(doc,g.id,desk.id,1,b.id);
 assignSeat(doc,g.id,desk.id,1,a.id);
 assert.deepEqual(desk.occupants,['b','a']);
 toggleSeatLock(doc,g.id,desk.id,1);
 assert.throws(()=>assignSeat(doc,g.id,desk.id,0,a.id),/bloqueado/);
 randomizeSeats(doc,g.id,()=>0);assert.equal(desk.occupants[1],'a');
 setClassroomAvatar(doc,g.id,a.id,{...defaultAvatar('Latín I'),skin:'griego'});
 assertClassrooms(doc);assert.equal(a.classroomAvatar.skin,'griego');
 assert.deepEqual(doc.grades,[]);
});
test('Rúbrica de consulta: criterios, nivel y descripción, sólo del alumno solicitado',()=>{
 const assessment={id:'a',rubricId:'r'},doc={rubrics:[{id:'r',name:'Oral',criteria:[{id:'c',name:'Claridad',weight:2,maxScore:4,levels:[{score:3,label:'Bien',description:'Se entiende'}]}]}],grades:[{studentId:'s',assessmentId:'a',rubricRatings:[{criterionId:'c',score:3}]},{studentId:'otro',assessmentId:'a',rubricRatings:[{criterionId:'c',score:1}]}]};
 const html=studentRubricDisclosure(doc,'s',assessment);
 assert.match(html,/<details/);assert.match(html,/Claridad/);assert.match(html,/3 \/ 4/);assert.match(html,/Se entiende/);assert.doesNotMatch(html,/1 \/ 4|<input|<button/);
 doc.grades[0].pendingJustified=true;
 assert.doesNotMatch(studentRubricDisclosure(doc,'s',assessment),/3 \/ 4|Se entiende/);
 assert.equal(studentRubricDisclosure(doc,'s',{id:'plain'}),'');
});
