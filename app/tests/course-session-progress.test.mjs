import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlanner,activeYear,groupSessionProgress,saveGroupSessionCalendar,setGroupLastClassDay,toggleGroupSessionCancellation,saveException,saveGroupExamWeek,removeGroupExamWeek} from '../src/planner.js';
const fixture=()=>{
 const doc={planner:createPlanner('2026-2027'),groups:[{id:'a',course:'2026-2027',subject:'Latín I',weeklyHours:3},{id:'b',course:'2026-2027',subject:'Griego II'}],updatedAt:''};
 const y=activeYear(doc);y.start='2026-11-23';y.end='2026-12-04';
 y.slots=[{id:'1',day:0,type:'class',groupId:'a',start:'08:00',end:'08:55'},{id:'2',day:0,type:'class',groupId:'a',start:'09:00',end:'09:55'},{id:'3',day:1,type:'class',groupId:'a',start:'08:00',end:'08:55'},{id:'4',day:0,type:'class',groupId:'b',start:'10:00',end:'10:55'}];
 y.holidays=[{id:'h',name:'Festivo',start:'2026-11-30',end:'2026-11-30'}];
 return doc;
};
test('horario, festivo, sesiones dobles y fin de hora local',()=>{
 const d=fixture(),p=groupSessionProgress(d,'a',new Date(2026,10,23,8,55));
 assert.deepEqual([p.planned,p.done,p.total,p.remaining],[4,1,4,3]);
 assert.equal(groupSessionProgress(d,'a',new Date(2026,10,23,8,54)).done,0);
 assert.equal(groupSessionProgress(d,'b',new Date(2026,10,23,12)).total,1);
 assert.equal(groupSessionProgress(d,'a',new Date(2026,10,22)).done,0);
 assert.equal(groupSessionProgress(d,'a',new Date(2026,11,5)).done,4);
});
test('cancelar, restaurar, sustitución y cambio de hora sin duplicar excepciones',()=>{
 const d=fixture(),now=new Date(2026,10,23,9,0);
 toggleGroupSessionCancellation(d,'a','2026-11-23','1');
 let p=groupSessionProgress(d,'a',now);
 assert.deepEqual([p.done,p.total,p.cancelled,p.remaining],[0,3,1,3]);
 toggleGroupSessionCancellation(d,'a','2026-11-23','1');
 saveException(d,{date:'2026-11-23',slotId:'1',type:'move',start:'11:00',end:'11:55'});
 saveException(d,{date:'2026-11-23',slotId:'2',type:'replace',label:'Excursión'});
 p=groupSessionProgress(d,'a',now);
 assert.deepEqual([p.done,p.total,p.cancelled],[0,3,1]);
 assert.equal(groupSessionProgress(d,'a',new Date(2026,10,23,11,55)).done,1);
 assert.throws(()=>toggleGroupSessionCancellation(d,'a','2026-11-23','1'));
});
test('intervalo por grupo, trimestres y ausencia de horario o calendario',()=>{
 const d=fixture();
 saveGroupSessionCalendar(d,'a',{start:'2026-11-24',end:'2026-12-03',cut1:'2026-11-24',cut2:'2026-12-01'});
 const p=groupSessionProgress(d,'a',new Date(2026,11,4));
 assert.equal(p.total,2);assert.deepEqual(p.periods.map(t=>t.total),[1,1,0]);
 assert.throws(()=>saveGroupSessionCalendar(d,'a',{cut1:'2026-11-24'}));
 d.groups.push({id:'c',course:'2026-2027'},{id:'d',course:'2025-2026'});
 assert.equal(groupSessionProgress(d,'c').reason,'Sin horario');
 assert.equal(groupSessionProgress(d,'d').reason,'Sin calendario');
});
test('el año del grupo no depende de la agenda activa y no se cambia al cancelar',()=>{
 const d=fixture(),original=activeYear(d);
 const other=createPlanner('2027-2028').years[0];
 d.planner.years.push(other);d.planner.activeYearId=other.id;
 toggleGroupSessionCancellation(d,'a','2026-11-23','1');
 assert.equal(d.planner.activeYearId,other.id);
 assert.equal(original.exceptions.length,1);
});

test('último día inclusivo e independiente por grupo, reinicio y conservación de las demás fechas',()=>{
 const d=fixture(),now=new Date(2026,11,5);
 saveGroupSessionCalendar(d,'a',{start:'2026-11-23'});
 setGroupLastClassDay(d,'a','2026-11-23');
 assert.equal(groupSessionProgress(d,'a',now).total,2);
 assert.equal(groupSessionProgress(d,'b',now).total,1);
 assert.equal(d.groups[0].sessionCalendar.start,'2026-11-23');
 assert.throws(()=>setGroupLastClassDay(d,'a','2026-12-05'));
 assert.equal(d.groups[0].sessionCalendar.end,'2026-11-23');
 setGroupLastClassDay(d,'a','');
 assert.equal(groupSessionProgress(d,'a',now).total,4);
 assert.equal(d.groups[0].sessionCalendar.start,'2026-11-23');
});

test('intervalo de exámenes inclusivo sin examen, con examen manual fuera de horario y aislamiento por grupo',()=>{
 const d=fixture();d.periods=[{id:'p1'},{id:'p2'}];
 saveGroupExamWeek(d,'a','p1',{start:'2026-11-23',end:'2026-11-24'});
 let p=groupSessionProgress(d,'a',new Date(2026,10,24,12));
 assert.deepEqual([p.total,p.done,p.excludedForExams,p.examCount],[1,0,3,0]);
 saveGroupExamWeek(d,'a','p1',{start:'2026-11-23',end:'2026-11-24',examDate:'2026-11-24',examStart:'17:00',examEnd:'18:30'});
 p=groupSessionProgress(d,'a',new Date(2026,10,24,18,29));
 assert.deepEqual([p.total,p.done,p.examCount],[2,0,1]);
 assert.equal(groupSessionProgress(d,'a',new Date(2026,10,24,18,30)).done,1);
 assert.equal(groupSessionProgress(d,'b',new Date(2026,10,24,18,30)).total,1);
 assert.throws(()=>toggleGroupSessionCancellation(d,'a','2026-11-24',null));
 removeGroupExamWeek(d,'a','p1');
 assert.equal(groupSessionProgress(d,'a').total,4);
});
test('examen coincidente con clase doble cuenta una sola vez; no se solapan intervalos',()=>{
 const d=fixture();d.periods=[{id:'p1'},{id:'p2'}];
 saveGroupExamWeek(d,'a','p1',{start:'2026-11-23',end:'2026-11-23',examDate:'2026-11-23',examStart:'08:00',examEnd:'09:55'});
 assert.equal(groupSessionProgress(d,'a',new Date(2026,10,23,10)).done,1);
 assert.equal(groupSessionProgress(d,'a').total,3);
 assert.throws(()=>saveGroupExamWeek(d,'a','p2',{start:'2026-11-23',end:'2026-11-24'}),/solaparse/);
 assert.throws(()=>saveGroupExamWeek(d,'a','p2',{start:'2026-11-24',end:'2026-11-24',examDate:'2026-11-25',examStart:'08:00',examEnd:'09:00'}));
 assert.throws(()=>saveGroupExamWeek(d,'a','p2',{start:'2026-11-24',end:'2026-11-24',examStart:'08:00'}));
 assert.throws(()=>saveGroupExamWeek(d,'a','p2',{start:'2026-11-24',end:'2026-12-05'}));
 assert.equal(d.groups[0].examWeeks.length,1);
});
