import test from 'node:test';
import assert from 'node:assert/strict';
import {initialNotebook,assertModel,setGrade,setNotSubmitted,setPendingJustified} from '../src/model.js';
import {reviewEvaluation,closeEvaluation,reopenEvaluation,assertClosedEvaluationChanges,evaluationClosure} from '../src/evaluation-closure.js';

test('review does not mutate notes and distinguishes NP, AJ and blank',()=>{
 const d=initialNotebook(),g=d.groups[0].id,p=d.periods[0].id,a=d.assessments[0].id;
 setNotSubmitted(d,d.students[0].id,a,true);
 setPendingJustified(d,d.students[1].id,a,true);
 d.grades=d.grades.filter(x=>x.studentId!==d.students[2].id||x.assessmentId!==a);
 const before=JSON.stringify(d),r=reviewEvaluation(d,g,p);
 assert.equal(JSON.stringify(d),before);
 assert.equal(r.counts.np,1);assert.equal(r.counts.aj,1);assert.equal(r.counts.missing,1);
});
test('closed evaluation blocks grade and weight edits but not display or agenda changes',()=>{
 const d=initialNotebook(),g=d.groups[0].id,p=d.periods[0].id;
 closeEvaluation(d,g,p);assertModel(d);
 assert.ok(evaluationClosure(d,g,p));
 const n=structuredClone(d);
 setGrade(n,n.students[0].id,n.assessments[0].id,2);
 assert.throws(()=>assertClosedEvaluationChanges(d,n),/cerrada/);
 const w=structuredClone(d);w.categories[0].weight=50;
 assert.throws(()=>assertClosedEvaluationChanges(d,w),/cerrada/);
 const ui=structuredClone(d);ui.settings.decimals=0;
 assert.doesNotThrow(()=>assertClosedEvaluationChanges(d,ui));
 const reopened=structuredClone(d);reopenEvaluation(reopened,g,p);
 assert.throws(()=>assertClosedEvaluationChanges(d,reopened),/cerrada/);
 assert.doesNotThrow(()=>assertClosedEvaluationChanges(d,reopened,{groupId:g,periodId:p}));
 assertModel(reopened);
});
test('cannot close a period without calculable notes or invalid percentages',()=>{
 const d=initialNotebook(),g=d.groups[0].id,p=d.periods[0].id;
 d.categories[0].weight=55;
 assert.throws(()=>closeEvaluation(d,g,p),/100/);
 assert.equal(evaluationClosure(d,g,p),null);
});

test('reopening cannot silently change grades and closure protects rounding and membership',()=>{
 const d=initialNotebook(),g=d.groups[0].id,p=d.periods[0].id;
 closeEvaluation(d,g,p);
 for(const edit of [
  n=>{n.groups[0].itacaRounding='none';},
  n=>{n.students[0].itacaRoundingOverrides={[p]:'none'};},
  n=>{n.students.pop();},
  n=>{n.assessments[0].weight=2;},
  n=>{n.competencies[0].links[0].weight=12;}
 ]){
  const n=structuredClone(d);edit(n);
  assert.throws(()=>assertClosedEvaluationChanges(d,n),/cerrada/);
 }
 const n=structuredClone(d);reopenEvaluation(n,g,p);
 setGrade(n,n.students[0].id,n.assessments[0].id,2);
 assert.throws(()=>assertClosedEvaluationChanges(d,n,{groupId:g,periodId:p}),/cerrada/);
});
test('a later period can acquire its own assessment and grade without reopening the earlier one',()=>{
 const d=initialNotebook(),g=d.groups[0].id,p=d.periods[0].id;
 closeEvaluation(d,g,p);
 const n=structuredClone(d);
 const assessment={...n.assessments[0],id:crypto.randomUUID(),periodId:n.periods[1].id};
 n.assessments.push(assessment);
 setGrade(n,n.students[0].id,assessment.id,8);
 assert.doesNotThrow(()=>assertClosedEvaluationChanges(d,n));
 assertModel(n);
});
test('legacy documents without closures stay valid; invalid or repeated references fail',()=>{
 const d=initialNotebook(),g=d.groups[0].id,p=d.periods[0].id;
 assertModel(d);
 closeEvaluation(d,g,p);assertModel(d);
 const n=structuredClone(d);n.evaluationClosures.push({...n.evaluationClosures[0]});
 assert.throws(()=>assertModel(n),/Cierres/);
 n.evaluationClosures=[{...d.evaluationClosures[0],periodId:'nonexistent'}];
 assert.throws(()=>assertModel(n),/Cierres/);
});
