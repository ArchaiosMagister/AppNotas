import {effectiveCategories,itacaGroupRule,itacaStudentRule,itacaAttitudeCondition} from './model.js';
import {overallGrade,itacaGrade,competencyGrade,periodCalculationWarnings,categoryGrade} from './calculations.js';
import {officialCompetenciesForGroup,groupCompetencies,linkedOfficialCompetency} from './official-competencies.js';

export const evaluationClosure=(doc,g,p)=>(doc.evaluationClosures??[]).find(x=>x.groupId===g&&x.periodId===p)??null;
/** Presentation state derived from the same persisted closures as the write guard. */
export function evaluationEditability(doc,g,p){
 const closures=(doc.evaluationClosures??[]).filter(c=>c.groupId===g);
 return {periodClosed:closures.some(c=>c.periodId===p),groupHasClosed:closures.length>0};
}
const byId=items=>[...items].sort((a,b)=>a.id.localeCompare(b.id));
const clean=value=>Array.isArray(value)?value.map(clean):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().filter(k=>!['updatedAt','createdAt','columnColor'].includes(k)).map(k=>[k,clean(value[k])])):value;

/** Scope only academic evidence and calculation inputs, not agenda or display preferences. */
export function evaluationSignature(doc,g,p){
 const group=doc.groups.find(x=>x.id===g),period=doc.periods.find(x=>x.id===p);
 if(!group||!period)return null;
 const students=byId(doc.students.filter(s=>s.groupId===g)),ids=new Set(students.map(s=>s.id));
 const assessments=byId(doc.assessments.filter(a=>a.groupId===g&&a.periodId===p)),aids=new Set(assessments.map(a=>a.id));
 const rubrics=new Set(assessments.map(a=>a.rubricId).filter(Boolean));
 const cats=byId(effectiveCategories(doc,g,p));
 const catIds=new Set(cats.map(c=>c.id));
 return JSON.stringify(clean({
  group:{subject:group.subject,level:group.level,course:group.course,rounding:itacaGroupRule(doc,g),attitude:itacaAttitudeCondition(doc,g,p),orthographyRefundable:group.orthographyRefundable},
  students:students.map(s=>({id:s.id,rounding:itacaStudentRule(doc,s.id,p)})),
  assessments,grades:byId(doc.grades.filter(x=>aids.has(x.assessmentId))),
  rubrics:byId(doc.rubrics.filter(x=>rubrics.has(x.id))),
  categories:cats.map(c=>({id:c.id,name:c.name,weight:c.weight,rule:c.rule,bestCount:c.bestCount})),
  individualRules:byId(doc.individualCategoryRules.filter(x=>ids.has(x.studentId)&&x.periodId===p)),
  competencies:byId(groupCompetencies(doc,g)).map(c=>({id:c.id,name:c.name,curriculumKey:c.curriculumKey,links:c.links.filter(l=>catIds.has(l.categoryId))})),
  overrides:byId(doc.finalOverrides.filter(x=>ids.has(x.studentId)&&x.periodId===p))
 }));
}
export function assertClosedEvaluationChanges(before,after,reopen=null){
 for(const closure of before.evaluationClosures??[]){
  const {groupId:g,periodId:p}=closure;
  const current=evaluationClosure(after,g,p);
  if(!current&&reopen?.groupId===g&&reopen?.periodId===p&&evaluationSignature(before,g,p)===evaluationSignature(after,g,p))continue;
  if(!current||current.closedAt!==closure.closedAt||evaluationSignature(before,g,p)!==evaluationSignature(after,g,p)){
   const group=before.groups.find(x=>x.id===g),period=before.periods.find(x=>x.id===p);
   throw Error('Evaluación cerrada: '+(group?.name??'Grupo')+' · '+(period?.name??'Período')+'. Reábrela expresamente antes de modificar sus notas, actividades o reglas.');
  }
 }
}
export function reviewEvaluation(doc,g,p,version='auto'){
 const group=doc.groups.find(x=>x.id===g),period=doc.periods.find(x=>x.id===p);
 if(!group||!period)throw Error('Grupo o evaluación inexistente.');
 const students=doc.students.filter(s=>s.groupId===g),assessments=doc.assessments.filter(a=>a.groupId===g&&a.periodId===p);
 const categories=effectiveCategories(doc,g,p),weight=categories.reduce((n,c)=>n+c.weight,0);
 const gradeIndex=new Map(doc.grades.map(x=>[JSON.stringify([x.studentId,x.assessmentId]),x]));
 const catalog=officialCompetenciesForGroup(group,'auto');
 const comps=catalog?catalog.competencias.map(c=>({name:c.code,stored:linkedOfficialCompetency(doc,g,c.key)})):groupCompetencies(doc,g).filter(c=>!c.curriculumKey).map(c=>({name:c.name,stored:c}));
 const blockers=[];
 if(!students.length)blockers.push('El grupo no tiene alumnado.');
 if(!assessments.length)blockers.push('La evaluación no tiene actividades.');
 if(Math.abs(weight-100)>1e-8)blockers.push('Los porcentajes de las categorías no suman 100 %.');
 const emptyCategories=categories.filter(c=>c.weight>0&&!assessments.some(a=>a.categoryId===c.id)).map(c=>c.name);
 const activities=assessments.map(a=>{
  const result={id:a.id,name:a.name,recovery:!!a.recoveryOf,missing:[],aj:[],np:[],graded:0};
  for(const s of students){
   const grade=gradeIndex.get(JSON.stringify([s.id,a.id]));
   if(!grade)result.missing.push(s.name);
   else if(grade.pendingJustified)result.aj.push(s.name);
   else if(grade.notSubmitted)result.np.push(s.name);
   else result.graded++;
  }
  return result;
 });
 const studentRows=students.map(s=>({
  id:s.id,name:s.name,average:overallGrade(doc,s.id,g,p),itaca:itacaGrade(doc,s.id,g,p),
  warnings:periodCalculationWarnings(doc,s.id,g,p),
  emptyCategories:categories.filter(c=>c.weight>0&&categoryGrade(doc,s.id,c.id,g,p)===null).map(c=>c.name),
  missingCompetencies:comps.filter(c=>!c.stored||competencyGrade(doc,s.id,c.stored.id,g,p)===null).map(c=>c.name)
 }));
 if(studentRows.some(s=>s.average===null||s.itaca===null||s.warnings.length))blockers.push('Hay alumnado sin nota calculable o con advertencias de cálculo.');
 const counts={missing:activities.filter(a=>!a.recovery).reduce((n,a)=>n+a.missing.length,0),aj:activities.reduce((n,a)=>n+a.aj.length,0),np:activities.reduce((n,a)=>n+a.np.length,0),optionalRecovery:activities.filter(a=>a.recovery).reduce((n,a)=>n+a.missing.length,0),withoutCompetencies:studentRows.filter(s=>s.missingCompetencies.length).length,withoutCategories:studentRows.filter(s=>s.emptyCategories.length).length};
 return {group:group.name,period:period.name,students:studentRows,activities,emptyCategories,blockers,counts,weight};
}
export function closeEvaluation(doc,g,p,version='auto'){
 if(evaluationClosure(doc,g,p))throw Error('La evaluación ya está cerrada.');
 const review=reviewEvaluation(doc,g,p,version);
 if(review.blockers.length)throw Error(review.blockers.join(' '));
 doc.evaluationClosures=[...(doc.evaluationClosures??[]),{groupId:g,periodId:p,closedAt:new Date().toISOString()}];
}
export function reopenEvaluation(doc,g,p){
 if(!evaluationClosure(doc,g,p))throw Error('La evaluación no está cerrada.');
 doc.evaluationClosures=doc.evaluationClosures.filter(x=>x.groupId!==g||x.periodId!==p);
}

/** A descendant may legitimately reopen or reclose a period on another device.
 * An unchanged closure timestamp, however, cannot coexist with changed evidence.
 * Older clients that ignore locks must never silently overwrite such a closure. */
export function assertRemoteClosedEvaluationChanges(before,after){
 for(const closed of before.evaluationClosures??[]){
  const next=evaluationClosure(after,closed.groupId,closed.periodId);
  if(next?.closedAt===closed.closedAt&&evaluationSignature(before,closed.groupId,closed.periodId)!==evaluationSignature(after,closed.groupId,closed.periodId)){
   throw Error('La versión remota modifica una evaluación todavía cerrada. Se conserva el cuaderno local.');
  }
 }
}
