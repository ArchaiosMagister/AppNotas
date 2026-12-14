import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyNotebook,addGroup,addStudent,addAssessment,createRubric,setRubricGrade,planRubricUpdate,updateRubric,setPendingJustified,setNotSubmitted,assertModel,recordedScore,setItacaAttitudeCondition} from '../src/model.js';
import {assertClosedEvaluationChanges,evaluationSignature} from '../src/evaluation-closure.js';
const fx=()=>{
 const d=emptyNotebook(),g=addGroup(d,'Grupo ficticio','Latín 4.º','2026-2027','4eso'),p=d.periods[0],s=addStudent(d,g.id,'Alumno A'),t=addStudent(d,g.id,'Alumno B'),u=addStudent(d,g.id,'Alumno C'),v=addStudent(d,g.id,'Alumno D');
 const r=createRubric(d,'Original',[{name:'A',maxScore:4,weight:1},{name:'B',maxScore:4,weight:1,levels:[{score:0,label:'No',description:'Inicial'},{score:2,label:'Medio',description:'Intermedio'},{score:4,label:'Sí',description:'Completo'}]}]);
 const a=addAssessment(d,{name:'Trabajo',groupId:g.id,periodId:p.id,categoryId:d.categories[1].id,rubricId:r.id});
 const [x,y]=r.criteria;
 setRubricGrade(d,s.id,a.id,{[x.id]:4,[y.id]:2});
 setRubricGrade(d,t.id,a.id,{[x.id]:2,[y.id]:2});
 setNotSubmitted(d,u.id,a.id,true);setPendingJustified(d,v.id,a.id,true);
 return {d,g,p,s,t,u,v,r,a,x,y};
};
const grade=(d,s,a)=>d.grades.find(g=>g.studentId===s.id&&g.assessmentId===a.id);
const draft=r=>structuredClone(r.criteria);
const save=(f,c,options={})=>{const p=planRubricUpdate(f.d,f.r.id,'Nueva',c);return updateRubric(f.d,f.r.id,'Nueva',p.candidate.criteria,{expected:p.signature,mode:'keep',...options});};
test('renombrar una rúbrica utilizada conserva IDs, niveles y todas las notas byte a byte',()=>{
 const f=fx(),before=structuredClone(f.d.grades);const c=draft(f.r);
 updateRubric(f.d,f.r.id,'Renombrada',c);
 assert.equal(f.r.name,'Renombrada');assert.deepEqual(f.r.criteria,c);assert.deepEqual(f.d.grades,before);assertModel(f.d);
});
test('descriptores y nombres de criterios nuevos se muestran conservando notas compatibles',()=>{
 const f=fx(),before=structuredClone(f.d.grades),c=draft(f.r);c[0].name='Ítem nuevo';c[1].levels[1].description='Descriptor nuevo';
 const p=planRubricUpdate(f.d,f.r.id,'Nueva',c);assert.equal(p.rows.length,2);assert(p.rows.every(r=>!r.required));
 save(f,c);assert.deepEqual(f.d.grades,before);assert.equal(f.r.criteria[0].name,'Ítem nuevo');assertModel(f.d);
});
test('cambio de peso obliga a revisar solo la nota que cambia, con comparación sin redondeo',()=>{
 const f=fx(),c=draft(f.r);c[0].weight=2;const p=planRubricUpdate(f.d,f.r.id,'Nueva',c);
 const first=grade(f.d,f.s,f.a),second=grade(f.d,f.t,f.a),before=structuredClone(f.d);
 assert(p.rows.find(r=>r.id===first.id).required);assert(!p.rows.find(r=>r.id===second.id).required);
 assert.throws(()=>save(f,c),/reevaluación/);assert.deepEqual(f.d,before);
 save(f,c,{reviews:{[first.id]:{[f.x.id]:3,[f.y.id]:2}}});
 assert.equal(grade(f.d,f.s,f.a).id,first.id);assert.equal(grade(f.d,f.t,f.a).score,5);assert.equal(grade(f.d,f.s,f.a).score,20/3);assertModel(f.d);
});
test('ítems nuevos sin nota y niveles eliminados nunca reciben una nota inventada',()=>{
 const f=fx(),c=draft(f.r);c.push({id:'new-criterion',name:'Nuevo',maxScore:2,weight:1});c[1].levels=c[1].levels.filter(l=>l.score!==2);
 const p=planRubricUpdate(f.d,f.r.id,'Nueva',c);assert(p.rows.every(r=>r.required&&r.after===null&&r.retained.length===1));
 const before=structuredClone(f.d);assert.throws(()=>save(f,c),/reevaluación/);assert.deepEqual(f.d,before);
});
test('eliminar un criterio es compatible solo si el resultado sigue siendo idéntico',()=>{
 const f=fx(),c=[draft(f.r)[0]],p=planRubricUpdate(f.d,f.r.id,'Nueva',c);
 assert(p.rows.find(r=>r.studentId===f.s.id).required);assert(!p.rows.find(r=>r.studentId===f.t.id).required);
 save(f,c,{reviews:{[grade(f.d,f.s,f.a).id]:{[f.x.id]:3}}});
 assert.equal(grade(f.d,f.t,f.a).rubricRatings.length,1);assert.equal(grade(f.d,f.t,f.a).score,5);assertModel(f.d);
});
test('reevaluar todas exige confirmación individual y preserva NP y AJ',()=>{
 const f=fx();setPendingJustified(f.d,f.s.id,f.a.id,true);const c=draft(f.r);c[0].name='Revisado';
 const a=grade(f.d,f.s,f.a),b=grade(f.d,f.t,f.a),np=structuredClone(grade(f.d,f.u,f.a)),aj=structuredClone(grade(f.d,f.v,f.a)),before=structuredClone(f.d);
 assert.throws(()=>save(f,c,{mode:'review',reviews:{[a.id]:{[f.x.id]:3,[f.y.id]:2}}}),/reevaluación/);assert.deepEqual(f.d,before);
 save(f,c,{mode:'review',reviews:{[a.id]:{[f.x.id]:3,[f.y.id]:2},[b.id]:{[f.x.id]:4,[f.y.id]:4}}});
 assert(grade(f.d,f.s,f.a).pendingJustified);assert.equal(recordedScore(f.d,f.a,grade(f.d,f.s,f.a)),null);
 assert.deepEqual(grade(f.d,f.u,f.a),np);assert.deepEqual(grade(f.d,f.v,f.a),aj);assertModel(f.d);
});
test('la versión cerrada permanece intacta y las actividades abiertas usan la nueva',()=>{
 const f=fx(),p2=f.d.periods[1],a2=addAssessment(f.d,{name:'Abierta',groupId:f.g.id,periodId:p2.id,categoryId:f.d.categories[1].id,rubricId:f.r.id});
 setRubricGrade(f.d,f.s.id,a2.id,{[f.x.id]:4,[f.y.id]:2});
 f.d.evaluationClosures=[{groupId:f.g.id,periodId:f.p.id,closedAt:new Date().toISOString()}];
 const before=structuredClone(f.d),sig=evaluationSignature(f.d,f.g.id,f.p.id),c=draft(f.r);c[0].name='Nuevo';
 const updated=save(f,c);assert.notEqual(updated.id,f.r.id);assert.equal(f.a.rubricId,f.r.id);assert.equal(a2.rubricId,updated.id);
 assert.equal(evaluationSignature(f.d,f.g.id,f.p.id),sig);assertClosedEvaluationChanges(before,f.d);assertModel(f.d);
});
test('vista previa caducada y umbral Ítaca no se sobrescriben',()=>{
 const f=fx(),c=draft(f.r);c[0].name='Nuevo';const p=planRubricUpdate(f.d,f.r.id,'Nueva',c);
 setRubricGrade(f.d,f.s.id,f.a.id,{[f.x.id]:1,[f.y.id]:2});const before=structuredClone(f.d);
 assert.throws(()=>updateRubric(f.d,f.r.id,'Nueva',c,{expected:p.signature,mode:'keep'}),/han cambiado/);assert.deepEqual(f.d,before);
 const a=addAssessment(f.d,{name:'Actitud',groupId:f.g.id,periodId:f.p.id,categoryId:f.d.categories[2].id,rubricId:f.r.id});
 setItacaAttitudeCondition(f.d,f.g.id,f.p.id,{mode:'criterion',categoryId:a.categoryId,assessmentId:a.id,criterionId:f.x.id,minScore:3});
 assert.throws(()=>planRubricUpdate(f.d,f.r.id,'Nueva',[{...f.x,maxScore:2},f.y]),/Ítaca/);
 assert.doesNotThrow(()=>planRubricUpdate(f.d,f.r.id,'Nueva',c));
});
