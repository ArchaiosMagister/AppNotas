import test from 'node:test';
import assert from 'node:assert/strict';
import {initialNotebook,emptyNotebook,addStudent,addAssessment,addCompetency,setCompetencyLink,setGrade,addGroup,addCategory} from '../src/model.js';
import {keyCompetencyDefinitions,keyCompetencyResults,officialCompetenciesForGroup} from '../src/official-competencies.js';
import {competencyGrade,overallGrade} from '../src/calculations.js';

test('matrices oficiales, descriptores sin duplicados y normativa aplicable',()=>{
 const bach={CCL:[1,3,4,5],CP:[1,2,4],STEM:[1,2],CD:[4,5],CPSAA:[2,4],CC:[4,5],CE:[5],CCEC:[3,5]};
 const eso={CCL:[1,2,3,4],CP:[2,3,4],STEM:[2],CD:[1,2,3,4,5],CPSAA:[1,2,3,4,5],CC:[1,2,5],CE:[5],CCEC:[1,5]};
 for(const [subject,course,expected] of [['Latín 4.º','2026-2027',eso],['Latín I','2026-2027',bach],['Griego I','2026-2027',bach],['Latín II','2026-2027',bach],['Griego II','2026-2027',bach],['Latín II','2027-2028',bach],['Griego II','2027-2028',bach]]){
  const defs=keyCompetencyDefinitions({subject,course});
  assert.deepEqual(Object.fromEntries(defs.map(x=>[x.code,x.linked.map(c=>Number(c.code.slice(2)))])),expected);
 }
 assert.equal(officialCompetenciesForGroup({subject:'Griego II',course:'2026-2027'}).data.id,'gr2-2022');
 assert.equal(officialCompetenciesForGroup({subject:'Griego II',course:'2027-2028'}).data.id,'gr2');
 assert.deepEqual(keyCompetencyDefinitions({subject:'Otra',course:'2026-2027'}),[]);
 assert.deepEqual(keyCompetencyDefinitions({subject:'Latín I',course:'2025-2026'}),[]);
});
test('nota derivada, sin evidencias, pertenencia y no mutación',()=>{
 const d=initialNotebook(),g=d.groups[0],s=d.students[0],p=d.periods[0];
 g.subject='Latín I';g.course='2026-2027';
 const a=d.assessments.find(a=>a.groupId===g.id&&a.periodId===p.id);
 const ce=addCompetency(d,'CE1',g.id,'lat1:CE1');
 setCompetencyLink(d,ce.id,a.categoryId,1);
 const score=competencyGrade(d,s.id,ce.id,g.id,p.id);
 const before=JSON.stringify(d),academic=overallGrade(d,s.id,g.id,p.id);
 const rs=keyCompetencyResults(d,s.id,g.id,p.id);
 assert.equal(rs.find(x=>x.code==='CCL').grade,score);
 assert.equal(rs.find(x=>x.code==='CE').grade,null);
 assert.equal(rs.find(x=>x.code==='CE').level,null);
 assert.equal(rs.find(x=>x.code==='CCL').total,4);
 assert.equal(JSON.stringify(d),before);
 assert.equal(overallGrade(d,s.id,g.id,p.id),academic);
 assert.deepEqual(keyCompetencyResults(d,'otro',g.id,p.id),[]);
 assert.deepEqual(keyCompetencyResults(d,s.id,g.id,'otro'),[]);
});

test('un cero es evidencia, se excluyen CE personalizadas y de otra versión, y no se redondea antes de clasificar',()=>{
 const d=emptyNotebook(),g=addGroup(d,'Latín II','Latín II','2026-2027','2bach'),s=addStudent(d,g.id,'Alumno ficticio'),p=d.periods[0];
 const a=d.categories[0],b=addCategory(d,'Segunda categoría',0,'mean',g.id);
 const x=addAssessment(d,{name:'Prueba A',groupId:g.id,periodId:p.id,categoryId:a.id,maxScore:10,orthography:null});
 const y=addAssessment(d,{name:'Prueba B',groupId:g.id,periodId:p.id,categoryId:b.id,maxScore:10,orthography:null});
 setGrade(d,s.id,x.id,7.99);setGrade(d,s.id,y.id,0);
 for(const [key,category] of [['lat2-2022:CE1',a],['lat2-2022:CE3',b],['lat2:CE5',a],[null,a]]){
   const ce=addCompetency(d,key||'Personalizada',g.id,key);setCompetencyLink(d,ce.id,category.id,1);
 }
 const result=code=>keyCompetencyResults(d,s.id,g.id,p.id).find(x=>x.code===code);
 assert.equal(result('CCL').grade,7.99/2);
 assert.equal(result('CCL').evaluated,2);
 assert.equal(result('CCL').level,4);
 assert.equal(result('STEM').grade,7.99);
 assert.equal(result('STEM').level,2);
 assert.equal(result('CE').grade,null);
 setGrade(d,s.id,y.id,8.01);
 assert.equal(result('CCL').grade,8);
 assert.equal(result('CCL').level,1);
});
