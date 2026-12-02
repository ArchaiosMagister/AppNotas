import {assertClosedEvaluationChanges,evaluationClosure,evaluationEditability} from './evaluation-closure.js';
import {competencyMeanScope} from './official-competencies.js';
import {addGroup,addStudent,studentIdentity,wholeClassKey,availableCategories,effectiveCategories,addCategory,setPeriodCategoryEnabled,setPeriodCategory,addCompetency,setCompetencyLink,addAssessment,assertModel,setFinalConfig,setItacaGroupRule,setItacaAttitudeCondition,setGroupOrthographyRefundable} from './model.js';
import {overallGrade,itacaGrade,mean,competencyArithmeticMean,competencyAcquisitionLevel} from './calculations.js';
import {studentsFromCsv} from './csv.js';

const normalized=value=>String(value??'').normalize('NFC').trim().toLocaleLowerCase('es');
function groupOf(doc,id){const g=doc.groups.find(g=>g.id===id);if(!g)throw Error('Grupo inexistente.');return g;}
function peers(doc,source,ids){
 if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length)throw Error('Selecciona uno o varios grupos distintos.');
 return ids.map(id=>{const target=groupOf(doc,id);if(target.id===source.id||target.level!==source.level||target.subject!==source.subject||target.course!==source.course)throw Error('Solo se admiten grupos paralelos de la misma materia y curso académico.');return target;});
}
function atomic(doc,fn){
 const next=structuredClone(doc),result=fn(next);assertClosedEvaluationChanges(doc,next);assertModel(next);Object.assign(doc,next);return result;
}
function periodOf(doc,id){if(!doc.periods.some(p=>p.id===id))throw Error('Evaluación inexistente.');return id;}
export function createParallelGroups(doc,{level,subject,course,names,weeklyHours=null}){
 if(!Array.isArray(names)||!names.length||names.length>30||names.some(n=>typeof n!=='string'||!n.trim()||n.trim().length>150)||new Set(names.map(normalized)).size!==names.length)throw Error('Introduce entre 1 y 30 nombres de clase distintos.');
 return atomic(doc,d=>names.map(name=>addGroup(d,name,subject,course,level,weeklyHours)));
}
/** Informational eligibility only; the transaction always rechecks. */
export function closedTargetReason(doc,groupId,periodId,operation){
 const {periodClosed,groupHasClosed}=evaluationEditability(doc,groupId,periodId);
 if(operation==='activity')return periodClosed?'Evaluación seleccionada cerrada':null;
 if(operation==='configuration')return groupHasClosed?'Tiene una evaluación cerrada':null;
 throw Error('Operación entre clases desconocida.');
}
function categoryMap(doc,source,target,needed){
 const map=new Map();
 for(const c of availableCategories(doc,source.id)){
   if(!needed.has(c.id))continue;
   const candidates=availableCategories(doc,target.id).filter(t=>normalized(t.name)===normalized(c.name));
   if(candidates.length>1)throw Error('Categoría ambigua en '+target.name+': '+c.name);
   let existing=candidates[0];
   if(!existing){
     existing=addCategory(doc,c.name,c.weight,c.rule,target.id);
     existing.bestCount=c.bestCount??2;
     if(c.columnColor)existing.columnColor=c.columnColor;
   }
   map.set(c.id,existing.id);
 }
 if([...needed].some(id=>!map.has(id)))throw Error('Una categoría de origen no está disponible.');
 return map;
}
function copyActivities(doc,source,target,period,activities,map){
 const translated=new Map();
 const create=a=>{
   const recoveryOf=a.recoveryOf?translated.get(a.recoveryOf):null;
   if(a.recoveryOf&&!recoveryOf)throw Error('No se puede copiar una recuperación sin su actividad original.');
   const categoryId=map.get(a.categoryId);
   setPeriodCategoryEnabled(doc,target.id,period,categoryId,true);
   const result=addAssessment(doc,{name:a.name,groupId:target.id,periodId:period,categoryId,maxScore:a.maxScore,weight:a.weight,convertToTen:a.convertToTen,rubricId:a.rubricId??null,orthography:a.orthography??null,recoveryOf,recoveryMode:a.recoveryMode??'higher'});
   translated.set(a.id,result.id);
   return result;
 };
 const sorted=[...activities].sort((a,b)=>a.order-b.order);
 const firstOrder=Math.max(-1,...doc.assessments.filter(a=>a.groupId===target.id&&a.periodId===period).map(a=>a.order))+1;
 sorted.filter(a=>!a.recoveryOf).forEach(create);sorted.filter(a=>a.recoveryOf).forEach(create);
 sorted.forEach((a,i)=>{doc.assessments.find(x=>x.id===translated.get(a.id)).order=firstOrder+i;});
 return translated;
}
/** Reutilizar una actividad ya creada: no modifica los pesos de destino. */
export function replicateActivity(doc,{sourceId,targetIds,periodId,activityId}){
 return atomic(doc,d=>{
   const source=groupOf(d,sourceId),targets=peers(d,source,targetIds);periodOf(d,periodId);
   const a=d.assessments.find(a=>a.id===activityId&&a.groupId===sourceId&&a.periodId===periodId);
   if(!a||a.recoveryOf)throw Error('Selecciona una actividad original de esta evaluación.');
   let count=0;
   for(const target of targets){
     if(evaluationClosure(d,target.id,periodId))throw Error('Evaluación cerrada en '+target.name+'. Reábrela antes de compartir actividades.');
     if(d.assessments.some(x=>x.groupId===target.id&&x.periodId===periodId&&normalized(x.name)===normalized(a.name)))throw Error('Ya existe una actividad con ese nombre en '+target.name+'. No se ha modificado ningún grupo.');
     const category=d.categories.find(c=>c.id===a.categoryId);
     const matching=availableCategories(d,target.id,periodId).filter(c=>normalized(c.name)===normalized(category.name));
     if(matching.length!==1)throw Error('La categoría '+category.name+' no está disponible de forma inequívoca en '+target.name+' para esta evaluación. Configúrala primero; no se ha modificado ningún grupo.');
     const map=new Map([[a.categoryId,matching[0].id]]);
     count+=copyActivities(d,source,target,periodId,[a],map).size;
   }
   return count;
 });
}
/** Solo copia a grupos sin configuración ni actividades propias. Permite conservar alumnos. */
export function replicateConfiguration(doc,{sourceId,targetIds,copyAssessments=true}){
 return atomic(doc,d=>{
   const source=groupOf(d,sourceId),targets=peers(d,source,targetIds);
   const comps=d.competencies.filter(c=>c.groupId===sourceId||(!c.groupId&&d.groups[0]?.id===sourceId));
   const srcCategories=availableCategories(d,sourceId);
   const sourceActivities=d.assessments.filter(a=>a.groupId===sourceId);
   const needed=new Set(srcCategories.map(c=>c.id));
   for(const target of targets){
     if((d.evaluationClosures??[]).some(c=>c.groupId===target.id))throw Error('Evaluación cerrada en '+target.name+'. Reábrela antes de copiar la programación.');
     if(!copyAssessments&&Object.values(source.itacaAttitudeConditions??{}).some(c=>c.mode==='criterion'))throw Error('La condición de Ítaca por criterio requiere copiar las actividades.');
     const targetStudents=new Set(d.students.filter(s=>s.groupId===target.id).map(s=>s.id));
     if(d.individualCategoryRules.some(r=>targetStudents.has(r.studentId))||d.students.some(s=>targetStudents.has(s.id)&&Object.keys(s.itacaRoundingOverrides??{}).length))throw Error('El grupo '+target.name+' tiene excepciones individuales de evaluación. No se ha sobrescrito ningún grupo.');
     if(d.assessments.some(a=>a.groupId===target.id)||d.gradingProfiles.some(p=>p.groupId===target.id)||d.competencies.some(c=>c.groupId===target.id||(!c.groupId&&d.groups[0]?.id===target.id))||d.categories.some(c=>c.ownerGroupId===target.id)||(target.hiddenCategoryIds??[]).length||d.finalConfigs.some(c=>c.groupId===target.id)||d.finalOverrides.some(c=>d.students.some(st=>st.id===c.studentId&&st.groupId===target.id))||target.itacaAttitudeConditions||target.itacaRounding!==undefined||target.orthographyRefundable!==undefined)throw Error('El grupo '+target.name+' ya tiene configuración propia. No se ha sobrescrito ningún grupo.');
     const map=categoryMap(d,source,target,needed);
     const copiedActivities=new Map();
     for(const period of d.periods){
       const desired=effectiveCategories(d,sourceId,period.id);
       const active=new Set(desired.map(c=>map.get(c.id)));
       for(const c of availableCategories(d,target.id))setPeriodCategoryEnabled(d,target.id,period.id,c.id,active.has(c.id));
       for(const c of desired)setPeriodCategory(d,target.id,period.id,map.get(c.id),{weight:c.weight,rule:c.rule,bestCount:c.bestCount??2});
       if(copyAssessments)for(const [oldId,newId] of copyActivities(d,source,target,period.id,sourceActivities.filter(a=>a.periodId===period.id),map))copiedActivities.set(oldId,newId);
     }
     const final=d.finalConfigs.find(c=>c.groupId===source.id);
     if(final)setFinalConfig(d,target.id,{rule:final.rule,weights:{...final.weights},excludedPeriodIds:[...final.excludedPeriodIds]});
     if(source.itacaRounding!==undefined)setItacaGroupRule(d,target.id,source.itacaRounding);
     if(source.orthographyRefundable!==undefined)setGroupOrthographyRefundable(d,target.id,source.orthographyRefundable);
     for(const [periodId,condition] of Object.entries(source.itacaAttitudeConditions??{})){
       const mapped={...condition,categoryId:map.get(condition.categoryId)};
       if(condition.mode==='criterion')mapped.assessmentId=copiedActivities.get(condition.assessmentId);
       setItacaAttitudeCondition(d,target.id,periodId,mapped);
     }
     for(const c of comps){
       const nc=addCompetency(d,c.name,target.id,c.curriculumKey??null);
       for(const link of c.links){const id=map.get(link.categoryId);if(!id)throw Error('Vínculo competencial sin categoría.');setCompetencyLink(d,nc.id,id,link.weight);}
     }
   }
   return targets.length;
 });
}
/** Plan previo de importación: sin escribir datos, sin generar IDs y sin inferir apellidos.
 * La normalización de la identidad solo se usa para advertir duplicados de la
 * misma clase, nunca para fusionar alumnos. Se respetan los acentos. */
