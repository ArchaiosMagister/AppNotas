import test from 'node:test';
import assert from 'node:assert/strict';
import {initialNotebook,assertModel,removeStudent} from '../src/model.js';
import {createClassroomLayout,addFurniture,assignSeat,toggleSeatLock,randomizeSeats,setClassroomAvatar,defaultAvatar,assertClassrooms,copyClassroomTemplate,resizeClassroom,duplicateFurniture,deleteClassroomLayout,setAvatarLock,setGroupAvatarSkin,avatarSvg,SKINS,renderClassroom,isClassroomProjection,classroomSeatGesture} from '../src/classroom.js';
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
 for(let j=0;j<3;j++)addFurniture(doc,g.id,'pareja');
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
 assert.doesNotMatch(studentRubricDisclosure(doc,'s',assessment),/3 \/ 4|Seleccionado/);
 assert.match(studentRubricDisclosure(doc,'s',assessment),/Todos los niveles/);
 assert.equal(studentRubricDisclosure(doc,'s',{id:'plain'}),'');
});

test('Plantilla de otro grupo: geometría sin identificadores de alumnos ni bloqueos',()=>{
 const doc=initialNotebook(),g=doc.groups[0],student=doc.students[0],before=JSON.stringify(doc.grades);
 const l=createClassroomLayout(doc,g.id),desk=addFurniture(doc,g.id,'pareja');
 assignSeat(doc,g.id,desk.id,0,student.id);toggleSeatLock(doc,g.id,desk.id,0);
 resizeClassroom(doc,g.id,1120,800);
 const copy=duplicateFurniture(doc,g.id,desk.id);
 assert.notEqual(copy.id,desk.id);assert.deepEqual(copy.occupants,[null,null]);
 // Copy even within the same group without leaking assignments.
 const template=copyClassroomTemplate(doc,g.id,g.id,l.id,'Otro plano');
 assert.equal(template.width,1120);assert.equal(template.height,800);
 assert(template.items.every(i=>i.occupants.every(s=>s===null)&&i.locks.every(b=>!b)));
 assert(!JSON.stringify(template).includes(student.id));
 assertModel(doc);assert.equal(JSON.stringify(doc.grades),before);
 deleteClassroomLayout(doc,g.id);assert.equal(g.classroom.activeId,l.id);
 assert.throws(()=>deleteClassroomLayout(doc,g.id),/Desbloquea/);
});
test('Todos los estilos SVG y protección ante cambios masivos',()=>{
 const doc=initialNotebook(),g=doc.groups[0],s=doc.students[0];
 for(const skin of Object.keys(SKINS)){const svg=avatarSvg({...defaultAvatar(''),skin});assert.match(svg,/<svg/);assert.doesNotMatch(svg,/<script|https?:|undefined/);}
 setClassroomAvatar(doc,g.id,s.id,{...defaultAvatar(''),skin:'romano'});
 setAvatarLock(doc,g.id,s.id,true);setGroupAvatarSkin(doc,g.id,'robot');
 assert.equal(s.classroomAvatar.skin,'romano');
 assert.equal(doc.students[1].classroomAvatar.skin,'robot');assertModel(doc);
});
test('Proyección aislada: nombres y plano, nunca controles de notas ni listado lateral',()=>{
 const doc=initialNotebook(),g=doc.groups[0],s=doc.students[0],l=createClassroomLayout(doc,g.id);
 const desk=addFurniture(doc,g.id,'individual');assignSeat(doc,g.id,desk.id,0,s.id);
 const state={doc,groupId:g.id,tab:'aula'};
 assert.match(renderClassroom(doc,state),/Editar aula/);
 state.classroomUI.projecting=true;assert(isClassroomProjection(state));
 const html=renderClassroom(doc,state);
 assert.match(html,/room-projection/);assert.match(html,/Alumno 01/);assert.doesNotMatch(html,/room-roster|Abrir ficha|Editar asientos|grade-chip|Examen UD1|Alumno 02/);
 state.groupId='removed';assert.match(renderClassroom(doc,state),/Plano no disponible/);assert.doesNotMatch(renderClassroom(doc,state),/Alumno 01|Editar aula/);
 state.tab='cuaderno';assert(!isClassroomProjection(state));
});

test('Gestos de aula: asiento primero y alumno primero, desde los tres modos',()=>{
 const doc=initialNotebook(),g=doc.groups[0],s=doc.students,l=createClassroomLayout(doc,g.id),desk=addFurniture(doc,g.id,'pareja');
 for(const mode of ['view','seats','edit']){
  const u={mode,student:null,item:null,seat:null,intent:null};
  assert.equal(classroomSeatGesture(u,l,{kind:'seat',id:desk.id,k:0}),null);
  assert.deepEqual(classroomSeatGesture(u,l,{kind:'pupil',sid:s[0].id}),{student:s[0].id,id:desk.id,k:0});
  const v={mode,student:null,item:null,seat:null,intent:null};
  assert.equal(classroomSeatGesture(v,l,{kind:'pupil',sid:s[1].id}),null);assert.equal(v.mode,'seats');
  assert.deepEqual(classroomSeatGesture(v,l,{kind:'seat',id:desk.id,k:1}),{student:s[1].id,id:desk.id,k:1});
 }
 assignSeat(doc,g.id,desk.id,0,s[0].id);
 const v={mode:'seats',student:null,item:null,seat:null,intent:null};
 classroomSeatGesture(v,l,{kind:'seat',id:desk.id,k:0});
 assert.deepEqual(classroomSeatGesture(v,l,{kind:'pupil',sid:s[1].id}),{student:s[1].id,id:desk.id,k:0});
 const w={mode:'seats',student:null,item:null,seat:null,intent:null};
 classroomSeatGesture(w,l,{kind:'seat',id:desk.id,k:0});
 assert.deepEqual(classroomSeatGesture(w,l,{kind:'seat',id:desk.id,k:1}),{student:s[0].id,id:desk.id,k:1});
 const read={mode:'view',student:null,item:null,seat:null,intent:null};
 assert.deepEqual(classroomSeatGesture(read,l,{kind:'seat',id:desk.id,k:0}),{profile:s[0].id});
});
test('Una nueva distribución vacía abre el editor; el plano con alumnos sin sentar abre asignación',()=>{
 const doc=initialNotebook(),g=doc.groups[0],state={doc,groupId:g.id,tab:'aula'};
 createClassroomLayout(doc,g.id);renderClassroom(doc,state);assert.equal(state.classroomUI.mode,'edit');
 const l=createClassroomLayout(doc,g.id,'Nueva');addFurniture(doc,g.id,'pareja');
 const html=renderClassroom(doc,state);assert.equal(state.classroomUI.mode,'seats');assert.match(html,/en cualquier orden/);
 assert.equal(state.classroomUI.layoutId,l.id);assert.match(html,/room-seat-hit/);
});
