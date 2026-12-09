import test from 'node:test';
import assert from 'node:assert/strict';
import {initialNotebook,assertModel,removeStudent,addStudent} from '../src/model.js';
import {createClassroomLayout,addFurniture,assignSeat,toggleSeatLock,saveReusableClassroom,useReusableClassroom,deleteReusableClassroom,moveFurniture,renderClassroom,resizeClassroom} from '../src/classroom.js';
import {setSeatPairRule,removeSeatPairRule,setSeatZoneRule,setAvoidRepeat,proposeSeatAllocation,applySeatAllocation} from '../src/seat-allocation.js';
function setup(){
 const doc=initialNotebook(),g=doc.groups[0],students=doc.students;
 const l=createClassroomLayout(doc,g.id),desks=Array.from({length:4},()=>addFurniture(doc,g.id,'pareja'));
 return {doc,g,students,l,desks};
}
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
test('Reparto: obliga parejas, incompatibilidades y asientos fijos; propone sin guardar',()=>{
 for(let seed=1;seed<=20;seed++){
  const {doc,g,students:s,desks}=setup();
  assignSeat(doc,g.id,desks[0].id,0,s[0].id);toggleSeatLock(doc,g.id,desks[0].id,0);
  setSeatPairRule(doc,g.id,s[0].id,s[1].id,'together');
  setSeatPairRule(doc,g.id,s[2].id,s[3].id,'apart');
  const before=JSON.stringify(doc),p=proposeSeatAllocation(doc,g.id,rng(seed));
  assert.equal(JSON.stringify(doc),before);
  applySeatAllocation(doc,g.id,p);assert.deepEqual(desks[0].occupants,[s[0].id,s[1].id]);
  assert(!desks.some(d=>d.occupants.includes(s[2].id)&&d.occupants.includes(s[3].id)));
  assert.equal(new Set(desks.flatMap(d=>d.occupants)).size,s.length);
  assertModel(doc);assert.deepEqual(doc.grades,JSON.parse(before).grades);
 }
});
test('Reglas contradictorias, capacidad insuficiente y propuesta caducada nunca alteran el plano',()=>{
 const {doc,g,students:s,desks}=setup();
 setSeatPairRule(doc,g.id,s[0].id,s[1].id,'together');
 setSeatPairRule(doc,g.id,s[1].id,s[2].id,'together');
 setSeatPairRule(doc,g.id,s[0].id,s[2].id,'apart');
 const before=JSON.stringify(doc);
 assert.throws(()=>proposeSeatAllocation(doc,g.id),/contradictorias/);assert.equal(JSON.stringify(doc),before);
 removeSeatPairRule(doc,g.id,s[0].id,s[2].id);removeSeatPairRule(doc,g.id,s[1].id,s[2].id);
 const p=proposeSeatAllocation(doc,g.id,rng(2));setSeatPairRule(doc,g.id,s[3].id,s[4].id,'apart');
 const current=JSON.stringify(doc);assert.throws(()=>applySeatAllocation(doc,g.id,p),/han cambiado/);assert.equal(JSON.stringify(doc),current);
 g.classroom.layouts[0].items=desks.slice(0,2);
 assert.throws(()=>proposeSeatAllocation(doc,g.id),/Faltan 4 asientos/);
});
test('Ubicación y compañeros nuevos: no incumple obligaciones y evita repetir cuando puede',()=>{
 const {doc,g,students:s,desks}=setup();
 moveFurniture(doc,g.id,desks[2].id,0,320);
 moveFurniture(doc,g.id,desks[3].id,240,320);
 desks.forEach((d,i)=>{assignSeat(doc,g.id,d.id,0,s[2*i].id);assignSeat(doc,g.id,d.id,1,s[2*i+1].id);});
 setSeatZoneRule(doc,g.id,s[0].id,'front');setSeatZoneRule(doc,g.id,s[1].id,'back');setAvoidRepeat(doc,g.id,true);
 const p=proposeSeatAllocation(doc,g.id,rng(17));applySeatAllocation(doc,g.id,p);
 assert(desks.slice(0,2).some(d=>d.occupants.includes(s[0].id)));
 assert(desks.slice(2).some(d=>d.occupants.includes(s[1].id)));assert.equal(p.repeatCount,0);
 assertModel(doc);
});
test('Una pareja en pupitres fijos distintos no se cambia a escondidas',()=>{
 const {doc,g,students:s,desks}=setup();
 assignSeat(doc,g.id,desks[0].id,0,s[0].id);toggleSeatLock(doc,g.id,desks[0].id,0);
 assignSeat(doc,g.id,desks[1].id,0,s[1].id);toggleSeatLock(doc,g.id,desks[1].id,0);
 setSeatPairRule(doc,g.id,s[0].id,s[1].id,'together');
 assert.throws(()=>proposeSeatAllocation(doc,g.id),/fijos en pupitres distintos/);
 const id=s[0].id;removeStudent(doc,id);assert.equal(g.classroomRules.pairs.length,0);assertModel(doc);
});
test('Biblioteca de aulas sin alumnado ni reglas, independiente de los planos de grupo',()=>{
 const {doc,g,students:s,desks}=setup();
 assignSeat(doc,g.id,desks[0].id,0,s[0].id);toggleSeatLock(doc,g.id,desks[0].id,0);
 setSeatPairRule(doc,g.id,s[0].id,s[1].id,'apart');
 const t=saveReusableClassroom(doc,g.id,'Aula 12');assert(!JSON.stringify(t).includes(s[0].id));
 assert(t.items.every(i=>!('occupants' in i)&&!('locks' in i)));
 assert.throws(()=>saveReusableClassroom(doc,g.id,'aula 12'),/Ya existe/);
 const copy=useReusableClassroom(doc,g.id,t.id,'Otra distribución');
 assert(copy.items.every(i=>i.occupants.every(s=>s===null)&&i.locks.every(b=>!b)));
 assert.equal(g.classroomRules.pairs.length,1);
 deleteReusableClassroom(doc,t.id);assert.equal(doc.classroomTemplates.length,0);assert.equal(copy.items.length,4);assertModel(doc);
});
test('Previsualización no guarda y la proyección no muestra reglas privadas',()=>{
 const {doc,g,students:s}=setup(),state={doc,groupId:g.id,tab:'aula'};
 setSeatPairRule(doc,g.id,s[0].id,s[1].id,'apart');
 renderClassroom(doc,state);state.classroomUI.mode='seats';
 assert.match(renderClassroom(doc,state),/Reglas del reparto/);
 const p=proposeSeatAllocation(doc,g.id,rng(1));state.classroomUI.seatProposal=p;
 assert.match(renderClassroom(doc,state),/Aplicar reparto/);assert.doesNotMatch(renderClassroom(doc,state),/Quitar regla/);
 state.classroomUI.seatProposal=null;state.classroomUI.projecting=true;
 assert.doesNotMatch(renderClassroom(doc,state),/Reglas del reparto|No pueden ir juntos|Quitar regla/);
});
test('Tríos, pupitres individuales y separación: encadenar parejas no pierde alumnado',()=>{
 const doc=initialNotebook(),g=doc.groups[0],s=doc.students;
 createClassroomLayout(doc,g.id);
 const trio=addFurniture(doc,g.id,'trio'),solo=addFurniture(doc,g.id,'individual');
 const group=addFurniture(doc,g.id,'grupo');
 setSeatPairRule(doc,g.id,s[0].id,s[1].id,'together');setSeatPairRule(doc,g.id,s[1].id,s[2].id,'together');
 setSeatZoneRule(doc,g.id,s[3].id,'solo');setSeatPairRule(doc,g.id,s[0].id,s[4].id,'apart');
 const p=proposeSeatAllocation(doc,g.id,rng(2));applySeatAllocation(doc,g.id,p);
 const linkedDesk=[trio,group].find(d=>d.occupants.includes(s[0].id));
 assert(linkedDesk&&linkedDesk.occupants.includes(s[1].id)&&linkedDesk.occupants.includes(s[2].id));
 assert.equal(solo.occupants[0],s[3].id);assert(!linkedDesk.occupants.includes(s[4].id));assertModel(doc);
});
test('Grupo numeroso: reparto completo, sin notas nuevas ni alumnos duplicados',()=>{
 const doc=initialNotebook(),g=doc.groups[0];
 for(let i=8;i<32;i++)addStudent(doc,g.id,'Alumno '+String(i+1).padStart(2,'0'));
 const l=createClassroomLayout(doc,g.id);resizeClassroom(doc,g.id,1280,960);
 const desks=Array.from({length:16},()=>addFurniture(doc,g.id,'pareja')),s=doc.students;
 for(let i=0;i<8;i+=2)setSeatPairRule(doc,g.id,s[i].id,s[i+1].id,'together');
 for(let i=8;i<16;i+=2)setSeatPairRule(doc,g.id,s[i].id,s[i+1].id,'apart');
 setAvoidRepeat(doc,g.id,true);
 const before=JSON.stringify(doc.grades);const p=proposeSeatAllocation(doc,g.id,rng(99));applySeatAllocation(doc,g.id,p);
 assert.equal(new Set(desks.flatMap(d=>d.occupants)).size,32);assert.equal(JSON.stringify(doc.grades),before);assertModel(doc);
});