const identityKey=value=>normalized(value).replace(/\s+/gu,' ').replace(/\s*,\s*/gu,', ');
function classImportPlan(doc,{level,subject,course,text}){
 const rows=studentsFromCsv(text),groups=doc.groups.filter(g=>g.level===level&&g.subject===subject&&g.course===course);
 const byName=new Map(),byClass=new Map(),seen=new Set(),counts=new Map(),entries=[];
 for(const g of groups){
   const key=normalized(g.name),list=byName.get(key)??[];list.push(g);byName.set(key,list);
   const canonical=wholeClassKey(g);if(canonical){const matches=byClass.get(canonical)??[];matches.push(g);byClass.set(canonical,matches);}
 }
 const ids=new Set(groups.map(g=>g.id));
 for(const student of doc.students)if(ids.has(student.groupId))seen.add(student.groupId+'|'+identityKey(student.name));
 for(const [index,row] of rows.entries()){
   if(!row.originGroup)throw Error('La fila '+(index+2)+' debe indicar un grupo de clase. No se ha importado nada.');
   // An exact label takes precedence. Only fall back to recognized whole-class
   // aliases; never infer a class from an elective or a split-group label.
   const exact=byName.get(normalized(row.originGroup))??[];
   const canonical=wholeClassKey({level,name:row.originGroup});
   const matches=exact.length?exact:(canonical?byClass.get(canonical)??[]:[]);
   if(matches.length!==1)throw Error('Grupo desconocido o ambiguo: '+row.originGroup+'. No se ha importado nada.');
   const group=matches[0],{originGroup,...fields}=row,identity=studentIdentity(fields);
   if((doc.evaluationClosures??[]).some(c=>c.groupId===group.id))throw Error('El grupo '+group.name+' tiene una evaluación cerrada. Reábrela antes de importar alumnado. No se ha importado nada.');
   const key=group.id+'|'+identityKey(identity.name);
   if(seen.has(key))throw Error('Alumno repetido en '+group.name+' (fila '+(index+2)+'). No se ha importado nada.');
   seen.add(key);entries.push({groupId:group.id,fields:identity});
   const count=counts.get(group.id)??{id:group.id,name:group.name,count:0};count.count++;counts.set(group.id,count);
 }
 return {entries,counts:[...counts.values()]};
}
export function previewClassesCsv(doc,options){return classImportPlan(doc,options).counts;}
/** Recalcular el plan en la transacción para que una vista previa nunca autorice
 * una importación parcial o a grupos cuya identidad haya cambiado. */
