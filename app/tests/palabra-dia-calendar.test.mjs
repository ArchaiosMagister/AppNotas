import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlanner,activeYear,palabraDiaCalendar} from '../src/planner.js';
test('exporta solo fechas, deduplica, omite festivos y cancelaciones',()=>{
 const doc={planner:createPlanner('2026-2027'),groups:[{id:'a',course:'2026-2027',subject:'Latín I',name:'Privado'},{id:'b',course:'2026-2027',subject:'Latín 4.º'}],students:[{name:'Secreto'}]};
 const y=activeYear(doc);y.start='2026-11-23';y.end='2026-11-30';
 y.slots=[{id:'1',day:0,type:'class',groupId:'a',start:'08:00',end:'08:55'},{id:'2',day:0,type:'class',groupId:'a',start:'09:00',end:'09:55'},{id:'3',day:1,type:'class',groupId:'b',start:'08:00',end:'08:55'}];
 y.holidays=[{start:'2026-11-30',end:'2026-11-30'}];
 y.exceptions=[{date:'2026-11-23',slotId:'1',type:'cancel'}];
 const c=palabraDiaCalendar(doc,new Date('2026-11-23T12:00:00Z'));
 assert.deepEqual(c.dates,{lat1:['2026-11-23'],lat4:['2026-11-24']});
 assert.doesNotMatch(JSON.stringify(c),/Privado|Secreto|groupId/);
 y.exceptions.push({date:'2026-11-23',slotId:'2',type:'replace'});
 assert.deepEqual(palabraDiaCalendar(doc).dates.lat1,[]);
});

test('exportación respeta inicio y último día de cada grupo, sin revelar configuración privada',()=>{
 const doc={planner:createPlanner('2026-2027'),groups:[
 {id:'a',course:'2026-2027',subject:'Latín I',sessionCalendar:{end:'2026-11-23'}},
 {id:'b',course:'2026-2027',subject:'Latín I',sessionCalendar:{start:'2026-11-30'}}]};
 const y=activeYear(doc);y.start='2026-11-23';y.end='2026-12-04';
 y.slots=[{id:'1',day:0,type:'class',groupId:'a',start:'08:00',end:'08:55'},
 {id:'2',day:1,type:'class',groupId:'b',start:'08:00',end:'08:55'}];
 const c=palabraDiaCalendar(doc);
 assert.deepEqual(c.dates.lat1,['2026-11-23','2026-12-01']);
 assert.doesNotMatch(JSON.stringify(c),/sessionCalendar|groupId/);
});

test('las semanas de exámenes no ofrecen días para explicar palabras, ni siquiera el examen propio',()=>{
 const doc={planner:createPlanner('2026-2027'),groups:[{id:'a',course:'2026-2027',subject:'Latín I',examWeeks:[{periodId:'p',start:'2026-11-23',end:'2026-11-24',examDate:'2026-11-23',examStart:'08:00',examEnd:'09:00'}]}]};
 const y=activeYear(doc);y.start='2026-11-23';y.end='2026-12-04';
 y.slots=[{id:'1',day:0,type:'class',groupId:'a',start:'08:00',end:'08:55'}];
 assert.deepEqual(palabraDiaCalendar(doc).dates.lat1,['2026-11-30']);
});