export function importClassesCsv(doc,options){
 return atomic(doc,d=>{
   const plan=classImportPlan(d,options);
   if(options.expected!==undefined&&JSON.stringify(plan.counts)!==JSON.stringify(options.expected))throw Error('Los grupos de destino han cambiado. Repite la importación y comprueba la distribución.');
   for(const entry of plan.entries)addStudent(d,entry.groupId,entry.fields);
   return plan.counts.map(({id,count})=>({id,count}));
 });
}
export function classSummary(doc,{level,subject,course,periodId}){
 periodOf(doc,periodId);
 return doc.groups.filter(g=>g.level===level&&(!subject||g.subject===subject)&&g.course===course).sort((a,b)=>a.name.localeCompare(b.name,'es',{numeric:true})).map(g=>{
   const students=doc.students.filter(s=>s.groupId===g.id);
   const values=students.map(s=>overallGrade(doc,s.id,g.id,periodId)).filter(x=>x!==null);
   const itaca=students.map(s=>itacaGrade(doc,s.id,g.id,periodId)).filter(x=>x!==null);
   const {ids,official}=competencyMeanScope(doc,g.id);
   const competential=students.map(s=>competencyArithmeticMean(doc,s.id,ids,g.id,periodId)).filter(x=>x!==null);
   const acquisition=[1,2,3,4].map(level=>competential.filter(x=>competencyAcquisitionLevel(x)===level).length);
   return {closed:!!evaluationClosure(doc,g.id,periodId),official,competencyAverage:mean(competential),competencyEvaluated:competential.length,acquisition,id:g.id,name:g.name,subject:g.subject,students:students.length,evaluated:values.length,average:values.length?mean(values):null,passed:itaca.filter(x=>x>=5).length,itacaEvaluated:itaca.length};
 });
}
