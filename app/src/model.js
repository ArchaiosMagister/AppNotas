import {assertClassrooms,forgetClassroomStudent} from './classroom.js';
import {assertExtracurricular,extracurricularActivities} from './extracurricular.js';
import {ATTITUDE_2BACH_CRITERIA} from './attitude-template.js';
import {createPlanner,assertPlanner,weeklySlotCount,addAcademicYear} from './planner.js';
export const SCHEMA_VERSION = 8;
/** Solo una preferencia de visualización: nunca elimina ni modifica citas. */
export function setEvaluationPastMode(doc,mode){
  if(!['auto','all'].includes(mode))throw new Error('Modo de sesiones pasadas inválido.');
  doc.settings.evaluationPastMode=mode;doc.updatedAt=now();return doc;
}
export const INDIVIDUAL_RULES = Object.freeze(['np_mean','mean','last']);
/** Nota Ítaca: aplica únicamente a la salida trimestral, no modifica las medias. */
export const ITACA_ROUNDING = Object.freeze(['half','seven','none']);
const validCategoryColumnColor = color => color===undefined||color===null||(/^#[0-9A-Fa-f]{6}$/.test(color));
export function itacaGroupRule(doc,groupId){
  return doc.groups.find(g=>g.id===groupId)?.itacaRounding??'half';
}
export function itacaStudentRule(doc,studentId,periodId){
  return doc.students.find(s=>s.id===studentId)?.itacaRoundingOverrides?.[periodId]??'general';
}
export function setItacaGroupRule(doc,groupId,rule){
  const group=doc.groups.find(g=>g.id===groupId);
  if(!group||!ITACA_ROUNDING.includes(rule))throw new Error('Regla general de Nota Ítaca inválida.');
  group.itacaRounding=rule;group.updatedAt=doc.updatedAt=now();return doc;
}
/** Condición de actitud por grupo y evaluación. Ausencia = redondeo sin restricción. */
export const itacaAttitudeCondition=(doc,groupId,periodId)=>
  doc.groups.find(g=>g.id===groupId)?.itacaAttitudeConditions?.[periodId]??null;
/** Referencias docentes: impedir que una edición o baja deje condiciones
 * válidas en forma, pero apuntando a actividades o criterios desaparecidos. */
const itacaUsesCategory=(doc,categoryId,groupId=null)=>doc.groups.some(group=>
  (groupId===null||group.id===groupId)&&
  Object.values(group.itacaAttitudeConditions||{}).some(condition=>condition.categoryId===categoryId));
const itacaUsesAssessment=(doc,assessmentId)=>doc.groups.some(group=>
  Object.values(group.itacaAttitudeConditions||{}).some(condition=>
    condition.mode==='criterion'&&condition.assessmentId===assessmentId));
const isAttitudeCategory=(doc,id)=>(
  doc.categories.find(c=>c.id===id)?.name||''
).normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().startsWith('actitud');
const validItacaAttitudeShape=condition=>!!condition&&typeof condition==='object'&&!Array.isArray(condition)&&
  ['category','criterion'].includes(condition.mode)&&
  typeof condition.categoryId==='string'&&!!condition.categoryId&&
  Number.isFinite(condition.minScore)&&condition.minScore>=0&&condition.minScore<=1000&&
  (condition.mode==='category'
    ?condition.minScore===5&&condition.assessmentId===undefined&&condition.criterionId===undefined
    :typeof condition.assessmentId==='string'&&!!condition.assessmentId&&
      typeof condition.criterionId==='string'&&!!condition.criterionId);
export function setItacaAttitudeCondition(doc,groupId,periodId,condition){
  const group=doc.groups.find(g=>g.id===groupId);
  if(!group||!doc.periods.some(p=>p.id===periodId))throw new Error('Grupo o evaluación de Ítaca inválidos.');
  if(condition!==null){
    if(!validItacaAttitudeShape(condition)||!categoryAvailableForGroup(doc,groupId,condition.categoryId,periodId)||
      !isAttitudeCategory(doc,condition.categoryId))throw new Error('La condición debe usar una categoría Actitud válida.');
    if(condition.mode==='criterion'){
      const activity=doc.assessments.find(a=>a.id===condition.assessmentId&&
        a.groupId===groupId&&a.periodId===periodId&&a.categoryId===condition.categoryId&&a.rubricId);
      const criterion=doc.rubrics.find(r=>r.id===activity?.rubricId)?.criteria.find(c=>c.id===condition.criterionId);
      if(!criterion||condition.minScore>criterion.maxScore)throw new Error('Criterio o umbral de actitud inválidos.');
    }
  }
  const current={...(group.itacaAttitudeConditions||{})};
  if(condition===null)delete current[periodId];else current[periodId]={...condition};
  if(Object.keys(current).length)group.itacaAttitudeConditions=current;else delete group.itacaAttitudeConditions;
  group.updatedAt=doc.updatedAt=now();return doc;
}
export function setItacaStudentRule(doc,studentId,periodId,rule){
  const student=doc.students.find(s=>s.id===studentId);
  if(!student||!doc.periods.some(p=>p.id===periodId)||!['general',...ITACA_ROUNDING].includes(rule))throw new Error('Excepción de Nota Ítaca inválida.');
  const overrides={...(student.itacaRoundingOverrides||{})};
  if(rule==='general')delete overrides[periodId];else overrides[periodId]=rule;
  if(Object.keys(overrides).length)student.itacaRoundingOverrides=overrides;
  else delete student.itacaRoundingOverrides;
  student.updatedAt=doc.updatedAt=now();return doc;
}
/** Colores estables y distintos por categoría. La identidad de la categoría,
 * no el nombre de cada prueba ni la puntuación, determina el color del bloque.
 * Colores anteriores personalizados siguen teniendo prioridad. */
export const DEFAULT_CATEGORY_COLUMN_COLORS=Object.freeze({
  examenes:'#C5DDF9',
  trabajos:'#FCE0B7',
  actitud:'#C9EBD1'
});
const EXTRA_CATEGORY_COLUMN_COLORS=Object.freeze(['#E1D4FA','#F9D3E7','#B9EAE8','#F7E2C7','#D8E5B9']);
const categoryColorKey=name=>String(name??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es').trim();
export function categoryColumnColor(doc,categoryId){
  const category=doc?.categories?.find(c=>c.id===categoryId);
  if(!category)return null;
  if(category.columnColor)return category.columnColor;
  const key=categoryColorKey(category.name);
  if(key==='examen'||key==='examenes')return DEFAULT_CATEGORY_COLUMN_COLORS.examenes;
  if(key==='trabajo'||key==='trabajos')return DEFAULT_CATEGORY_COLUMN_COLORS.trabajos;
  if(key==='actitud')return DEFAULT_CATEGORY_COLUMN_COLORS.actitud;
  // Nombre normalizado: dos categorías personalizadas del mismo tipo reciben
  // el mismo color predeterminado, aunque pertenezcan a grupos distintos.
  let hash=0;
  for(const char of key)hash=(Math.imul(hash,31)+char.codePointAt(0))>>>0;
  return EXTRA_CATEGORY_COLUMN_COLORS[hash%EXTRA_CATEGORY_COLUMN_COLORS.length];
}
export function setCategoryColumnColor(doc,categoryId,color){
  const category=doc.categories.find(c=>c.id===categoryId);
  if(!category||!validCategoryColumnColor(color))throw new Error('Color de columna inválido.');
  if(color===null)delete category.columnColor;else category.columnColor=color.toUpperCase();
  category.updatedAt=doc.updatedAt=now();return doc;
}
/** Reglas independientes de la nota original: la corrección se aplica sobre /10. */
export const ORTHOGRAPHY_DEFAULTS = Object.freeze({enabledForExams:true,penaltyPerFault:0.1,repetitions:30,refundable:true});
export function validOrthographyConfig(config){
  return !!config&&typeof config==='object'&&!Array.isArray(config)&&typeof config.enabled==='boolean'&&
    typeof config.refundable==='boolean'&&Number.isInteger(config.repetitions)&&config.repetitions>=1&&config.repetitions<=1000&&
    Number.isFinite(config.penaltyPerFault)&&config.penaltyPerFault>=0&&config.penaltyPerFault<=10&&
    Math.abs(config.penaltyPerFault*100-Math.round(config.penaltyPerFault*100))<1e-8;
}
export function setOrthographyDefaults(doc,patch){
  if(!patch||typeof patch!=='object'||Array.isArray(patch)||
    Object.keys(patch).some(k=>!['enabledForExams','penaltyPerFault','repetitions','refundable'].includes(k)))
    throw new Error('Campo de preferencias ortográficas no permitido.');
  const current={...ORTHOGRAPHY_DEFAULTS,...doc.settings.orthographyDefaults};
  const next={...current,...patch};
  if(typeof next.enabledForExams!=='boolean'||!validOrthographyConfig({enabled:true,refundable:next.refundable,repetitions:next.repetitions,penaltyPerFault:next.penaltyPerFault}))throw new Error('Configuración de faltas inválida.');
  doc.settings.orthographyDefaults=next;doc.updatedAt=now();return next;
}

/** Preferencia por grupo de la asignatura. Se aplica a todos los exámenes
 * con penalización activa y a los nuevos, sin eliminar las faltas ya anotadas.
 * Si existe una entrega ya concedida, no se puede retirar retroactivamente. */
export function groupOrthographyRefundable(doc,groupId){
  const group=doc.groups.find(g=>g.id===groupId);
  if(!group)throw new Error('Grupo inexistente.');
  return group.orthographyRefundable??doc.settings.orthographyDefaults.refundable;
}
export function setGroupOrthographyRefundable(doc,groupId,refundable){
  const group=doc.groups.find(g=>g.id===groupId);
  if(!group||typeof refundable!=='boolean')throw new Error('Configuración de devolución por faltas inválida.');
  const targets=doc.assessments.filter(a=>a.groupId===groupId&&a.orthography?.enabled);
  if(!refundable&&targets.some(a=>doc.grades.some(grade=>grade.assessmentId===a.id&&grade.orthographyDelivered)))
    throw new Error('Hay faltas ya entregadas en este grupo. Revisa esas calificaciones antes de desactivar la devolución; no se ha modificado nada.');
  if(group.orthographyRefundable===refundable&&targets.every(a=>a.orthography.refundable===refundable))return doc;
  const stamp=now();
  group.orthographyRefundable=refundable;group.updatedAt=stamp;
  for(const a of targets){
    if(a.orthography.refundable!==refundable){
      a.orthography={...a.orthography,refundable};
      a.updatedAt=stamp;
    }
  }
  doc.updatedAt=stamp;return doc;
}

export const COURSE_SUBJECTS = Object.freeze({
  '4eso': Object.freeze({label:'4.º ESO',subjects:['Latín 4.º']}),
  '1bach': Object.freeze({label:'1.º Bachillerato',subjects:['Latín I','Griego I']}),
  '2bach': Object.freeze({label:'2.º Bachillerato',subjects:['Latín II','Griego II']})
});
// Estos valores solo se aplican por defecto. El usuario puede elegir otros colores.
export const SUBJECT_COLORS = Object.freeze({
  '4eso:Latín 4.º':'#B43F60', // granate frambuesa, distinto del ámbar de Latín I
  '1bach:Latín I':'#F59E0B', // ámbar
  '1bach:Griego I':'#0284C7', // azul celeste
  '2bach:Latín II':'#EA580C', // naranja
  '2bach:Griego II':'#1D4ED8' // azul profundo
});
// Paleta de la versión 0.2.1, para actualizar solo los valores no personalizados.
const PREVIOUS_SUBJECT_COLORS = Object.freeze({
  '4eso:Latín 4.º':'#A44E24',
  '1bach:Latín I':'#2563B0',
  '1bach:Griego I':'#6948A5',
  '2bach:Latín II':'#16765C',
  '2bach:Griego II':'#9A3D70'
});
export const subjectKey=(level,subject)=>`${level}:${subject}`;
/** Catálogo extensible almacenado dentro del mismo cuaderno cifrado.
 * Los cinco cursos del profesor permanecen como valores iniciales.
 * Las materias predeterminadas retiradas se ocultan, sin destruir datos. */
export const catalogForNotebook=doc=>Object.entries(COURSE_SUBJECTS).map(([level,entry])=>({
 level,label:entry.label,
 subjects:[
  ...entry.subjects.filter(name=>!doc?.settings?.hiddenSubjects?.includes(subjectKey(level,name))),
  ...(doc?.settings?.customSubjects||[]).filter(item=>item.level===level).map(item=>item.subject)
 ]
}));
const existingSubject=(doc,level,subject)=>catalogForNotebook(doc).some(entry=>entry.level===level&&entry.subjects.includes(subject));
const validSubjectName=subject=>typeof subject==='string'&&subject===subject.trim()&&subject.length>0&&subject.length<=65&&!/[:<>\x00-\x1f]/.test(subject);
export function addNotebookSubject(doc,level,subject,color='#64748B'){
 if(!Object.hasOwn(COURSE_SUBJECTS,level)||!validSubjectName(subject)||!/^#[0-9A-Fa-f]{6}$/.test(color))throw new Error('Etapa, nombre o color de la materia no válido.');
 const fixed=levelForSubject(subject);
 if(fixed&&fixed!==level)throw new Error('Esta asignatura corresponde a '+COURSE_SUBJECTS[fixed].label+'.');
 if(existingSubject(doc,level,subject))throw new Error('Esa materia ya está disponible en esta etapa.');
 const key=subjectKey(level,subject);
 const settings=doc.settings;
 if(COURSE_SUBJECTS[level].subjects.includes(subject)){
  settings.hiddenSubjects=(settings.hiddenSubjects||[]).filter(item=>item!==key);
 }else{
  settings.customSubjects=[...(settings.customSubjects||[]),{level,subject}];
 }
 settings.subjectAccents[key]=color.toUpperCase();
 doc.updatedAt=now();return {level,subject};
}
export function removeNotebookSubject(doc,level,subject){
 if(!existingSubject(doc,level,subject))throw new Error('La materia no está disponible.');
 if(doc.groups.some(g=>g.level===level&&g.subject===subject))throw new Error('La materia tiene grupos: conserva sus alumnos y notas. Traslada o elimina esos grupos antes de retirarla.');
 if(catalogForNotebook(doc).reduce((n,item)=>n+item.subjects.length,0)<=1)throw new Error('El cuaderno necesita al menos una materia.');
 const key=subjectKey(level,subject),settings=doc.settings;
 if(COURSE_SUBJECTS[level].subjects.includes(subject)){
  settings.hiddenSubjects=[...(settings.hiddenSubjects||[]),key];
 }else{
  settings.customSubjects=(settings.customSubjects||[]).filter(item=>subjectKey(item.level,item.subject)!==key);
  delete settings.subjectAccents[key];
 }
 doc.updatedAt=now();
}
export const defaultSubjectAccent=(level,subject)=>SUBJECT_COLORS[subjectKey(level,subject)]||
 (level==='4eso'?'#B88641':level==='1bach'?'#397DAB':'#7657A8');
export function levelForSubject(subject){
  return Object.keys(COURSE_SUBJECTS).find(level=>COURSE_SUBJECTS[level].subjects.includes(subject))??null;
}
export function validSubject(level,subject,doc=null){return doc?existingSubject(doc,level,subject):!!COURSE_SUBJECTS[level]?.subjects.includes(subject);}
export function setSubjectAccent(doc,level,subject,color){
  const key=subjectKey(level,subject);
  if(!validSubject(level,subject,doc)||!/^#[0-9a-fA-F]{6}$/.test(color))throw new Error('Curso, asignatura o color inválidos.');
  doc.settings.subjectAccents[key]=color.toUpperCase();doc.updatedAt=now();
}
export function classifyGroup(doc,id,level,subject){
  const group=doc.groups.find(g=>g.id===id);
  if(!group||!validSubject(level,subject,doc))throw new Error('Curso o asignatura inválidos.');
  const fixed=levelForSubject(subject);
  if(fixed&&fixed!==level)throw new Error('Esta asignatura corresponde a '+COURSE_SUBJECTS[fixed].label+'.');
  Object.assign(group,{level,subject,legacyUnclassified:false,updatedAt:now()});doc.updatedAt=now();return group;
}

export const CATEGORY_RULES = ['mean','weighted_mean','highest','best_n','last','latest_if_highest'];
const now = () => new Date().toISOString();
const uid = () => crypto.randomUUID();
const mark = (obj, date = now()) => ({ ...obj, updatedAt: date });
/** Acepta decimales castellanos; rechaza cadenas vacías, hexadecimales y notación exponencial. */
export function parseScore(value){
  if(typeof value==='number'){
    if(!Number.isFinite(value))throw new Error('Puntuación no numérica.');
    // Las rutas internas también aceptan números (no solo texto del formulario):
    // aplicarles el mismo límite que a una entrada escrita evita notas de 3 decimales.
    if(Math.abs(value*100-Math.round(value*100))>1e-8)throw new Error('Introduce una nota válida con un máximo de dos decimales.');
    return value;
  }
  if(typeof value!=='string')throw new Error('Puntuación no numérica.');
  const input=value.trim();
  if(!/^(?:\d+(?:[.,]\d{1,2})?|[.,]\d{1,2})$/.test(input))throw new Error('Introduce una nota válida con un máximo de dos decimales.');
  const parsed=Number(input.replace(',','.'));
  if(!Number.isFinite(parsed))throw new Error('Puntuación fuera de rango.');
  return parsed;
}

export function initialNotebook({empty=false}={}) {
  const group = mark({id: uid(), name: 'Latín I · A', course: '2026-2027', level:'1bach', subject: 'Latín I', createdAt: now()});
  const period = mark({id: uid(), name: '1.ª evaluación', order: 0, createdAt: now()});
  const otherPeriods = [1,2].map((order)=>mark({id:uid(),name:`${order+1}.ª evaluación`,order,createdAt:now()}));
  const e = mark({id: uid(), name: 'Exámenes', weight: 60, rule: 'latest_if_highest', bestCount:2, createdAt: now()});
  const t = mark({id: uid(), name: 'Trabajos', weight: 30, rule: 'mean', bestCount:2, createdAt: now()});
  const a = mark({id: uid(), name: 'Actitud', weight: 10, rule: 'mean', bestCount:2, createdAt: now()});
  const students = empty?[]:Array.from({length: 8}, (_,i) => mark({id: uid(), groupId:group.id, name:`Alumno ${String(i+1).padStart(2,'0')}`, order:i, createdAt: now()}));
  const assessments = empty?[]:[
    {name:'Examen UD1',categoryId:e.id,maxScore:10,weight:1,convertToTen:true,rubricId:null,order:0},
    {name:'Examen UD2',categoryId:e.id,maxScore:10,weight:1,convertToTen:true,rubricId:null,order:1},
    {name:'Trabajo 1',categoryId:t.id,maxScore:10,weight:1,convertToTen:true,rubricId:null,order:2},
    {name:'Actitud',categoryId:a.id,maxScore:10,weight:1,convertToTen:true,rubricId:null,order:3}
  ].map(x => mark({...x,id:uid(),groupId:group.id,periodId:period.id,createdAt: now()}));
  const matrix = [
    [6.5,8,7.5,9],[8,7,9,8],[4,6.5,7,8],[9,9.5,8,10],
    [5,6,8,7],[7,6,7.5,8],[8.5,8.5,9,9],[3,5,6,7]
  ];
  const grades = students.flatMap((s,i)=>assessments.map((p,j)=>mark({id:uid(),studentId:s.id,assessmentId:p.id,score:matrix[i][j],createdAt:now()})));
  const competencies = empty?[]:[mark({id:uid(),name:'CE1 · Interpretación de textos',links:[{categoryId:e.id,weight:70},{categoryId:t.id,weight:30}],createdAt:now()})];
  return {schemaVersion:SCHEMA_VERSION,tutorships:[],evaluationArchive:[],planner:createPlanner(group.course),gradingProfiles:[],individualCategoryRules:[],rubrics:[],finalConfigs:[],finalOverrides:[],id:uid(),title:'CuadernoDocente',createdAt:now(),updatedAt:now(),settings:{decimals:2,rounding:'half-up',orthographyDefaults:{...ORTHOGRAPHY_DEFAULTS},subjectAccents:{...SUBJECT_COLORS},customSubjects:[],hiddenSubjects:[]},groups:empty?[]:[group],periods:[period,...otherPeriods],categories:[e,t,a],students,assessments,grades,gradeObservations:[],competencies};
}

/** Cuaderno sin datos de demostración: conserva solo tres evaluaciones y categorías base. */
export function emptyNotebook(){return initialNotebook({empty:true});}

export function assertModel(doc) {
  if (!doc || doc.schemaVersion !== SCHEMA_VERSION) throw new Error('Versión de datos incompatible. No se ha modificado el cuaderno.');
  for (const key of ['groups','periods','categories','students','assessments','grades','competencies','rubrics','finalConfigs','finalOverrides','individualCategoryRules']) {
    if (!Array.isArray(doc[key])) throw new Error(`Modelo inválido: falta ${key}.`);
    const ids = doc[key].map(x=>x.id);
    if(ids.some(x=>typeof x!=='string') || new Set(ids).size!==ids.length) throw new Error(`Identificadores duplicados o inválidos en ${key}.`);
  }
  if(doc.evaluationClosures!==undefined){
    const c=doc.evaluationClosures;
    if(!Array.isArray(c)||c.some(x=>!x||!doc.groups.some(g=>g.id===x.groupId)||!doc.periods.some(p=>p.id===x.periodId)||typeof x.closedAt!=='string'||!Number.isFinite(Date.parse(x.closedAt)))||
      new Set(c.map(x=>JSON.stringify([x.groupId,x.periodId]))).size!==c.length)throw new Error('Cierres de evaluación inválidos.');
  }
  if(!Array.isArray(doc.gradingProfiles))throw new Error('Faltan perfiles de evaluación.');
  if(!doc.groups.every(g=>g.weeklyHours===undefined||(Number.isInteger(g.weeklyHours)&&g.weeklyHours>=1&&g.weeklyHours<=30)))throw new Error('Horas semanales del grupo inválidas.');
  assertPlanner(doc);
  for(const y of doc.planner?.years??[]){
    if(y.subjectAccents!==undefined&&(!y.subjectAccents||typeof y.subjectAccents!=='object'||Array.isArray(y.subjectAccents)||Object.values(y.subjectAccents).some(c=>!/^#[0-9a-fA-F]{6}$/.test(c))))throw new Error('Colores de curso inválidos.');
  }
  assertExtracurricular(doc);
  assertClassrooms(doc);
  assertTrackingActivities(doc);
  if(!doc.groups.every(g=>(g.itacaRounding===undefined||ITACA_ROUNDING.includes(g.itacaRounding))))throw new Error('Regla general de Nota Ítaca inválida.');
  if(!doc.groups.every(g=>g.itacaAttitudeConditions===undefined||(
    g.itacaAttitudeConditions&&typeof g.itacaAttitudeConditions==='object'&&!Array.isArray(g.itacaAttitudeConditions)&&
    Object.entries(g.itacaAttitudeConditions).every(([periodId,condition])=>
      doc.periods.some(p=>p.id===periodId)&&validItacaAttitudeShape(condition)&&
      categoryAvailableForGroup(doc,g.id,condition.categoryId,periodId))
  )))throw new Error('Condición de actitud de Ítaca inválida.');
  if(!doc.groups.every(g=>g.orthographyRefundable===undefined||typeof g.orthographyRefundable==='boolean'))throw new Error('Regla de devolución por faltas del grupo inválida.');
  if(!doc.students.every(s=>s.itacaRoundingOverrides===undefined||(
    s.itacaRoundingOverrides&&typeof s.itacaRoundingOverrides==='object'&&!Array.isArray(s.itacaRoundingOverrides)&&
    Object.entries(s.itacaRoundingOverrides).every(([periodId,rule])=>doc.periods.some(p=>p.id===periodId)&&ITACA_ROUNDING.includes(rule))
  )))throw new Error('Excepciones individuales de Nota Ítaca inválidas.');
  if(!doc.groups.every(g=>(g.hiddenCategoryIds===undefined||(Array.isArray(g.hiddenCategoryIds)&&new Set(g.hiddenCategoryIds).size===g.hiddenCategoryIds.length&&g.hiddenCategoryIds.every(id=>doc.categories.some(c=>c.id===id)&&!doc.assessments.some(a=>a.groupId===g.id&&a.categoryId===id))))&&typeof g.name==='string'&&typeof g.course==='string'&&(
    validSubject(g.level,g.subject,doc) || (g.level===null&&g.legacyUnclassified===true&&typeof g.subject==='string')
  )))throw new Error('Grupo con curso o asignatura inválidos.');
  if(!doc.settings||!doc.settings.subjectAccents||Object.keys(SUBJECT_COLORS).some(k=>!/^#[0-9A-Fa-f]{6}$/.test(doc.settings.subjectAccents[k]??'')))throw new Error('Colores de asignatura inválidos.');
 const custom=doc.settings.customSubjects||[],hidden=doc.settings.hiddenSubjects||[];
 if(!Array.isArray(custom)||custom.length>100||custom.some(x=>!x||!Object.hasOwn(COURSE_SUBJECTS,x.level)||!validSubjectName(x.subject)||COURSE_SUBJECTS[x.level].subjects.includes(x.subject))||
    new Set(custom.map(x=>subjectKey(x.level,x.subject))).size!==custom.length||
    !Array.isArray(hidden)||hidden.some(x=>!Object.hasOwn(SUBJECT_COLORS,x))||new Set(hidden).size!==hidden.length||
    catalogForNotebook(doc).every(entry=>!entry.subjects.length))throw new Error('Catálogo de materias inválido.');
 const subjectKeys=new Set([...Object.keys(SUBJECT_COLORS),...custom.map(x=>subjectKey(x.level,x.subject))]);
 if(Object.entries(doc.settings.subjectAccents).some(([key,color])=>!subjectKeys.has(key)||!/^#[0-9A-Fa-f]{6}$/.test(color))||
    custom.some(x=>!/^#[0-9A-Fa-f]{6}$/.test(doc.settings.subjectAccents[subjectKey(x.level,x.subject)]??'')))
  throw new Error('Colores de asignatura inválidos.');
  if(doc.settings?.evaluationPastMode!==undefined&&!['auto','all'].includes(doc.settings.evaluationPastMode))throw new Error('Modo de sesiones pasadas inválido.');
  if(!doc.settings || !Number.isInteger(doc.settings.decimals) || doc.settings.decimals<0 || doc.settings.decimals>3 || !['half-up','floor','ceil'].includes(doc.settings.rounding))throw new Error('Configuración de redondeo inválida.');
  const od=doc.settings.orthographyDefaults;
  if(!od||typeof od.enabledForExams!=='boolean'||!validOrthographyConfig({...od,enabled:true}))throw new Error('Preferencias ortográficas inválidas.');
  const has = key => new Set(doc[key].map(x=>x.id));
  const gs = has('groups'), ps = has('periods'), cs = has('categories'), ss=has('students'), as=has('assessments'), rs=has('rubrics');
  if(doc.students.some(x=>!gs.has(x.groupId))) throw new Error('Estudiante sin grupo válido.');
  if(doc.groups.some(g=>g.originGroupLabels!==undefined&&(!Array.isArray(g.originGroupLabels)||g.originGroupLabels.length>2000||g.originGroupLabels.some(x=>!validOriginLabel(x))||new Set(g.originGroupLabels).size!==g.originGroupLabels.length)))throw new Error('Catálogo de procedencias inválido.');
  // Vínculos de identidad opcionales: copias v8 antiguas siguen siendo válidas.
  if(doc.students.some(s=>s.personId!==undefined&&(typeof s.personId!=='string'||!/^[a-f0-9-]{36}$/i.test(s.personId))))
    throw new Error('Identidad compartida de alumno inválida.');
  const identityGroups=new Set();
  for(const s of doc.students.filter(s=>s.personId)){
    const key=s.personId+'|'+s.groupId;
    if(identityGroups.has(key))throw new Error('La misma identidad aparece dos veces en una asignatura.');
    identityGroups.add(key);
  }
  // El cotejo no depende de tildes, puntos de ordinales ni de «Bachillerato/BACH»:
  // la validación debe aceptar las mismas equivalencias que el vinculador.
  const canonicalTutoringName=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .toLocaleLowerCase('es').replace(/bachillerato/g,'bach').replace(/1\.?[º°ª]/g,'1').replace(/2\.?[º°ª]/g,'2')
    .replace(/[^a-z0-9]+/g,' ').trim().replace(/([12])bach/g,'$1 bach').replace(/\s+/g,' ');
  const shared=new Map();
  for(const s of doc.students.filter(s=>s.personId)){
    const g=doc.groups.find(g=>g.id===s.groupId);
    const prev=shared.get(s.personId);
    if(prev&&(prev.course!==g.course||prev.level!==g.level||
      prev.origin&&s.originGroup&&canonicalTutoringName(prev.origin)!==canonicalTutoringName(s.originGroup)))
      throw new Error('Identidad vinculada a cursos o tutorías incompatibles.');
    shared.set(s.personId,{course:g.course,level:g.level,origin:prev?.origin||s.originGroup||''});
  }
  if(doc.tutorships!==undefined){
    if(!Array.isArray(doc.tutorships)||new Set(doc.tutorships.map(t=>t.id)).size!==doc.tutorships.length)
      throw new Error('Tutorías compartidas inválidas.');
    const used=new Set();
    for(const t of doc.tutorships){
      if(!t||typeof t.id!=='string'||typeof t.name!=='string'||!t.name.trim()||
       t.name.length>100||typeof t.course!=='string'||!Array.isArray(t.sources)||!t.sources.length||t.sources.length>80)
        throw new Error('Tutoría compartida incompleta.');
      for(const source of t.sources){
        const g=doc.groups.find(g=>g.id===source?.groupId);
        if(!g||g.course!==t.course||g.level!==t.level||typeof source.originGroup!=='string'||source.originGroup.length>60)
         throw new Error('Procedencia de tutoría incompatible.');
        const key=g.id+'|'+canonicalTutoringName(source.originGroup);
        if(used.has(key))throw new Error('Procedencia vinculada a varias tutorías.');
        used.add(key);
      }
    }
  }
  if(doc.evaluationArchive!==undefined){
    if(!Array.isArray(doc.evaluationArchive)||new Set(doc.evaluationArchive.map(a=>a.event?.id)).size!==doc.evaluationArchive.length||
      doc.evaluationArchive.some(a=>!a?.tutorshipId||!doc.tutorships?.some(t=>t.id===a.tutorshipId)||
        !a.event||a.event.type!=='evaluation'||typeof a.academicYear!=='string'))
       throw new Error('Archivo histórico de convocatorias inválido.');
  }
  if(doc.students.some(student=>{
    if(typeof student.name!=='string'||!student.name.trim())return true; // Un registro histórico podía superar 150 caracteres; no bloquear su lectura.
    if(student.originGroup!==undefined&&(typeof student.originGroup!=='string'||student.originGroup.length>60))return true;
    const hasFirst=student.firstName!==undefined,hasLast=student.lastName!==undefined;
    if(hasFirst!==hasLast)return true;
    if(hasFirst){
      if(typeof student.firstName!=='string'||typeof student.lastName!=='string'||!student.firstName.trim()||!student.lastName.trim()||
        student.firstName!==student.firstName.trim()||student.lastName!==student.lastName.trim()||
        student.firstName.length>80||student.lastName.length>100||
        student.name!==`${student.lastName}, ${student.firstName}`)return true;
    }
    return false;
  }))throw new Error('Identidad o grupo de procedencia de alumno inválidos.');
  if(doc.assessments.some(x=>!gs.has(x.groupId)||!ps.has(x.periodId)||!cs.has(x.categoryId)||!Number.isFinite(x.maxScore)||!(x.maxScore>0)||!Number.isFinite(x.weight)||!(x.weight>0)||x.weight>1000||x.maxScore>1000||!Number.isInteger(x.order)||x.order<0||typeof x.convertToTen!=='boolean'||(x.rubricId!==null&&x.rubricId!==undefined&&(!rs.has(x.rubricId)||x.maxScore!==10||!x.convertToTen)))) throw new Error('Actividad con referencia, escala o ponderación inválida.');
  for(const a of doc.assessments){
    if(a.greekEtymologyBonusEnabled!==undefined&&typeof a.greekEtymologyBonusEnabled!=='boolean')
      throw new Error('Opción de etimología griega inválida.');
    if(a.greekEtymologyBonusEnabled&&!supportsGreekEtymologyBonus(doc,a))
      throw new Error('La bonificación griega solo corresponde a exámenes de Latín 4.º con ortografía.');
    if(a.orthography!==undefined&&a.orthography!==null){
      if(!validOrthographyConfig(a.orthography)||a.orthography.enabled&&(a.rubricId||!a.convertToTen))throw new Error('Configuración de faltas incompatible con la actividad.');
    }
  }
  for(const a of doc.assessments.filter(a=>a.recoveryOf)){
    const original=doc.assessments.find(x=>x.id===a.recoveryOf);
    if(!original || original.recoveryOf || original.groupId!==a.groupId || original.periodId!==a.periodId || original.categoryId!==a.categoryId || !['higher','replace'].includes(a.recoveryMode))throw new Error('Referencia de recuperación inválida.');
    if(doc.assessments.filter(x=>x.recoveryOf===a.recoveryOf).length>1)throw new Error('Solo se admite una recuperación por actividad.');
  }
  if(doc.categories.some(x=>(x.ownerGroupId!==undefined&&!gs.has(x.ownerGroupId))||!Number.isFinite(x.weight)||x.weight<0||x.weight>100||!CATEGORY_RULES.includes(x.rule) || !validBestCount(x.bestCount??2) || !validCategoryColumnColor(x.columnColor))) throw new Error('Categoría inválida.');
  if(doc.assessments.some(a=>!categoryAvailableForGroup(doc,a.groupId,a.categoryId,a.periodId)))throw new Error('Actividad en categoría no disponible para su grupo y evaluación.');
  const profileKeys = new Set();
  for(const profile of doc.gradingProfiles){
    if(!profile || typeof profile.id!=='string' || !gs.has(profile.groupId) || !ps.has(profile.periodId) || !Array.isArray(profile.overrides)) throw new Error('Perfil de evaluación inválido.');
    if(profile.categoryIds!==undefined){
      const allowed=new Set(availableCategories(doc,profile.groupId).map(c=>c.id));
      if(!Array.isArray(profile.categoryIds)||new Set(profile.categoryIds).size!==profile.categoryIds.length||
        profile.categoryIds.some(id=>typeof id!=='string'||!allowed.has(id)))
        throw new Error('Selección de categorías de evaluación inválida.');
    }
    const key=profile.groupId+'|'+profile.periodId;
    if(profileKeys.has(key)) throw new Error('Perfil de evaluación duplicado.');
    profileKeys.add(key);
    const categoriesSeen=new Set();
    for(const o of profile.overrides){
      // Los cuadernos anteriores podían conservar reglas de categorías
      // ocultadas para un grupo. Son ajustes inactivos, no datos corruptos:
      // exigir disponibilidad aquí bloquearía el descifrado de esos cuadernos.
      if(!cs.has(o.categoryId)||
        categoriesSeen.has(o.categoryId)||!Number.isFinite(o.weight)||o.weight<0||o.weight>100||
        !CATEGORY_RULES.includes(o.rule)||!validBestCount(o.bestCount))throw new Error('Regla de periodo inválida.');
      categoriesSeen.add(o.categoryId);
    }
  }
  const individualKeys=new Set();
  for(const rule of doc.individualCategoryRules){
    const student=doc.students.find(s=>s.id===rule.studentId);
    const key=rule.studentId+'|'+rule.categoryId+'|'+rule.periodId;
    if(!student||!ps.has(rule.periodId)||!categoryAvailableForGroup(doc,student.groupId,rule.categoryId,rule.periodId)||
       !INDIVIDUAL_RULES.includes(rule.rule)||individualKeys.has(key))
      throw new Error('Excepción de cálculo individual inválida.');
    individualKeys.add(key);
  }
  const seen = new Set();
  for(const x of doc.grades){
    const assessment=doc.assessments.find(a=>a.id===x.assessmentId);
    const student=doc.students.find(s=>s.id===x.studentId);
    if(!ss.has(x.studentId)||!as.has(x.assessmentId)||!assessment||!student||student.groupId!==assessment.groupId||!Number.isFinite(x.score)||x.score<0||x.score>assessment.maxScore) throw new Error('Calificación inválida o fuera de escala.');
    if(x.greekEtymologyBonus!==undefined&&(
      !Number.isFinite(x.greekEtymologyBonus)||
      x.greekEtymologyBonus<0||x.greekEtymologyBonus>1||
      !assessment.greekEtymologyBonusEnabled&&x.greekEtymologyBonus!==0||
      Math.abs(x.greekEtymologyBonus*100-Math.round(x.greekEtymologyBonus*100))>1e-8||
      x.notSubmitted||x.pendingPlaceholder))
      throw new Error('Bonificación de etimología griega inválida.');
    if(x.notSubmitted!==undefined&&(x.notSubmitted!==true||x.score!==0||x.pendingJustified||x.rubricRatings!==undefined||x.orthographyFaults!==undefined||x.orthographyDelivered!==undefined||x.greekEtymologyBonus!==undefined))throw new Error('Calificación «No presentado» inconsistente.');
    if(x.pendingJustified!==undefined&&x.pendingJustified!==true)throw new Error('Estado de ausencia justificada inválido.');
    if(x.pendingPlaceholder!==undefined&&(!x.pendingJustified||x.pendingPlaceholder!==true||x.score!==0||x.rubricRatings!==undefined||x.orthographyFaults!==undefined||x.orthographyDelivered!==undefined||x.greekEtymologyBonus!==undefined))throw new Error('Ausencia justificada sin nota inconsistente.');
    if(x.pendingWasNotSubmitted!==undefined&&(x.pendingWasNotSubmitted!==true||!x.pendingJustified||!x.pendingPlaceholder||x.notSubmitted||x.score!==0))
      throw new Error('Ausencia justificada con NP anterior inconsistente.');
    if(!x.notSubmitted&&!x.pendingPlaceholder&&assessment.rubricId){const rubric=doc.rubrics.find(r=>r.id===assessment.rubricId);if(!Array.isArray(x.rubricRatings)||x.rubricRatings.length!==rubric.criteria.length||new Set(x.rubricRatings.map(r=>r.criterionId)).size!==rubric.criteria.length||rubric.criteria.some(c=>!x.rubricRatings.some(r=>r.criterionId===c.id&&Number.isFinite(r.score)&&r.score>=0&&r.score<=c.maxScore&&(!c.levels||c.levels.some(l=>l.score===r.score))))||!consistentRubricScore(rubric,x))throw new Error('Calificación de rúbrica inconsistente.');}
    else if(x.rubricRatings!==undefined&&!assessment.rubricId)throw new Error('Calificación de rúbrica sin actividad correspondiente.');
    if(x.orthographyFaults!==undefined&&(!Number.isInteger(x.orthographyFaults)||x.orthographyFaults<0||x.orthographyFaults>1000||assessment.rubricId))throw new Error('Número de faltas inválido.');
    if(x.orthographyDelivered!==undefined&&(typeof x.orthographyDelivered!=='boolean'||assessment.rubricId||x.orthographyDelivered&&(!x.orthographyFaults||!assessment.orthography?.refundable)))throw new Error('Entrega de faltas inválida.');
    const k=x.studentId+'|'+x.assessmentId;
    if(seen.has(k)) throw new Error('Calificación duplicada.');
    seen.add(k);
  }
  // Opcional para poder abrir cuadernos antiguos del mismo schemaVersion=8.
  // Las observaciones son anotaciones, nunca calificaciones ni evidencias.
  if(doc.gradeObservations!==undefined){
    if(!Array.isArray(doc.gradeObservations))throw new Error('Formato de observaciones inválido.');
    const observationPairs=new Set(),observationIds=new Set();
    for(const note of doc.gradeObservations){
      const student=doc.students.find(s=>s.id===note?.studentId);
      const assessment=doc.assessments.find(a=>a.id===note?.assessmentId);
      const key=note?.studentId+'|'+note?.assessmentId;
      if(!student||!assessment||student.groupId!==assessment.groupId||
         typeof note.id!=='string'||!note.id||observationIds.has(note.id)||
         observationPairs.has(key)||typeof note.text!=='string'||!note.text.trim()||
         note.text!==note.text.trim()||note.text.length>1500||
         typeof note.visibleToStudent!=='boolean')
        throw new Error('Observación de calificación inválida o duplicada.');
      observationPairs.add(key);observationIds.add(note.id);
    }
  }
  for(const c of doc.competencies){
    if(c.groupId!==undefined&&!gs.has(c.groupId))throw new Error('Competencia con grupo inexistente.');
    if(c.curriculumKey!==undefined&&(typeof c.curriculumKey!=='string'||c.curriculumKey.length>70))throw new Error('Código competencial inválido.');
    if(!Array.isArray(c.links) || c.links.some(l=>!cs.has(l.categoryId)||!Number.isFinite(l.weight)||l.weight<=0||l.weight>1000)) throw new Error('Vínculo competencial inválido.');
    if(new Set(c.links.map(l=>l.categoryId)).size!==c.links.length) throw new Error('Vínculo competencial duplicado.');
  }
  for(const r of doc.rubrics){if(typeof r.name!=='string'||!r.name.trim())throw new Error('Rúbrica sin nombre.');validateCriteria(r.criteria);}
  const cfgGroups=new Set();
  for(const c of doc.finalConfigs){
    if(!gs.has(c.groupId)||cfgGroups.has(c.groupId)||!['mean','weighted_mean','latest_if_highest'].includes(c.rule)||!Array.isArray(c.excludedPeriodIds)||new Set(c.excludedPeriodIds).size!==c.excludedPeriodIds.length||c.excludedPeriodIds.some(id=>!ps.has(id))||typeof c.weights!=='object'||c.weights===null||Array.isArray(c.weights)||Object.entries(c.weights).some(([k,v])=>!ps.has(k)||!Number.isFinite(v)||v<0||v>1000))throw new Error('Configuración final inválida.');
    cfgGroups.add(c.groupId);
  }
  const overridden=new Set();
  for(const o of doc.finalOverrides){
    const st=doc.students.find(s=>s.id===o.studentId);
    if(!st||!ps.has(o.periodId)||!Number.isFinite(o.score)||o.score<0||o.score>10||overridden.has(o.studentId+'|'+o.periodId))throw new Error('Nota manual de periodo inválida.');
    overridden.add(o.studentId+'|'+o.periodId);
  }
  return true;
}


/** Seguimiento no evaluable. No se guarda en assessments, grades ni categorías. */
export const TRACKING_KINDS=Object.freeze({
  "delivery": {
    "label": "Entrega",
    "yes": "Entregado",
    "no": "No entregado",
    "partial": "Entrega parcial",
    "late": "Entrega tardía"
  },
  "completion": {
    "label": "Realización",
    "yes": "Realizado",
    "no": "No realizado",
    "partial": "Realización parcial"
  },
  "review": {
    "label": "Revisión",
    "yes": "Revisado",
    "no": "No revisado",
    "partial": "Revisión parcial"
  }
});
export function trackingOptions(kind){
  if(!Object.hasOwn(TRACKING_KINDS,kind))throw Error('Tipo de seguimiento inválido.');
  const k=TRACKING_KINDS[kind];
  return [['','Sin registrar'],['yes',k.yes],...(k.late?[['late',k.late]]:[]),['no',k.no],['partial',k.partial],['excused','Justificado']];
}

function validTrackingDate(value){
  if(value==='')return true;
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  const time=Date.parse(value);
  return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===value;
}

export function trackingDefinitions(doc,groupId,periodId){
  return (doc.trackingActivities??[]).filter(a=>a.groupId===groupId&&a.periodId===periodId);
}

export function getTrackingActivity(doc,id){
  const activity=(doc.trackingActivities??[]).find(a=>a.id===id);
  if(!activity)throw Error('Actividad de seguimiento inexistente.');
  return activity;
}

export function trackingStatus(activity,studentId){
  return activity.records.find(r=>r.studentId===studentId)?.status??'';
}

export function trackingLabel(activity,studentId){
  return trackingOptions(activity.kind).find(([key])=>key===trackingStatus(activity,studentId))?.[1]??'Sin registrar';
}

export function studentTracking(doc,groupId,periodId,studentId,presenting=false){
  if(!doc.students.some(s=>s.id===studentId&&s.groupId===groupId))return [];
  return trackingDefinitions(doc,groupId,periodId).filter(a=>!presenting||a.visibleToStudent).map(a=>({
    id:a.id,name:a.name,date:a.date,visibleToStudent:a.visibleToStudent,status:trackingStatus(a,studentId),label:trackingLabel(a,studentId)
  }));
}

function validateTrackingDefinition(doc,activity){
  if(!activity||typeof activity.id!=='string'||!activity.id||!doc.groups.some(g=>g.id===activity.groupId)||!doc.periods.some(p=>p.id===activity.periodId)||
    typeof activity.name!=='string'||!activity.name.trim()||activity.name!==activity.name.trim()||activity.name.length>150||
    !Object.hasOwn(TRACKING_KINDS,activity.kind)||!validTrackingDate(activity.date)||typeof activity.visibleToStudent!=='boolean'||!Array.isArray(activity.records))
    throw Error('Actividad de seguimiento inválida.');
  const ids=new Set(),allowed=new Set(trackingOptions(activity.kind).map(([k])=>k).filter(Boolean));
  if(activity.penalties!==undefined){
    if(!Array.isArray(activity.penalties))throw Error('Formato de penalizaciones inválido.');
    const seen=new Set();
    for(const {assessmentId,status,points} of activity.penalties){
      const key=assessmentId+'|'+status;
      if(seen.has(key)||!allowed.has(status)||!Number.isFinite(points)||points<=0||points>10||
        !doc.assessments.some(a=>a.id===assessmentId&&a.groupId===activity.groupId&&a.periodId===activity.periodId))
        throw Error('Revisa la actividad, el estado y los puntos de la penalización.');
      seen.add(key);
    }
  }
  for(const record of activity.records){
    if(!record||!doc.students.some(s=>s.id===record.studentId&&s.groupId===activity.groupId)||ids.has(record.studentId)||!allowed.has(record.status))
      throw Error('Registro de seguimiento inválido o duplicado.');
    ids.add(record.studentId);
  }
}

export function assertTrackingActivities(doc){
  if(doc.trackingActivities===undefined)return true;
  if(!Array.isArray(doc.trackingActivities))throw Error('Formato de seguimiento inválido.');
  const ids=new Set();
  for(const activity of doc.trackingActivities){
    validateTrackingDefinition(doc,activity);
    if(ids.has(activity.id)||doc.assessments.some(a=>a.id===activity.id))throw Error('Identificador de seguimiento duplicado.');
    ids.add(activity.id);
  }
  return true;
}

export function addTrackingActivity(doc,{name,groupId,periodId,kind='delivery',date='',visibleToStudent=false,penalties=[]}){
  const activity={id:uid(),name:typeof name==='string'?name.trim():name,groupId,periodId,kind,date,visibleToStudent,...(penalties.length?{penalties}:{}),records:[]};
  validateTrackingDefinition(doc,activity);
  (doc.trackingActivities??=[]).push(activity);
  doc.updatedAt=now();
  return activity;
}

export function updateTrackingActivity(doc,id,{name,kind,date,visibleToStudent,penalties}){
  const activity=getTrackingActivity(doc,id);
  const next={...activity,name:name===undefined?activity.name:typeof name==='string'?name.trim():name,
    kind:kind===undefined?activity.kind:kind,date:date===undefined?activity.date:date,
    visibleToStudent:visibleToStudent===undefined?activity.visibleToStudent:visibleToStudent};
  if(next.kind!==activity.kind&&activity.records.length)throw Error('No se puede cambiar el tipo de seguimiento con estados registrados. Crea otra actividad.');
  if(penalties!==undefined)next.penalties=penalties;
  validateTrackingDefinition(doc,next);
  if(JSON.stringify(next)===JSON.stringify(activity))return activity;
  Object.assign(activity,next);doc.updatedAt=now();return activity;
}

export function removeTrackingActivity(doc,id){
  getTrackingActivity(doc,id);
  doc.trackingActivities=doc.trackingActivities.filter(a=>a.id!==id);doc.updatedAt=now();
}

export function setTrackingStatus(doc,activityId,studentId,status){
  const activity=getTrackingActivity(doc,activityId);
  if(!doc.students.some(s=>s.id===studentId&&s.groupId===activity.groupId))throw Error('Alumno ajeno a esta actividad.');
  if(!trackingOptions(activity.kind).some(([key])=>key===status))throw Error('Estado de seguimiento inválido.');
  if(trackingStatus(activity,studentId)===status)return;
  activity.records=activity.records.filter(r=>r.studentId!==studentId);
  if(status)activity.records.push({studentId,status});
  doc.updatedAt=now();
}

export function markTrackingPending(doc,activityId){
  const activity=getTrackingActivity(doc,activityId);
  let count=0;
  for(const student of doc.students.filter(s=>s.groupId===activity.groupId)){
    if(!trackingStatus(activity,student.id)){activity.records.push({studentId:student.id,status:'yes'});count++;}
  }
  if(count)doc.updatedAt=now();return count;
}

export function validateCriteria(criteria){
  if(!Array.isArray(criteria)||!criteria.length||criteria.length>40)throw new Error('La rúbrica requiere entre 1 y 40 criterios.');
  const ids=new Set();
  for(const c of criteria){
    if(typeof c.id!=='string'||!c.id||ids.has(c.id)||typeof c.name!=='string'||!c.name.trim()||!Number.isFinite(c.maxScore)||c.maxScore<=0||c.maxScore>1000||!Number.isFinite(c.weight)||c.weight<=0||c.weight>1000)throw new Error('Criterio de rúbrica inválido.');
    if(c.levels!==undefined){
      if(!Array.isArray(c.levels)||!c.levels.length||c.levels.length>20||new Set(c.levels.map(l=>l.score)).size!==c.levels.length||!c.levels.some(l=>l.score===c.maxScore))throw new Error('Niveles de rúbrica inválidos.');
      for(const l of c.levels){
        if(!Number.isFinite(l.score)||l.score<0||l.score>c.maxScore||typeof l.label!=='string'||!l.label.trim()||l.label.length>100||typeof l.description!=='string'||l.description.length>2000)throw new Error('Descriptor de rúbrica inválido.');
      }
    }
    ids.add(c.id);
  }
}
/** Las calificaciones de cada criterio admiten como máximo dos decimales.
 * Validar SOLO al crear/editar una rúbrica, sin invalidar copias antiguas
 * que el usuario deba poder abrir y revisar antes de corregirlas. */
export function validateRubricInputPrecision(criteria){
  for(const criterion of criteria){
    for(const score of [criterion.maxScore,...(criterion.levels??[]).map(level=>level.score)]){
      if(!Number.isFinite(score)||Math.abs(score*100-Math.round(score*100))>1e-8)
        throw new Error('Los máximos y niveles de puntuación de una rúbrica deben tener como máximo dos decimales.');
    }
  }
}
export function rubricGradeFromRatings(rubric,ratings){
  const maxWeight=Math.max(...rubric.criteria.map(c=>c.weight));
  let sum=0,weight=0;
  for(const criterion of rubric.criteria){
    const scaled=criterion.weight/maxWeight;
    const score=ratings.find(r=>r.criterionId===criterion.id)?.score;
    sum+=((score/criterion.maxScore)*10)*scaled;
    weight+=scaled;
  }
  return Math.min(10,sum/weight);
}

function consistentRubricScore(rubric,grade){
  if(Math.abs(grade.score-rubricGradeFromRatings(rubric,grade.rubricRatings))<=1e-7)return true;
  let sum=0,weight=0;
  for(const criterion of rubric.criteria){
    const rating=grade.rubricRatings.find(r=>r.criterionId===criterion.id);
    sum+=(rating.score/criterion.maxScore)*criterion.weight;
    weight+=criterion.weight;
  }
  return Math.abs(grade.score-(10*sum)/weight)<=1e-7;
}

/** Solo los exámenes numéricos de Latín de 4.º con faltas configuradas
 * pueden activar la bonificación de etimología griega (0 a 1 punto). */
export function supportsGreekEtymologyBonus(doc,assessment){
  const group=doc.groups.find(g=>g.id===assessment?.groupId);
  const category=doc.categories.find(c=>c.id===assessment?.categoryId);
  const normalized=category?.name?.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  return group?.level==='4eso'&&group.subject==='Latín 4.º'&&normalized==='examenes'&&
    !assessment.rubricId&&assessment.convertToTen===true&&assessment.orthography?.enabled===true;
}
export function recordedScore(doc,assessment,grade){
  if(grade.pendingJustified)return null;
  if(grade.notSubmitted)return 0;
  if(!assessment.rubricId)return grade.score;
  const rubric=doc.rubrics.find(r=>r.id===assessment.rubricId);
  return rubricGradeFromRatings(rubric,grade.rubricRatings);
}

const validBestCount=n=>Number.isInteger(n)&&n>=1&&n<=100;
export function migrateNotebook(input){
  if(input?.schemaVersion===SCHEMA_VERSION){
    // Solo cambia el antiguo color PREDETERMINADO de Latín 4.º.
    // Los colores distintos, elegidos por el docente, permanecen intactos.
    const previous=input.settings?.subjectAccents?.['4eso:Latín 4.º'];
    const updateDefault=typeof previous==='string'&&previous.toUpperCase()==='#EAB308';
    if(!input.planner||updateDefault){
      const doc=structuredClone(input);
      if(!doc.planner)doc.planner=createPlanner(doc.groups?.[0]?.course);
      if(updateDefault)doc.settings.subjectAccents['4eso:Latín 4.º']=SUBJECT_COLORS['4eso:Latín 4.º'];
      assertModel(doc);return {doc,migrated:true};
    }
    assertModel(input);return {doc:input,migrated:false};
  }
  if([5,6,7].includes(input?.schemaVersion)){
    const doc=structuredClone(input);
    if(input.schemaVersion===5)doc.settings.orthographyDefaults={...ORTHOGRAPHY_DEFAULTS};
    if(!doc.planner)doc.planner=createPlanner(doc.groups?.[0]?.course);
    doc.schemaVersion=SCHEMA_VERSION;
    doc.individualCategoryRules=[];
    assertModel(doc);
    return {doc,migrated:true};
  }
  if(![1,2,3,4].includes(input?.schemaVersion))throw new Error('Versión de datos incompatible. No se ha modificado el cuaderno.');
  const doc=structuredClone(input);
  if(doc.schemaVersion===1){
    doc.gradingProfiles=[];
    doc.categories.forEach(c=>{c.bestCount=2;});
    doc.assessments.forEach(a=>{a.weight=1;});
  }
  if(doc.schemaVersion===1 || doc.schemaVersion===2){
    // v0.1/v0.2 guardaban en `course` el año escolar. Se preserva íntegro.
    for(const g of doc.groups){
      const level=levelForSubject(g.subject);
      g.level=level;
      if(!level)g.legacyUnclassified=true;
    }
    doc.settings.subjectAccents={...SUBJECT_COLORS};
  }else if(doc.schemaVersion===3){
    // v0.2.1 guarda explícitamente los acentos predeterminados de entonces.
    // No distingue un valor anterior sin personalizar de otro elegido idéntico.
    // Solo se actualizan los valores que coinciden con el antiguo predeterminado.
    const saved=doc.settings.subjectAccents || {};
    doc.settings.subjectAccents=Object.fromEntries(Object.entries(SUBJECT_COLORS).map(([key,latest])=>[
      key,typeof saved[key]==='string' && saved[key].toUpperCase()!==PREVIOUS_SUBJECT_COLORS[key]
        ? saved[key] : latest
    ]));
  }
  doc.rubrics=[];doc.finalConfigs=[];doc.finalOverrides=[];
  doc.assessments.forEach(a=>{a.convertToTen=true;a.rubricId=null;});
  doc.schemaVersion=SCHEMA_VERSION;
  doc.individualCategoryRules=[];
  doc.settings.orthographyDefaults={...ORTHOGRAPHY_DEFAULTS};
  doc.planner=createPlanner(doc.groups?.[0]?.course);
  assertModel(doc);
  return {doc,migrated:true};
}
/** Las categorías antiguas son compartidas. Las nuevas pueden pertenecer a un grupo,
 * y cada grupo puede ocultar una categoría compartida sin modificar otros grupos. */
/** Catálogo compartido del grupo y selección específica de la evaluación.
 * Sin categoryIds, los cuadernos antiguos conservan sus categorías originales.
 * La selección explícita nunca altera ni elimina calificaciones almacenadas. */
export function availableCategories(doc,groupId,periodId=null){
  const hidden=doc.groups.find(g=>g.id===groupId)?.hiddenCategoryIds||[];
  const all=doc.categories.filter(c=>(!c.ownerGroupId||c.ownerGroupId===groupId)&&!hidden.includes(c.id));
  if(periodId===null)return all;
  const enabled=doc.gradingProfiles.find(p=>p.groupId===groupId&&p.periodId===periodId)?.categoryIds;
  return enabled===undefined?all:all.filter(c=>enabled.includes(c.id));
}
export const categoryAvailableForGroup=(doc,groupId,categoryId,periodId=null)=>
  availableCategories(doc,groupId,periodId).some(c=>c.id===categoryId);
export function effectiveCategories(doc,groupId,periodId){
  const profile=doc.gradingProfiles.find(p=>p.groupId===groupId&&p.periodId===periodId);
  return availableCategories(doc,groupId,periodId).map(c=>({...c,...profile?.overrides.find(o=>o.categoryId===c.id)}));
}
/** Un solo perfil por grupo/evaluación, también para la selección de categorías. */
function ensurePeriodProfile(doc,groupId,periodId){
  let profile=doc.gradingProfiles.find(p=>p.groupId===groupId&&p.periodId===periodId);
  if(!profile){profile=mark({id:uid(),groupId,periodId,overrides:[],createdAt:now()});doc.gradingProfiles.push(profile);}
  return profile;
}
/** Ocultar categorías nunca destruye actividades, notas ni referencias docentes. */
export function setPeriodCategoryEnabled(doc,groupId,periodId,categoryId,enabled){
  if(!doc.groups.some(g=>g.id===groupId)||!doc.periods.some(p=>p.id===periodId)||
    !categoryAvailableForGroup(doc,groupId,categoryId)||typeof enabled!=='boolean')
    throw new Error('Categoría, materia o evaluación inválida.');
  const active=availableCategories(doc,groupId,periodId).map(c=>c.id);
  if(active.includes(categoryId)===enabled)return doc;
  if(!enabled){
    if(doc.assessments.some(a=>a.groupId===groupId&&a.periodId===periodId&&a.categoryId===categoryId))
      throw new Error('Esta categoría tiene actividades en esta evaluación. Muévelas o elimínalas antes de retirarla.');
    if(itacaAttitudeCondition(doc,groupId,periodId)?.categoryId===categoryId)
      throw new Error('Esta categoría es requisito de Ítaca en esta evaluación. Desactiva primero la condición.');
    if(doc.individualCategoryRules.some(r=>r.categoryId===categoryId&&r.periodId===periodId&&
      doc.students.some(st=>st.id===r.studentId&&st.groupId===groupId)))
      throw new Error('Esta categoría tiene reglas individuales en la evaluación. Restablécelas antes de retirarla.');
  }
  const profile=ensurePeriodProfile(doc,groupId,periodId);
  profile.categoryIds=enabled
    ?availableCategories(doc,groupId).filter(c=>active.includes(c.id)||c.id===categoryId).map(c=>c.id)
    :active.filter(id=>id!==categoryId);
  // Mantener pesos y reglas de categorías temporalmente retiradas. No
  // computan hasta reactivarse, pero tampoco se pierden sus preferencias.
  profile.updatedAt=doc.updatedAt=now();
  return doc;
}
/** Una nueva categoría se activa únicamente en esta materia y evaluación.
 * Se inmoviliza la selección heredada de las demás evaluaciones del grupo
 * antes de crearla, para que las nuevas categorías no aparezcan allí. */
export function addPeriodCategory(doc,groupId,periodId,name,weight=0){
  if(!doc.groups.some(g=>g.id===groupId)||!doc.periods.some(p=>p.id===periodId))
    throw new Error('Materia o evaluación inexistente.');
  const otherPeriods=doc.periods.filter(p=>p.id!==periodId);
  const snapshots=otherPeriods.map(p=>[p.id,availableCategories(doc,groupId,p.id).map(c=>c.id)]);
  const active=availableCategories(doc,groupId,periodId).map(c=>c.id);
  const category=addCategory(doc,name,weight,'mean',groupId);
  for(const [id,ids] of snapshots){
    const profile=ensurePeriodProfile(doc,groupId,id);
    profile.categoryIds=ids;
    profile.updatedAt=now();
  }
  const profile=ensurePeriodProfile(doc,groupId,periodId);
  profile.categoryIds=[...active,category.id];
  profile.updatedAt=doc.updatedAt=now();
  return category;
}
/** Reglas excepcionales; la ausencia de registro conserva la regla general. */
export function individualCategoryRule(doc,studentId,categoryId,periodId){
  return doc.individualCategoryRules.find(r=>r.studentId===studentId&&r.categoryId===categoryId&&r.periodId===periodId)?.rule??'general';
}
export function setIndividualCategoryRule(doc,studentId,categoryId,periodId,rule){
  const student=doc.students.find(s=>s.id===studentId);
  if(!student||!doc.periods.some(p=>p.id===periodId)||!categoryAvailableForGroup(doc,student.groupId,categoryId,periodId)||
     !['general',...INDIVIDUAL_RULES].includes(rule))throw new Error('Regla individual, alumno, categoría o evaluación inválidos.');
  const index=doc.individualCategoryRules.findIndex(r=>r.studentId===studentId&&r.categoryId===categoryId&&r.periodId===periodId);
  if(rule==='general'){
    if(index<0)return doc;
    doc.individualCategoryRules.splice(index,1);
  }else if(index>=0){
    if(doc.individualCategoryRules[index].rule===rule)return doc;
    doc.individualCategoryRules[index]={...doc.individualCategoryRules[index],rule,updatedAt:now()};
  }else doc.individualCategoryRules.push(mark({id:uid(),studentId,categoryId,periodId,rule,createdAt:now()}));
  doc.updatedAt=now();return doc;
}

export function setPeriodCategory(doc,groupId,periodId,categoryId,patch){
  if(!doc.groups.some(g=>g.id===groupId)||!doc.periods.some(p=>p.id===periodId))throw new Error('Grupo o periodo inexistente.');
  const base=doc.categories.find(c=>c.id===categoryId);
  if(!base||!categoryAvailableForGroup(doc,groupId,categoryId,periodId))throw new Error('Categoría no disponible en esta evaluación.');
  // Los identificadores son inmutables. Un parche de interfaz no puede
  // convertir una regla de un periodo en una regla de otra categoría.
  if(!patch||typeof patch!=='object'||Array.isArray(patch)||Object.keys(patch).some(k=>!['weight','rule','bestCount'].includes(k)))
    throw new Error('Campo de categoría no permitido.');
  const next={categoryId,weight:base.weight,rule:base.rule,bestCount:base.bestCount??2,
    ...(doc.gradingProfiles.find(x=>x.groupId===groupId&&x.periodId===periodId)?.overrides.find(x=>x.categoryId===categoryId)||{}),...patch};
  if(!Number.isFinite(next.weight)||next.weight<0||next.weight>100||!CATEGORY_RULES.includes(next.rule)||!validBestCount(next.bestCount))throw new Error('Regla o porcentaje inválidos.');
  const profile=ensurePeriodProfile(doc,groupId,periodId);
  profile.overrides=profile.overrides.filter(x=>x.categoryId!==categoryId);
  profile.overrides.push(next);
  profile.updatedAt=doc.updatedAt=now();
  return next;
}
export function resetPeriodCategories(doc,groupId,periodId){
  const profile=doc.gradingProfiles.find(x=>x.groupId===groupId&&x.periodId===periodId);
  if(profile){
    if(profile.categoryIds!==undefined){profile.overrides=[];profile.updatedAt=now();}
    else doc.gradingProfiles=doc.gradingProfiles.filter(x=>x!==profile);
    doc.updatedAt=now();
  }
}
/** Copia tanto el conjunto de categorías evaluables como sus ponderaciones.
 * Rechaza cualquier destino donde la copia ocultaría actividades o reglas. */
export function copyPeriodCategories(doc,groupId,sourcePeriodId,targetPeriodId){
  if(sourcePeriodId===targetPeriodId)throw new Error('Selecciona otro periodo.');
  if(!doc.groups.some(g=>g.id===groupId)||!doc.periods.some(p=>p.id===sourcePeriodId)||!doc.periods.some(p=>p.id===targetPeriodId))
    throw new Error('Grupo o periodo de origen o destino inexistente.');
  const source=effectiveCategories(doc,groupId,sourcePeriodId);
  const ids=new Set(source.map(c=>c.id));
  if(doc.assessments.some(a=>a.groupId===groupId&&a.periodId===targetPeriodId&&!ids.has(a.categoryId)))
    throw new Error('La evaluación de destino contiene actividades en categorías que la copia retiraría. Muévelas primero.');
  if(doc.individualCategoryRules.some(r=>r.periodId===targetPeriodId&&!ids.has(r.categoryId)&&
    doc.students.some(s=>s.id===r.studentId&&s.groupId===groupId)))
    throw new Error('La evaluación de destino tiene excepciones individuales en categorías que la copia retiraría.');
  if((itacaAttitudeCondition(doc,groupId,targetPeriodId))&&
      !ids.has(itacaAttitudeCondition(doc,groupId,targetPeriodId).categoryId))
    throw new Error('La evaluación de destino tiene una condición de Ítaca asociada a una categoría que la copia retiraría.');
  const profile=ensurePeriodProfile(doc,groupId,targetPeriodId);
  profile.categoryIds=source.map(c=>c.id);
  profile.overrides=source.map(c=>({categoryId:c.id,weight:c.weight,rule:c.rule,bestCount:c.bestCount??2}));
  profile.updatedAt=doc.updatedAt=now();
  return profile;
}
export function addGroup(doc,name,subject='Latín I',course='2026-2027',level=levelForSubject(subject),weeklyHours=null){
  const n=name.trim(),fixed=levelForSubject(subject);
  if(fixed&&fixed!==level)throw new Error('Curso no compatible: esta asignatura corresponde a '+COURSE_SUBJECTS[fixed].label+'.');
  if(!n||!validSubject(level,subject,doc)||!course?.trim())throw new Error('Introduce grupo, curso y una asignatura compatible.');
  const weekly=weeklyHours===null||weeklyHours===''?null:Number(weeklyHours);
  if(weekly!==null&&(!Number.isInteger(weekly)||weekly<1||weekly>30))
    throw new Error('Las horas semanales deben estar entre 1 y 30.');
  doc.groups.push(mark({id:uid(),name:n,subject,level,course:course.trim(),...(weekly!==null?{weeklyHours:weekly}:{}),createdAt:now()}));doc.updatedAt=now();
  const group=doc.groups.at(-1);
  if(level==='2bach'&&['Latín II','Griego II'].includes(subject))configureSecondBachGroup(doc,group);
  return group;
}
/** Plantilla editable de 2.º Bachillerato; no añade notas ni afecta a otros grupos. */
function configureSecondBachGroup(doc,group){
  if(doc.periods.length===1&&doc.periods[0].name==='1.ª evaluación'){
    addPeriod(doc,'2.ª evaluación');addPeriod(doc,'3.ª evaluación');
  }
  const category=(name)=>doc.categories.find(c=>c.name===name&&!c.ownerGroupId)||addCategory(doc,name,0);
  const exams=category('Exámenes'),attitude=category('Actitud');
  const special=category(group.subject==='Latín II'?'Literatura':'Cultura');
  for(const c of availableCategories(doc,group.id)){
    const weight=c.id===exams.id?60:c.id===special.id?30:c.id===attitude.id?10:0;
    setPeriodCategory(doc,group.id,doc.periods[0].id,c.id,{weight,rule:c.id===exams.id?'weighted_mean':'mean',bestCount:2});
  }
  let rubric=doc.rubrics.find(r=>r.name==='Actitud · 2.º Bachillerato');
  if(!rubric)rubric=createRubric(doc,'Actitud · 2.º Bachillerato',ATTITUDE_2BACH_CRITERIA);
  for(const [name,cat,rubricId] of [
    ['Examen parcial',exams,null],['Examen final',exams,null],
    [group.subject==='Latín II'?'Literatura':'Cultura',special,null],
    ['Actitud',attitude,rubric.id]
  ])addAssessment(doc,{name,groupId:group.id,periodId:doc.periods[0].id,categoryId:cat.id,rubricId,maxScore:10,convertToTen:true,weight:1});
}
export function addPeriod(doc,name){
  if(!name.trim())throw new Error('Introduce un nombre de periodo.');
  const predecessor=[...doc.periods].sort((a,b)=>a.order-b.order).at(-1);
  const selections=predecessor?doc.groups.map(g=>({
    groupId:g.id,
    categoryIds:availableCategories(doc,g.id,predecessor.id).map(c=>c.id),
    overrides:effectiveCategories(doc,g.id,predecessor.id).map(c=>({
      categoryId:c.id,weight:c.weight,rule:c.rule,bestCount:c.bestCount??2
    }))
  })):[];
  doc.periods.push(mark({id:uid(),name:name.trim(),order:doc.periods.length,createdAt:now()})); doc.updatedAt=now();
  const period=doc.periods.at(-1);
  for(const {groupId,categoryIds,overrides} of selections){
    const profile=ensurePeriodProfile(doc,groupId,period.id);
    profile.categoryIds=categoryIds;
    profile.overrides=overrides;
  }
  return period;
}
/** El grupo de procedencia identifica la tutoría/clase, NO el grupo de la asignatura.
 * Mantener name por compatibilidad con cálculos, importaciones y copias anteriores.
 * No se intenta separar automáticamente un nombre histórico desconocido. */
export function studentIdentity(input){
  if(typeof input==='string'){
    const name=input.trim();
    if(!name||name.length>150)throw new Error('Nombre o código de alumno inválido.');
    return {name};
  }
  if(!input||typeof input!=='object'||Array.isArray(input)||
    Object.keys(input).some(key=>!['firstName','lastName','originGroup','name'].includes(key)))
    throw new Error('Datos de alumno inválidos.');
  if(['originGroup','firstName','lastName','name'].some(key=>input[key]!==undefined&&typeof input[key]!=='string'))
    throw new Error('Los campos de alumno deben ser texto.');
  const originGroup=String(input.originGroup??'').trim();
  if(originGroup.length>60)throw new Error('La etiqueta del grupo supera 60 caracteres.');
  const firstName=String(input.firstName??'').trim(),lastName=String(input.lastName??'').trim();
  if(firstName||lastName||Object.hasOwn(input,'firstName')||Object.hasOwn(input,'lastName')){
    if(!firstName||!lastName||firstName.length>80||lastName.length>100||`${lastName}, ${firstName}`.length>150)
      throw new Error('Introduce nombre y apellidos válidos (máximo 150 caracteres en total).');
    return {name:`${lastName}, ${firstName}`,firstName,lastName,originGroup};
  }
  const name=String(input.name??'').trim();
  if(!name||name.length>150)throw new Error('Nombre o código de alumno inválido.');
  return {name,originGroup};
}
export const STUDENT_SORT_MODES=Object.freeze(['surname','firstName','originGroup','manual']);

/** El modo alumno puede ordenar las actividades de cada evaluación sin mover
 * columnas ni cambiar la estructura docente del cuaderno. */
export const STUDENT_ACTIVITY_SORT_MODES=Object.freeze(['category','column','alphabetical','reverse']);
export function sortStudentPeriodActivities(doc,groupId,periodId,mode='category'){
  if(!STUDENT_ACTIVITY_SORT_MODES.includes(mode))throw new Error('Orden de actividades del alumno inválido.');
  const categories=availableCategories(doc,groupId);
  const positions=new Map(categories.map((c,i)=>[c.id,i]));
  const collator=new Intl.Collator('es',{numeric:true,sensitivity:'base'});
  return doc.assessments.filter(a=>a.groupId===groupId&&a.periodId===periodId).sort((a,b)=>{
    if(mode==='category'){
      const left=positions.get(a.categoryId)??Number.MAX_SAFE_INTEGER;
      const right=positions.get(b.categoryId)??Number.MAX_SAFE_INTEGER;
      if(left!==right)return left-right;
    }
    if(mode==='alphabetical'){
      const name=collator.compare(a.name,b.name);
      if(name)return name;
    }
    return (mode==='reverse'?b.order-a.order:a.order-b.order)||
      collator.compare(a.name,b.name)||collator.compare(a.id,b.id);
  });
}

const studentCollator=new Intl.Collator('es',{sensitivity:'base',numeric:true});
/** Orden de presentación: nunca reescribe ni renumera notas/alumnos. */
export function sortStudents(students,mode='surname'){
  if(!STUDENT_SORT_MODES.includes(mode))throw new Error('Modo de ordenación inválido.');
  const ordered=[...students];
  const by=(a,b)=>studentCollator.compare(a,b);
  const surname=s=>s.lastName||s.name||'';
  const given=s=>s.firstName||s.name||'';
  const stable=(a,b)=>(a.order??0)-(b.order??0)||by(a.id,b.id);
  return ordered.sort((a,b)=>{
    if(mode==='manual')return stable(a,b);
    if(mode==='originGroup'){
      const ga=a.originGroup||'',gb=b.originGroup||'';
      if(!ga&&gb)return 1;
      if(ga&&!gb)return -1;
      const diff=by(ga,gb);if(diff)return diff;
    }
    if(mode==='firstName')return by(given(a),given(b))||by(surname(a),surname(b))||stable(a,b);
    return by(surname(a),surname(b))||by(given(a),given(b))||stable(a,b);
  });
}
export function addStudent(doc,groupId,identity){
  if(!doc.groups.some(g=>g.id===groupId))throw new Error('Grupo inexistente.');
  const fields=studentIdentity(identity);
  const student=mark({id:uid(),groupId,...fields,order:doc.students.filter(s=>s.groupId===groupId).length,createdAt:now()});
  doc.students.push(student);doc.updatedAt=now();return student;
}
export function addCategory(doc,name,weight=0,rule='mean',ownerGroupId=null){
  const n=name.trim();if(!n||!Number.isFinite(weight)||weight<0||weight>100||!CATEGORY_RULES.includes(rule)||(ownerGroupId&&!doc.groups.some(g=>g.id===ownerGroupId)))throw new Error('Categoría inválida.');
  if(ownerGroupId&&availableCategories(doc,ownerGroupId).some(c=>c.name.toLocaleLowerCase('es')===n.toLocaleLowerCase('es')))throw new Error('Ya existe una categoría con ese nombre en el grupo.');
  const category=mark({id:uid(),name:n,weight,rule,bestCount:2,...(ownerGroupId?{ownerGroupId}:{}),createdAt:now()});doc.categories.push(category);doc.updatedAt=now();return category;
}
/** Elimina una categoría sólo cuando no afecta a actividades, vínculos o calificaciones. */
export function removeCategory(doc,categoryId){
  const cat=doc.categories.find(c=>c.id===categoryId);
  if(!cat)throw new Error('Categoría inexistente.');
  if(doc.assessments.some(a=>a.categoryId===categoryId))throw new Error('Esta categoría contiene actividades. Muévelas o elimínalas antes de borrar la categoría.');
  if(itacaUsesCategory(doc,categoryId))throw new Error('Esta categoría está vinculada a una condición de Ítaca. Desactívala en la cabecera de Nota Ítaca antes de eliminarla.');
  if(doc.individualCategoryRules.some(r=>r.categoryId===categoryId))throw new Error('Hay excepciones individuales de esta categoría. Restablécelas antes de eliminarla.');
  // Nunca romper silenciosamente las ponderaciones competenciales.
  if(doc.competencies.some(c=>c.links.some(l=>l.categoryId===categoryId)))
    throw new Error('Esta categoría tiene vínculos con competencias. Desvincúlalas antes de eliminarla.');
  doc.categories=doc.categories.filter(c=>c.id!==categoryId);
  doc.groups.forEach(g=>{if(g.hiddenCategoryIds)g.hiddenCategoryIds=g.hiddenCategoryIds.filter(id=>id!==categoryId);});
  doc.gradingProfiles.forEach(p=>{
    p.overrides=p.overrides.filter(o=>o.categoryId!==categoryId);
    if(p.categoryIds)p.categoryIds=p.categoryIds.filter(id=>id!==categoryId);
  });
  doc.competencies.forEach(c=>c.links=c.links.filter(l=>l.categoryId!==categoryId));
  doc.updatedAt=now();
}
/** Retira una categoría únicamente del grupo solicitado. Nunca borra notas de otros grupos. */
export function removeCategoryFromGroup(doc,groupId,categoryId){
  const group=doc.groups.find(g=>g.id===groupId);
  if(!group||!categoryAvailableForGroup(doc,groupId,categoryId))throw new Error('Categoría o grupo inválidos.');
  if(doc.assessments.some(a=>a.groupId===groupId&&a.categoryId===categoryId))throw new Error('Esta categoría tiene actividades en alguna evaluación de este grupo. Muévelas o elimínalas antes.');
  if(itacaUsesCategory(doc,categoryId,groupId))throw new Error('Esta categoría sigue vinculada a una condición de Ítaca de este grupo. Desactívala antes de retirarla.');
  if(doc.individualCategoryRules.some(r=>r.categoryId===categoryId&&doc.students.some(s=>s.id===r.studentId&&s.groupId===groupId)))throw new Error('Hay excepciones individuales: restablécelas antes de retirar la categoría.');
  // Los enlaces de este grupo son configuración docente, aunque todavía
  // no existan notas. Se deben desvincular expresamente antes de retirar.
  if(doc.competencies.some(c=>c.links.some(l=>l.categoryId===categoryId)&&
      (c.groupId===groupId||(c.groupId===undefined&&doc.groups[0]?.id===groupId))))
    throw new Error('La categoría está vinculada a una competencia de este grupo. Desvincúlala antes de retirarla.');
  const category=doc.categories.find(c=>c.id===categoryId);
  // Las categorías compartidas siguen existiendo para los demás grupos,
  // incluso cuando solo tienen ajustes de peso y todavía ninguna actividad.
  if(category.ownerGroupId===groupId){removeCategory(doc,categoryId);return 'deleted';}
  group.hiddenCategoryIds=[...(group.hiddenCategoryIds||[]),categoryId];
  // La ocultación global ya exigía que no hubiera actividades, reglas
  // individuales, competencias ni condiciones de Ítaca. Limpiar también los
  // perfiles de sus períodos para mantener válida la configuración histórica.
  for(const profile of doc.gradingProfiles.filter(p=>p.groupId===groupId)){
    profile.overrides=profile.overrides.filter(o=>o.categoryId!==categoryId);
    if(profile.categoryIds!==undefined)profile.categoryIds=profile.categoryIds.filter(id=>id!==categoryId);
    profile.updatedAt=now();
  }
  group.updatedAt=doc.updatedAt=now();
  return 'hidden';
}
/** Copia estructura, escalas, rúbricas y vínculos de recuperaciones; nunca notas. */
export function copyPeriodAssessments(doc,groupId,sourcePeriodId,targetPeriodIds){
  if(!Array.isArray(targetPeriodIds)||!targetPeriodIds.length||new Set(targetPeriodIds).size!==targetPeriodIds.length)throw new Error('Selecciona evaluaciones distintas.');
  if(!doc.groups.some(g=>g.id===groupId)||!doc.periods.some(p=>p.id===sourcePeriodId))throw new Error('Grupo o evaluación inválidos.');
  const source=doc.assessments.filter(a=>a.groupId===groupId&&a.periodId===sourcePeriodId).sort((a,b)=>a.order-b.order);
  if(!source.length)throw new Error('La evaluación de origen no tiene actividades.');
  for(const targetId of targetPeriodIds){
    if(targetId===sourcePeriodId||!doc.periods.some(p=>p.id===targetId))throw new Error('Evaluación de destino inválida.');
    if(doc.assessments.some(a=>a.groupId===groupId&&a.periodId===targetId))throw new Error('Una evaluación de destino ya contiene actividades. No se ha sobrescrito nada.');
  }
  for(const targetId of targetPeriodIds){
    // Habilitar antes de crear actividades, cuyos IDs de categoría se verifican
    // ahora dentro de la evaluación de destino.
    copyPeriodCategories(doc,groupId,sourcePeriodId,targetId);
    const translated=new Map();
    for(const a of source.filter(a=>!a.recoveryOf)){
      const copy=addAssessment(doc,{name:a.name,groupId,periodId:targetId,categoryId:a.categoryId,maxScore:a.maxScore,weight:a.weight,convertToTen:a.convertToTen,rubricId:a.rubricId,orthography:a.orthography??null,greekEtymologyBonusEnabled:a.greekEtymologyBonusEnabled??false});
      translated.set(a.id,copy.id);
    }
    for(const a of source.filter(a=>a.recoveryOf)){
      const originalId=translated.get(a.recoveryOf);
      if(!originalId)throw new Error('La recuperación carece de actividad original.');
      const copy=addAssessment(doc,{name:a.name,groupId,periodId:targetId,categoryId:a.categoryId,maxScore:a.maxScore,weight:a.weight,convertToTen:a.convertToTen,rubricId:a.rubricId,recoveryOf:originalId,recoveryMode:a.recoveryMode,orthography:a.orthography??null,greekEtymologyBonusEnabled:a.greekEtymologyBonusEnabled??false});
      translated.set(a.id,copy.id);
    }
    // Conservar el orden original aunque las recuperaciones se creen al final.
    for(const [order,a] of source.entries())doc.assessments.find(x=>x.id===translated.get(a.id)).order=order;
  }
}
export function addAssessment(doc,{name,groupId,periodId,categoryId,maxScore=10,weight=1,recoveryOf=null,recoveryMode='higher',convertToTen=true,rubricId=null,orthography=undefined,greekEtymologyBonusEnabled=false}){
  if(!name?.trim()||!doc.groups.some(g=>g.id===groupId)||!doc.periods.some(p=>p.id===periodId)||!categoryAvailableForGroup(doc,groupId,categoryId,periodId)||!Number.isFinite(maxScore)||maxScore<=0||maxScore>1000||!Number.isFinite(weight)||weight<=0||weight>1000)throw new Error('Datos de actividad inválidos.');
  if(typeof convertToTen!=='boolean'||(rubricId!==null&&(!doc.rubrics.some(r=>r.id===rubricId)||maxScore!==10||!convertToTen)))throw new Error('Escala o rúbrica inválida.');
  if(recoveryOf){
    const old=doc.assessments.find(x=>x.id===recoveryOf);
    if(!old||old.recoveryOf||old.groupId!==groupId||old.periodId!==periodId||old.categoryId!==categoryId||!['higher','replace'].includes(recoveryMode)||doc.assessments.some(x=>x.recoveryOf===recoveryOf))throw new Error('No se puede vincular esa recuperación.');
  }
  if(orthography===undefined){
    const category=doc.categories.find(c=>c.id===categoryId);
    const defaults={...ORTHOGRAPHY_DEFAULTS,...doc.settings.orthographyDefaults};
    orthography=category?.name?.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()==='examenes'&&defaults.enabledForExams&&!rubricId&&convertToTen
      ?{enabled:true,penaltyPerFault:defaults.penaltyPerFault,repetitions:defaults.repetitions,refundable:doc.groups.find(g=>g.id===groupId)?.orthographyRefundable??defaults.refundable}:null;
  }
  if(orthography!==null&&(!validOrthographyConfig(orthography)||orthography.enabled&&(rubricId||!convertToTen)))throw new Error('Penalización ortográfica no compatible con esta actividad.');
  if(typeof greekEtymologyBonusEnabled!=='boolean'||greekEtymologyBonusEnabled&&
     !supportsGreekEtymologyBonus(doc,{groupId,categoryId,rubricId,convertToTen,orthography}))
    throw new Error('La bonificación griega solo puede activarse en exámenes de Latín 4.º con ortografía.');
  const order=Math.max(-1,...doc.assessments.filter(x=>x.groupId===groupId&&x.periodId===periodId).map(x=>x.order))+1;
  // La configuración anidada no debe compartir referencia con el llamador ni
  // con una actividad de otro período que haya copiado su estructura.
  const ownOrthography=orthography===null?null:structuredClone(orthography);
  const assessment=mark({id:uid(),name:name.trim(),groupId,periodId,categoryId,maxScore,weight,convertToTen,rubricId,orthography:ownOrthography,...(greekEtymologyBonusEnabled?{greekEtymologyBonusEnabled:true}:{}),order,...(recoveryOf?{recoveryOf,recoveryMode}:{}),createdAt:now()});doc.assessments.push(assessment);doc.updatedAt=now();return assessment;
}
export function updateAssessment(doc,id,patch){
  const a=doc.assessments.find(x=>x.id===id);
  if(!a)throw new Error('Actividad inexistente.');
  if(!patch||typeof patch!=='object'||Array.isArray(patch)||
    Object.keys(patch).some(k=>!['name','maxScore','weight','categoryId','convertToTen','rubricId','orthography','greekEtymologyBonusEnabled'].includes(k)))
    throw new Error('Campo de actividad no permitido.');
  const updated={...a,...patch};
  if(typeof updated.convertToTen!=='boolean'||(updated.rubricId!==null&&(!doc.rubrics.some(r=>r.id===updated.rubricId)||updated.maxScore!==10||!updated.convertToTen)))throw new Error('Escala o rúbrica inválida.');
  if(updated.orthography!==undefined&&updated.orthography!==null&&(!validOrthographyConfig(updated.orthography)||updated.orthography.enabled&&(updated.rubricId||!updated.convertToTen)))throw new Error('Penalización ortográfica no compatible con esta actividad.');
  if(updated.greekEtymologyBonusEnabled!==undefined&&typeof updated.greekEtymologyBonusEnabled!=='boolean'||
     updated.greekEtymologyBonusEnabled&&!supportsGreekEtymologyBonus(doc,updated))
    throw new Error('La bonificación griega solo puede usarse en exámenes de Latín 4.º con ortografía.');
  if(a.greekEtymologyBonusEnabled&&!updated.greekEtymologyBonusEnabled&&
     doc.grades.some(g=>g.assessmentId===id&&(g.greekEtymologyBonus??0)>0))
    throw new Error('Antes de desactivar etimología griega, elimina las bonificaciones asignadas a los alumnos.');
  if(a.rubricId!==updated.rubricId&&doc.grades.some(g=>g.assessmentId===id))throw new Error('No cambies el tipo de actividad con notas registradas.');
  if(itacaUsesAssessment(doc,id)&&(a.rubricId!==updated.rubricId||a.categoryId!==updated.categoryId))throw new Error('Esta actividad es requisito de la Nota Ítaca. Desactiva primero la condición de Actitud antes de cambiar su rúbrica o categoría.');
  // Una devolución ya concedida no puede desaparecer por desactivar la
  // recuperación de faltas; impedir el cambio antes de tocar actividad o agenda.
  if(doc.grades.some(g=>g.assessmentId===id&&g.orthographyDelivered)&&!updated.orthography?.refundable)
    throw new Error('Este examen tiene faltas entregadas. No desactives la devolución ni elimines su configuración sin revisar antes esas calificaciones.');
  if(!updated.name?.trim()||updated.name.length>150||!Number.isFinite(updated.maxScore)||updated.maxScore<=0||updated.maxScore>1000||!Number.isFinite(updated.weight)||updated.weight<=0||updated.weight>1000||!categoryAvailableForGroup(doc,a.groupId,updated.categoryId,a.periodId))throw new Error('Datos de actividad inválidos.');
  if(doc.grades.some(g=>g.assessmentId===id&&g.score>updated.maxScore))throw new Error('Hay calificaciones que superan la nueva nota máxima.');
  if(updated.categoryId!==a.categoryId&&(a.recoveryOf||doc.assessments.some(x=>x.recoveryOf===a.id)))throw new Error('No puedes cambiar la categoría mientras haya una recuperación vinculada.');
  // Si el evento seguía el título de la columna, acompañar el renombrado sin sobrescribir títulos editados a mano.
  doc.planner?.years?.forEach(y=>y.events.filter(e=>e.assessmentId===id&&e.title===a.name).forEach(e=>{e.title=updated.name.trim();}));
  Object.assign(a,{name:updated.name.trim(),maxScore:updated.maxScore,weight:updated.weight,categoryId:updated.categoryId,convertToTen:updated.convertToTen,rubricId:updated.rubricId,orthography:updated.orthography===undefined||updated.orthography===null?null:structuredClone(updated.orthography),greekEtymologyBonusEnabled:updated.greekEtymologyBonusEnabled??false,updatedAt:now()});doc.updatedAt=now();return a;
}
export function moveAssessment(doc,id,direction){
  if(![-1,1].includes(direction))throw new Error('Dirección inválida.');
  const a=doc.assessments.find(x=>x.id===id);
  if(!a)throw new Error('Actividad inexistente.');
  const list=doc.assessments.filter(x=>x.groupId===a.groupId&&x.periodId===a.periodId).sort((x,y)=>x.order-y.order||x.id.localeCompare(y.id));
  const at=list.findIndex(x=>x.id===id),other=list[at+direction];
  if(!other)return;
  const ids=[...list];[ids[at],ids[at+direction]]=[ids[at+direction],ids[at]];
  ids.forEach((x,i)=>{x.order=i;x.updatedAt=now();});doc.updatedAt=now();
}
export function removeAssessment(doc,id){
  if(itacaUsesAssessment(doc,id))throw new Error('La actividad es requisito de una condición de Ítaca. Desactiva primero la condición en la cabecera de Nota Ítaca.');
  if(doc.assessments.some(x=>x.recoveryOf===id))throw new Error('Elimina primero la recuperación vinculada.');
  if(!doc.assessments.some(x=>x.id===id))throw new Error('Actividad inexistente.');
  for(const t of doc.trackingActivities??[])if(t.penalties)t.penalties=t.penalties.filter(r=>r.assessmentId!==id);
  doc.assessments=doc.assessments.filter(x=>x.id!==id);
  doc.grades=doc.grades.filter(x=>x.assessmentId!==id);
  if(doc.gradeObservations)doc.gradeObservations=doc.gradeObservations.filter(x=>x.assessmentId!==id);
  // Conservar la cita del calendario aunque se quite la columna del cuaderno.
  doc.planner?.years?.forEach(y=>y.events.forEach(e=>{if(e.assessmentId===id)e.assessmentId=null;}));
  doc.updatedAt=now();
}
/** Una observación pertenece al alumno y la actividad, independientemente de
 * que exista una nota. Permanece ante cambios de nota, NP, AJ o rúbrica.
 * visibleToStudent=false por defecto impide exposiciones accidentales. */
export function getGradeObservation(doc,studentId,assessmentId){
  return (doc.gradeObservations??[]).find(n=>n.studentId===studentId&&n.assessmentId===assessmentId)??null;
}
export function setGradeObservation(doc,studentId,assessmentId,text,visibleToStudent=false){
  const student=doc.students.find(s=>s.id===studentId);
  const assessment=doc.assessments.find(a=>a.id===assessmentId);
  if(!student||!assessment||student.groupId!==assessment.groupId)
    throw new Error('Alumno o actividad inexistente para la observación.');
  if(typeof text!=='string'||text.length>1500||typeof visibleToStudent!=='boolean')
    throw new Error('La observación debe ser texto de hasta 1500 caracteres.');
  const normalized=text.trim();
  const original=getGradeObservation(doc,studentId,assessmentId);
  if(original?.text===normalized&&original.visibleToStudent===visibleToStudent)return doc;
  if(!original&&!normalized)return doc;
  if(!doc.gradeObservations)doc.gradeObservations=[];
  if(!normalized)doc.gradeObservations=doc.gradeObservations.filter(n=>n!==original);
  else if(original){
    original.text=normalized;original.visibleToStudent=visibleToStudent;original.updatedAt=now();
  }else{
    doc.gradeObservations.push(mark({id:uid(),studentId,assessmentId,text:normalized,visibleToStudent,createdAt:now()}));
  }
  doc.updatedAt=now();return doc;
}

/** Ausencia justificada: omite la actividad de todos los cálculos. Si existía
 * nota, se conserva íntegra en el mismo registro y reaparece al desmarcar AJ.
 * Si no existía nota, se usa un marcador reversible sin calificación real. */
export function setPendingJustified(doc,studentId,assessmentId,enabled){
  const student=doc.students.find(s=>s.id===studentId);
  const assessment=doc.assessments.find(a=>a.id===assessmentId);
  if(!student||!assessment||student.groupId!==assessment.groupId||typeof enabled!=='boolean')throw new Error('Alumno, actividad o estado de ausencia justificada inválidos.');
  const index=doc.grades.findIndex(g=>g.studentId===studentId&&g.assessmentId===assessmentId);
  const previous=doc.grades[index];
  if(enabled){
    if(previous?.pendingJustified)return doc;
    if(previous?.notSubmitted){
      // AJ suspende el cero de NP, pero no debe destruirlo: quitar AJ
      // restaura exactamente el estado NP previo, con su identidad.
      doc.grades[index]=mark({id:previous.id,studentId,assessmentId,score:0,pendingJustified:true,pendingPlaceholder:true,pendingWasNotSubmitted:true,createdAt:previous.createdAt});
    }
    else if(previous){doc.grades[index]=mark({...previous,pendingJustified:true});}
    else doc.grades.push(mark({id:uid(),studentId,assessmentId,score:0,pendingJustified:true,pendingPlaceholder:true,createdAt:now()}));
  }else{
    if(!previous?.pendingJustified)return doc;
    if(previous.pendingPlaceholder){
      if(previous.pendingWasNotSubmitted){
        doc.grades[index]=mark({id:previous.id,studentId,assessmentId,score:0,notSubmitted:true,createdAt:previous.createdAt});
      }else doc.grades.splice(index,1);
    }else{
      const {pendingJustified,pendingPlaceholder,pendingWasNotSubmitted,...unchanged}=previous;
      doc.grades[index]=mark(unchanged);
    }
  }
  doc.updatedAt=now();return doc;
}

/** Registra una ausencia en cualquier actividad, sin valoración ni faltas asociadas. */
export function setNotSubmitted(doc,studentId,assessmentId,enabled){
  const student=doc.students.find(s=>s.id===studentId);
  const assessment=doc.assessments.find(a=>a.id===assessmentId);
  if(!student||!assessment||student.groupId!==assessment.groupId)throw new Error('Alumno o actividad inválidos.');
  if(typeof enabled!=='boolean')throw new Error('Estado «No presentado» inválido.');
  const at=doc.grades.findIndex(g=>g.studentId===studentId&&g.assessmentId===assessmentId);
  const previous=doc.grades[at];
  if(!enabled){
    if(!previous?.notSubmitted)return doc;
    doc.grades.splice(at,1);
  }else{
    if(previous?.notSubmitted)return doc;
    const grade=mark({id:previous?.id??uid(),studentId,assessmentId,score:0,notSubmitted:true,createdAt:previous?.createdAt??now()});
    if(previous)doc.grades[at]=grade;
    else doc.grades.push(grade);
  }
  doc.updatedAt=now();return doc;
}
function numericGrade(previous,fields){
  const {notSubmitted,pendingJustified,pendingPlaceholder,pendingWasNotSubmitted,...grade}=previous;
  return mark({...grade,...fields});
}
export function setGrade(doc,studentId,assessmentId,score){
  const student=doc.students.find(x=>x.id===studentId), assessment=doc.assessments.find(x=>x.id===assessmentId);
  if(!student||!assessment||student.groupId!==assessment.groupId)throw new Error('Alumno o actividad inválidos.');
  if(assessment.rubricId)throw new Error('Evalúa esta actividad mediante su rúbrica.');
  const at=doc.grades.findIndex(x=>x.studentId===studentId&&x.assessmentId===assessmentId);
  if(score === null || score === ''){
    if(at<0)return doc; // Un borrado sin registro no debe escribir ni generar historial.
    doc.grades.splice(at,1); // En sincronización futura se sustituirá por marca de borrado (tombstone).
  }else{
    const val=parseScore(score);
    if(!Number.isFinite(val)||val<0||val>assessment.maxScore)throw new Error(`Introduce una nota entre 0 y ${assessment.maxScore}.`);
    // Una nota idéntica a la conservada bajo AJ NO es un no-op: reintroducirla
    // debe reactivar la evidencia y retirarla del estado pendiente.
    if(at>=0&&!doc.grades[at].notSubmitted&&!doc.grades[at].pendingJustified&&doc.grades[at].score===val)return doc;
    if(at>=0)doc.grades[at]=numericGrade(doc.grades[at],{score:val});
    else doc.grades.push(mark({id:uid(),studentId,assessmentId,score:val,createdAt:now()}));
  }
  doc.updatedAt=now();return doc;
}
/** Cambia de forma atómica la nota original y los metadatos de faltas. */
export function setOrthographyGrade(doc,studentId,assessmentId,{score,faults=0,delivered=false,greekEtymologyBonus=undefined}){
  const student=doc.students.find(s=>s.id===studentId),assessment=doc.assessments.find(a=>a.id===assessmentId);
  if(!student||!assessment||student.groupId!==assessment.groupId||!assessment.orthography?.enabled||assessment.rubricId||!assessment.convertToTen)throw new Error('Este examen no admite penalización ortográfica.');
  const at=doc.grades.findIndex(g=>g.studentId===studentId&&g.assessmentId===assessmentId);
  if(score===null||score===''){
    if(faults!==0&&faults!=='0'||delivered||greekEtymologyBonus!==undefined&&greekEtymologyBonus!==0&&greekEtymologyBonus!=='0'&&greekEtymologyBonus!=='')throw new Error('No se pueden registrar faltas o bonificaciones sin nota original.');
    if(at<0)return doc;
    doc.grades.splice(at,1);
  }else{
    const base=parseScore(score);
    const count=typeof faults==='string'&&/^\d{1,4}$/.test(faults)?Number(faults):faults;
    if(!Number.isFinite(base)||base<0||base>assessment.maxScore)throw new Error(`Introduce una nota entre 0 y ${assessment.maxScore}.`);
    if(!Number.isInteger(count)||count<0||count>1000)throw new Error('Introduce entre 0 y 1000 faltas, sin decimales.');
    if(typeof delivered!=='boolean'||delivered&&(!count||!assessment.orthography.refundable))throw new Error('La entrega no puede marcarse en este examen.');
    const previous=at>=0?doc.grades[at]:{id:uid(),studentId,assessmentId,createdAt:now()};
    const bonus=greekEtymologyBonus===undefined?previous.greekEtymologyBonus??0:
      greekEtymologyBonus===''?0:parseScore(greekEtymologyBonus);
    if(bonus<0||bonus>1||!Number.isFinite(bonus)||bonus>0&&!assessment.greekEtymologyBonusEnabled)
      throw new Error('La bonificación de etimología griega debe estar activada y estar entre 0 y 1.');
    // AJ conserva puntuación y faltas; volver a confirmarlas debe reactivar
    // el cálculo incluso aunque los números no hayan cambiado.
    if(at>=0&&!previous.notSubmitted&&!previous.pendingJustified&&previous.score===base&&(previous.orthographyFaults??0)===count&&!!previous.orthographyDelivered===delivered&&(previous.greekEtymologyBonus??0)===bonus)return doc;
    const grade=numericGrade(previous,{score:base,orthographyFaults:count,orthographyDelivered:delivered,...(assessment.greekEtymologyBonusEnabled?{greekEtymologyBonus:bonus}:{})});
    if(at>=0)doc.grades[at]=grade;else doc.grades.push(grade);
  }
  doc.updatedAt=now();return doc;
}

export function setCategory(doc,id,patch){
  const x=doc.categories.find(c=>c.id===id);if(!x)throw new Error('Categoría inexistente.');
  if(!patch||typeof patch!=='object'||Array.isArray(patch)||Object.keys(patch).some(k=>!['name','weight','rule','bestCount'].includes(k)))
    throw new Error('Campo de categoría no permitido.');
  if('name' in patch&&(typeof patch.name!=='string'||!patch.name.trim()||patch.name.length>150))throw new Error('Nombre de categoría inválido.');
  if('name' in patch&&itacaUsesCategory(doc,id)&&!patch.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().startsWith('actitud'))
    throw new Error('Esta categoría es requisito de Ítaca. Desactiva la condición antes de cambiar su nombre fuera de Actitud.');
  if('weight' in patch && (!Number.isFinite(patch.weight)||patch.weight<0||patch.weight>100))throw new Error('Porcentaje fuera de 0–100.');
  if('rule' in patch && !CATEGORY_RULES.includes(patch.rule))throw new Error('Regla desconocida.');
  if('bestCount' in patch && !validBestCount(patch.bestCount))throw new Error('Número de mejores notas inválido.');
  Object.assign(x,patch,{updatedAt:now()});doc.updatedAt=now();return doc;
}
export function addCompetency(doc,name,groupId=null,curriculumKey=null){
  if(typeof name!=='string'||!name.trim())throw new Error('Introduce una competencia.');
  if(groupId!==null&&!doc.groups.some(g=>g.id===groupId))throw new Error('Grupo de competencia inexistente.');
  if(curriculumKey!==null&&(typeof curriculumKey!=='string'||!/^[-a-z0-9]+:CE[1-9][0-9]*$/i.test(curriculumKey)))throw new Error('Código competencial inválido.');
  if(curriculumKey&&doc.competencies.some(c=>c.groupId===groupId&&c.curriculumKey===curriculumKey))throw new Error('Competencia oficial ya vinculada a este grupo.');
  const c=mark({id:uid(),name:name.trim(),links:[],createdAt:now(),...(groupId?{groupId}:{}),...(curriculumKey?{curriculumKey}:{})});doc.competencies.push(c);doc.updatedAt=now();return c;
}
export function setCompetencyLink(doc,competencyId,categoryId,weight){
  const c=doc.competencies.find(x=>x.id===competencyId);
  if(!c||!doc.categories.some(x=>x.id===categoryId))throw new Error('Referencia competencial inexistente.');
  // Comprobar todos los parámetros ANTES de modificar enlaces existentes.
  if(weight!==null&&(!Number.isFinite(weight)||weight<=0||weight>1000))throw new Error('Peso de competencia inválido.');
  const owner=c.groupId??doc.groups[0]?.id;
  if(weight!==null&&owner&&!categoryAvailableForGroup(doc,owner,categoryId))throw new Error('Categoría no disponible para la competencia de este grupo.');
  c.links=c.links.filter(x=>x.categoryId!==categoryId);
  if(weight!==null)c.links.push({categoryId,weight});
  c.updatedAt=now();doc.updatedAt=now();return c;
}

// Rúbricas portables: el JSON solo contiene definiciones, nunca datos del alumnado.
export function createRubric(doc,name,criteria){
  const n=String(name??'').trim();
  if(!n||n.length>150)throw new Error('Introduce un nombre de rúbrica válido.');
  if(!Array.isArray(criteria))throw new Error('Faltan criterios de rúbrica.');
  const normalized=criteria.map(c=>({id:uid(),name:String(c.name??'').trim(),maxScore:Number(c.maxScore),weight:Number(c.weight??1),...(c.levels?{levels:c.levels.map(l=>({score:Number(l.score),label:String(l.label),description:String(l.description??'')}))}:{})}));
  validateCriteria(normalized);validateRubricInputPrecision(normalized);
  const rubric=mark({id:uid(),name:n,criteria:normalized,createdAt:now()});
  doc.rubrics.push(rubric);doc.updatedAt=now();return rubric;
}
// Editing a rubric is a transaction: preview every affected grade, preserve
// existing criterion IDs, and never manufacture marks for newly added items.
function rubricEditCriteria(old,criteria){
  if(!Array.isArray(criteria))throw new Error('Faltan criterios de rúbrica.');
  const normalized=criteria.map(c=>{
    const previous=old.criteria.find(x=>x.id===c.id);
    // IDs supplied by the editor identify an existing item or a new UUID.
    const id=c.id??uid();
    const item={id,name:String(c.name??'').trim(),maxScore:Number(c.maxScore),weight:Number(c.weight??1),
      ...(c.levels?{levels:c.levels.map(l=>({score:Number(l.score),label:String(l.label??'').trim(),description:String(l.description??'')}))}:{})};
    // Legacy precision is preserved for an unchanged scale, but new scores
    // and altered scales must meet the current two-decimal input contract.
    const previousScores=previous&&[previous.maxScore,...(previous.levels??[]).map(l=>l.score)];
    const scores=[item.maxScore,...(item.levels??[]).map(l=>l.score)];
    if(!previous||JSON.stringify(previousScores)!==JSON.stringify(scores))validateRubricInputPrecision([item]);
    if(item.name.length>150)throw new Error('El nombre del criterio no puede superar 150 caracteres.');
    return item;
  });
  validateCriteria(normalized);return normalized;
}
const rubricRatingFits=(criterion,score)=>Number.isFinite(score)&&score>=0&&score<=criterion.maxScore&&
  (!criterion.levels||criterion.levels.some(l=>l.score===score));
const rubricEditEqual=(a,b)=>Math.abs(a-b)<=1e-12;
const rubricEditShape=criteria=>JSON.stringify(criteria.map(c=>[c.id,c.name,c.maxScore,c.weight,c.levels??null]));
export function planRubricUpdate(doc,id,name,criteria){
  const old=doc.rubrics.find(r=>r.id===id);
  if(!old)throw new Error('Rúbrica inexistente.');
  const n=String(name??'').trim();if(!n||n.length>150)throw new Error('Nombre inválido.');
  const normalized=Array.isArray(criteria)&&rubricEditShape(old.criteria)===rubricEditShape(criteria)?structuredClone(old.criteria):rubricEditCriteria(old,criteria),candidate={id,name:n,criteria:normalized};
  const all=doc.assessments.filter(a=>a.rubricId===id);
  const closed=all.filter(a=>(doc.evaluationClosures??[]).some(c=>c.groupId===a.groupId&&c.periodId===a.periodId));
  const open=all.filter(a=>!closed.includes(a)),openIds=new Set(open.map(a=>a.id));
  const constraints=[];
  for(const group of doc.groups)for(const [periodId,condition] of Object.entries(group.itacaAttitudeConditions??{})){
    if(condition.mode!=='criterion'||!openIds.has(condition.assessmentId))continue;
    const c=normalized.find(c=>c.id===condition.criterionId);
    if(!c||condition.minScore>c.maxScore)throw new Error('Un criterio de esta rúbrica es requisito de Nota Ítaca en '+group.name+'. Cambia primero esa condición de Actitud; no se ha modificado nada.');
    constraints.push([group.id,periodId,condition]);
  }
  const grades=doc.grades.filter(g=>openIds.has(g.assessmentId));
  const rows=grades.filter(g=>!g.notSubmitted&&!g.pendingPlaceholder).map(g=>{
    const previous=Object.fromEntries((g.rubricRatings??[]).map(r=>[r.criterionId,r.score]));
    const retained=normalized.flatMap(c=>rubricRatingFits(c,previous[c.id])?[{criterionId:c.id,score:previous[c.id]}]:[]);
    const complete=retained.length===normalized.length;
    const before=rubricGradeFromRatings(old,g.rubricRatings),after=complete?rubricGradeFromRatings(candidate,retained):null;
    return {id:g.id,studentId:g.studentId,assessmentId:g.assessmentId,pendingJustified:!!g.pendingJustified,
      before,after,retained,required:!complete||!rubricEditEqual(before,after)};
  });
  const criteriaChanged=rubricEditShape(old.criteria)!==rubricEditShape(normalized);
  // Snapshot only the affected academic records. Unrelated notebook edits
  // are allowed, but a stale preview can never overwrite a newer evaluation.
  const signature=JSON.stringify({old,all,grades,closed:closed.map(a=>a.id),constraints});
  return {candidate,rows,openIds:[...openIds],closedIds:closed.map(a=>a.id),
    changed:criteriaChanged||old.name!==n,criteriaChanged,signature};
}
export function updateRubric(doc,id,name,criteria,options={}){
  const plan=planRubricUpdate(doc,id,name,criteria),old=doc.rubrics.find(r=>r.id===id);
  if(options.expected!==undefined&&options.expected!==plan.signature)
    throw new Error('La rúbrica o sus calificaciones han cambiado desde la revisión. Vuelve a abrir el editor.');
  if(!plan.changed)return old;
  const mode=options.mode;
  // Renaming alone is safe without re-evaluating. A criterion edit with
  // existing grades requires explicit approval, even when the score matches.
  if(plan.criteriaChanged&&plan.rows.length&&!['keep','review'].includes(mode))
    throw new Error('Esta rúbrica tiene calificaciones. Revisa cuáles pueden conservarse y cuáles deben reevaluarse.');
  const reviews=options.reviews??{};
  if(!reviews||typeof reviews!=='object'||Array.isArray(reviews))throw new Error('Reevaluaciones inválidas.');
  if(Object.keys(reviews).some(key=>!plan.rows.some(r=>r.id===key)))throw new Error('Reevaluación sin calificación correspondiente.');
  const updates=[];
  for(const row of plan.rows){
    const g=doc.grades.find(g=>g.id===row.id);
    const mustReview=plan.criteriaChanged&&(row.required||mode==='review');
    const provided=Object.hasOwn(reviews,row.id);
    if(mustReview&&!provided)throw new Error('Hay calificaciones que requieren reevaluación antes de guardar la rúbrica.');
    let entries=row.retained,score=g.score;
    if(provided){
      const values=reviews[row.id];
      if(!values||typeof values!=='object'||Array.isArray(values)||Object.keys(values).length!==plan.candidate.criteria.length)
        throw new Error('Completa todos los criterios de la reevaluación.');
      entries=plan.candidate.criteria.map(c=>{
        if(!Object.hasOwn(values,c.id))throw new Error('Completa todos los criterios de la reevaluación.');
        const value=parseScore(values[c.id]);
        if(!rubricRatingFits(c,value))throw new Error('Puntuación de rúbrica fuera de escala.');
        return {criterionId:c.id,score:value};
      });
      score=rubricGradeFromRatings(plan.candidate,entries);
    }else if(row.required){
      // A name-only edit must not change any academic evidence.
      throw new Error('No se puede conservar una calificación incompatible con la nueva rúbrica.');
    }
    const sameRatings=entries.length===g.rubricRatings.length&&entries.every(e=>g.rubricRatings.some(r=>r.criterionId===e.criterionId&&r.score===e.score));
    if(!sameRatings||score!==g.score)updates.push({g,entries,score});
  }
  // All validation has finished. Closed evaluations keep the exact historical
  // rubric and references; a new template version serves editable activities.
  const stamp=now();
  let target=old;
  if(plan.closedIds.length){
    target=mark({id:uid(),name:plan.candidate.name,criteria:plan.candidate.criteria,createdAt:stamp},stamp);
    doc.rubrics.push(target);
    for(const activity of doc.assessments.filter(a=>plan.openIds.includes(a.id))){
      activity.rubricId=target.id;activity.updatedAt=stamp;
    }
  }else Object.assign(old,{name:plan.candidate.name,criteria:plan.candidate.criteria,updatedAt:stamp});
  // Preserve AJ/NP state and grade identity. NP and ungraded AJ are excluded
  // from the review list, not converted into numeric ratings.
  for(const {g,entries,score} of updates)Object.assign(g,{rubricRatings:entries,score,updatedAt:stamp});
  doc.updatedAt=stamp;return target;
}
export function duplicateRubric(doc,id){
  const original=doc.rubrics.find(r=>r.id===id);
  if(!original)throw new Error('Rúbrica inexistente.');
  return createRubric(doc,`Copia de ${original.name}`.slice(0,150),original.criteria.map(({name,maxScore,weight,levels})=>({name,maxScore,weight,...(levels?{levels:levels.map(l=>({...l}))}:{})})));
}
export function setRubricGrade(doc,studentId,assessmentId,ratings){
  const assessment=doc.assessments.find(a=>a.id===assessmentId),student=doc.students.find(s=>s.id===studentId);
  if(!student||!assessment||assessment.groupId!==student.groupId||!assessment.rubricId)throw new Error('Actividad de rúbrica inválida.');
  const rubric=doc.rubrics.find(r=>r.id===assessment.rubricId);
  const idx=doc.grades.findIndex(g=>g.studentId===studentId&&g.assessmentId===assessmentId);
  if(ratings===null){if(idx<0)return;doc.grades.splice(idx,1);doc.updatedAt=now();return;}
  const entries=rubric.criteria.map(c=>({criterionId:c.id,score:ratings&&ratings[c.id]!==''&&ratings[c.id]!==null&&ratings[c.id]!==undefined?parseScore(ratings[c.id]):NaN}));
  if(entries.some((x,i)=>!Number.isFinite(x.score)||x.score<0||x.score>rubric.criteria[i].maxScore||(rubric.criteria[i].levels&&!rubric.criteria[i].levels.some(l=>l.score===x.score))))throw new Error('Puntuación de rúbrica fuera de escala.');
  const score=rubricGradeFromRatings(rubric,entries);
  // Una rúbrica con AJ conserva sus valoraciones, pero reintroducirlas
  // debe quitar AJ para volver a contar la nota aunque sean idénticas.
  if(idx>=0&&!doc.grades[idx].pendingJustified&&Math.abs(doc.grades[idx].score-score)<1e-12&&
     Array.isArray(doc.grades[idx].rubricRatings)&&doc.grades[idx].rubricRatings.length===entries.length&&
     entries.every(entry=>doc.grades[idx].rubricRatings.some(r=>r.criterionId===entry.criterionId&&r.score===entry.score)))return score;
  if(idx>=0)doc.grades[idx]=numericGrade(doc.grades[idx],{score,rubricRatings:entries});
  else doc.grades.push(mark({id:uid(),studentId,assessmentId,score,rubricRatings:entries,createdAt:now()}));
  doc.updatedAt=now();return score;
}
export function setFinalConfig(doc,groupId,patch){
  if(!doc.groups.some(g=>g.id===groupId))throw new Error('Grupo inexistente.');
  const current=doc.finalConfigs.find(c=>c.groupId===groupId);
  const proposed=current??{id:uid(),groupId,rule:'mean',weights:{},excludedPeriodIds:[],createdAt:now()};
  const next={...proposed,...patch,weights:{...proposed.weights,...(patch.weights||{})}};
  if(!['mean','weighted_mean','latest_if_highest'].includes(next.rule)||!Array.isArray(next.excludedPeriodIds)||new Set(next.excludedPeriodIds).size!==next.excludedPeriodIds.length||next.excludedPeriodIds.some(id=>!doc.periods.some(p=>p.id===id))||Object.entries(next.weights).some(([periodId,weight])=>!doc.periods.some(p=>p.id===periodId)||!Number.isFinite(weight)||weight<0||weight>1000))throw new Error('Regla de evaluación final inválida.');
  // Evitar registros fantasma si el cambio era inválido.
  const c=current??mark(proposed);if(!current)doc.finalConfigs.push(c);
  // Copiar los arrays de configuración; un selector o utilidad externa no
  // puede mutar después la evaluación final sin pasar por una transacción.
  Object.assign(c,{rule:next.rule,weights:next.weights,excludedPeriodIds:[...next.excludedPeriodIds],updatedAt:now()});doc.updatedAt=now();return c;
}
export function setFinalOverride(doc,studentId,periodId,score){
  if(!doc.students.some(s=>s.id===studentId)||!doc.periods.some(p=>p.id===periodId))throw new Error('Alumno o periodo inexistente.');
  const index=doc.finalOverrides.findIndex(x=>x.studentId===studentId&&x.periodId===periodId);
  if(score===null||score===''){if(index<0)return;doc.finalOverrides.splice(index,1);}
  else{
    const value=parseScore(score);if(!Number.isFinite(value)||value<0||value>10)throw new Error('La nota manual debe estar entre 0 y 10.');
    if(index>=0&&doc.finalOverrides[index].score===value)return;
    if(index>=0)doc.finalOverrides[index]=mark({...doc.finalOverrides[index],score:value});
    else doc.finalOverrides.push(mark({id:uid(),studentId,periodId,score:value,createdAt:now()}));
  }
  doc.updatedAt=now();
}


// Ediciones de gestión: no cambian IDs ni referencias a calificaciones.
/** Edición de identidad: preserva ID, notas, curso y excepciones individuales. */
export function updateStudentIdentity(doc,studentId,identity){
  const student=doc.students.find(s=>s.id===studentId);
  if(!student)throw new Error('Alumno inexistente.');
  const fields=studentIdentity(identity);
  if('firstName' in fields){student.firstName=fields.firstName;student.lastName=fields.lastName;}
  else{delete student.firstName;delete student.lastName;}
  student.name=fields.name;
  if('originGroup' in fields)student.originGroup=fields.originGroup;
  student.updatedAt=doc.updatedAt=now();return student;
}
export function renameStudent(doc,studentId,name){
  return updateStudentIdentity(doc,studentId,name);
}
export function moveStudent(doc,studentId,direction){
  if(![-1,1].includes(direction))throw new Error('Dirección inválida.');
  const student=doc.students.find(s=>s.id===studentId);
  if(!student)throw new Error('Alumno inexistente.');
  const list=doc.students.filter(s=>s.groupId===student.groupId).sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id));
  const index=list.findIndex(s=>s.id===studentId);
  if(!list[index+direction])return;
  [list[index],list[index+direction]]=[list[index+direction],list[index]];
  list.forEach((s,i)=>{s.order=i;s.updatedAt=now();});doc.updatedAt=now();
}
export function removeStudent(doc,studentId){
  if(!doc.students.some(s=>s.id===studentId))throw new Error('Alumno inexistente.');
  doc.grades=doc.grades.filter(g=>g.studentId!==studentId);
  if(doc.gradeObservations)doc.gradeObservations=doc.gradeObservations.filter(g=>g.studentId!==studentId);
  for(const activity of doc.trackingActivities??[])activity.records=activity.records.filter(r=>r.studentId!==studentId);
  doc.finalOverrides=doc.finalOverrides.filter(o=>o.studentId!==studentId);
  doc.individualCategoryRules=doc.individualCategoryRules.filter(o=>o.studentId!==studentId);
  const groupId=doc.students.find(s=>s.id===studentId).groupId;
  for(const activity of extracurricularActivities(doc))delete activity.answers[studentId];
  forgetClassroomStudent(doc,studentId);
  doc.students=doc.students.filter(s=>s.id!==studentId);
  doc.students.filter(s=>s.groupId===groupId).sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id)).forEach((s,i)=>{if(s.order!==i){s.order=i;s.updatedAt=now();}});
  doc.updatedAt=now();
}
/** Límite por grupo optativo, separado entre horario ordinario y verano.
 * Rechazar reducciones que dejarían el horario existente inconsistente. */
export function setGroupWeeklyHours(doc,groupId,value){
 const group=doc.groups.find(g=>g.id===groupId);
 if(!group)throw new Error('Grupo inexistente.');
 const hours=value===null||value===undefined||value===''?null:Number(value);
 if(hours!==null&&(!Number.isInteger(hours)||hours<1||hours>30))
  throw new Error('Indica entre 1 y 30 horas semanales o deja el campo vacío.');
 if(hours!==null&&doc.planner?.years.some(y=>['regular','summer'].some(mode=>
   weeklySlotCount(y,groupId,mode)>hours)))
  throw new Error('El horario ya tiene más sesiones que el nuevo límite. Revisa antes las clases asignadas.');
 if(hours===null)delete group.weeklyHours;else group.weeklyHours=hours;
 group.updatedAt=doc.updatedAt=now();return group;
}
/** Asignar la tutoría de procedencia a varios alumnos sin moverlos ni tocar notas. */
const validOriginLabel=value=>typeof value==='string'&&value.length>0&&value.length<=60&&value===value.trim()&&!/[<>\x00-\x1f]/.test(value);
/** Los grupos de procedencia se comparten por nivel y curso escolar, no por asignatura.
 * Los rótulos históricos se leen sin migrarlos ni deducir nuevas identidades. */
export function originGroupOptions(doc,groupId){
 const group=doc.groups.find(g=>g.id===groupId);if(!group)return [];
 const ids=new Set(doc.groups.filter(g=>g.id===groupId||(group.level&&g.level===group.level&&g.course===group.course)).map(g=>g.id));
 const values=new Set();
 for(const g of doc.groups)if(ids.has(g.id))for(const label of g.originGroupLabels||[])if(label)values.add(label);
 for(const s of doc.students)if(ids.has(s.groupId)&&s.originGroup)values.add(s.originGroup);
 for(const t of doc.tutorships||[])for(const source of t.sources||[])if(ids.has(source.groupId)&&source.originGroup)values.add(source.originGroup);
 return [...values].sort((a,b)=>a.localeCompare(b,'es',{numeric:true,sensitivity:'base'})||a.localeCompare(b,'es'));
}
/** Cambiar únicamente procedencia. Si la ficha está vinculada, el llamador debe
 * confirmar explícitamente la actualización de las otras fichas de esa persona. */
export function assignStudentOriginGroup(doc,studentId,label,{linked=false}={}){
 const student=doc.students.find(s=>s.id===studentId);
 if(!student||typeof label!=='string')throw Error('Alumno o procedencia inválidos.');
 const value=label.trim();
 if(value&&!validOriginLabel(value))throw Error('Nombre del subgrupo inválido (máximo 60 caracteres).');
 const related=student.personId?doc.students.filter(s=>s.personId===student.personId&&s.id!==student.id):[];
 if(related.length&&!linked&&[student,...related].some(s=>(s.originGroup||'')!==value))
  throw Error('Confirma el cambio de procedencia en las fichas vinculadas.');
 const targets=[student,...(linked?related:[])],stamp=now();
 // Conservar los nombres ya configurados, incluso si el último alumno cambia de etiqueta.
 const additions=new Map();
 for(const s of targets){
  const g=doc.groups.find(g=>g.id===s.groupId);
  if(!g)throw Error('Grupo inexistente.');
  const labels=new Set(additions.get(g.id)||g.originGroupLabels||[]);
  if(validOriginLabel(s.originGroup))labels.add(s.originGroup);
  if(value)labels.add(value);
  if(labels.size>2000)throw Error('Demasiados grupos de procedencia.');
  additions.set(g.id,[...labels]);
 }
 let changed=false;
 for(const g of doc.groups)if(additions.has(g.id)){
  const labels=additions.get(g.id);
  if(JSON.stringify(labels)!==JSON.stringify(g.originGroupLabels||[])){g.originGroupLabels=labels;g.updatedAt=stamp;changed=true;}
 }
 for(const s of targets)if((s.originGroup||'')!==value){s.originGroup=value;s.updatedAt=stamp;changed=true;}
 if(changed)doc.updatedAt=stamp;
 return student;
}
export function setStudentOriginGroups(doc,groupId,assignments){
 if(!doc.groups.some(g=>g.id===groupId)||!Array.isArray(assignments)||assignments.length>2000)
  throw new Error('Grupo o listado de procedencias inválidos.');
 const ids=new Set();
 const entries=assignments.map(a=>{
  const student=doc.students.find(s=>s.id===a?.studentId&&s.groupId===groupId);
  if(!student||ids.has(student.id)||typeof a.originGroup!=='string')
    throw new Error('Alumno o grupo de procedencia inválido.');
  const origin=a.originGroup.trim();
  if(origin.length>60||/[<>\x00-\x1f]/.test(origin))
    throw new Error('Nombre del subgrupo inválido (máximo 60 caracteres).');
  ids.add(student.id);return {student,origin};
 });
 const time=now();let changed=false;
 for(const {student,origin} of entries){
  if((student.originGroup||'')===origin)continue;
  student.originGroup=origin;student.updatedAt=time;changed=true;
 }
 if(changed)doc.updatedAt=time;
 return doc;
}
export function updateGroupInfo(doc,groupId,name,course){
  const group=doc.groups.find(g=>g.id===groupId);
  const n=String(name??'').trim(),c=String(course??'').trim();
  if(!group||!n||n.length>150||!c||c.length>40)throw new Error('Nombre o curso escolar inválidos.');
  group.name=n;group.course=c;group.updatedAt=doc.updatedAt=now();return group;
}
export function renamePeriod(doc,periodId,name){
  const period=doc.periods.find(p=>p.id===periodId);
  const value=String(name??'').trim();
  if(!period||!value||value.length>150)throw new Error('Periodo inválido.');
  period.name=value;period.updatedAt=doc.updatedAt=now();return period;
}
export function movePeriod(doc,periodId,direction){
  if(![-1,1].includes(direction))throw new Error('Dirección inválida.');
  const p=doc.periods.find(p=>p.id===periodId);if(!p)throw new Error('Periodo inexistente.');
  const list=[...doc.periods].sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id));
  const index=list.findIndex(x=>x.id===periodId);
  if(!list[index+direction])return;
  [list[index],list[index+direction]]=[list[index+direction],list[index]];
  list.forEach((x,i)=>{x.order=i;x.updatedAt=now();});doc.updatedAt=now();
}

export function removePeriod(doc,periodId){
  if(!doc.periods.some(p=>p.id===periodId))throw new Error('Periodo inexistente.');
  if(doc.periods.length===1)throw new Error('El cuaderno debe conservar al menos un periodo.');

  const assessmentIds=new Set(doc.assessments.filter(a=>a.periodId===periodId).map(a=>a.id));
  doc.assessments=doc.assessments.filter(a=>!assessmentIds.has(a.id));
  doc.grades=doc.grades.filter(g=>!assessmentIds.has(g.assessmentId));
  if(doc.gradeObservations)doc.gradeObservations=doc.gradeObservations.filter(n=>!assessmentIds.has(n.assessmentId));
  if(doc.trackingActivities)doc.trackingActivities=doc.trackingActivities.filter(a=>a.periodId!==periodId);
  doc.gradingProfiles=doc.gradingProfiles.filter(p=>p.periodId!==periodId);
  doc.individualCategoryRules=doc.individualCategoryRules.filter(r=>r.periodId!==periodId);
  doc.finalOverrides=doc.finalOverrides.filter(o=>o.periodId!==periodId);

  const stamp=now();
  for(const config of doc.finalConfigs){
    if(!Object.hasOwn(config.weights,periodId)&&!config.excludedPeriodIds.includes(periodId))continue;
    delete config.weights[periodId];
    config.excludedPeriodIds=config.excludedPeriodIds.filter(id=>id!==periodId);
    config.updatedAt=stamp;
  }
  for(const student of doc.students){
    if(!Object.hasOwn(student.itacaRoundingOverrides??{},periodId))continue;
    delete student.itacaRoundingOverrides[periodId];
    if(!Object.keys(student.itacaRoundingOverrides).length)delete student.itacaRoundingOverrides;
    student.updatedAt=stamp;
  }
  for(const group of doc.groups){
    if(group.examWeeks?.some(w=>w.periodId===periodId)){
      group.examWeeks=group.examWeeks.filter(w=>w.periodId!==periodId);
      if(!group.examWeeks.length)delete group.examWeeks;
      group.updatedAt=stamp;
    }
    if(!Object.hasOwn(group.itacaAttitudeConditions??{},periodId))continue;
    delete group.itacaAttitudeConditions[periodId];
    if(!Object.keys(group.itacaAttitudeConditions).length)delete group.itacaAttitudeConditions;
    group.updatedAt=stamp;
  }
  for(const year of doc.planner?.years??[]){
    year.events=year.events.filter(e=>e.periodId!==periodId);
    // Igual que al eliminar una actividad: conservar el examen en la agenda.
    for(const event of year.events)if(assessmentIds.has(event.assessmentId))event.assessmentId=null;
  }
  doc.periods=doc.periods.filter(p=>p.id!==periodId).sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id));
  doc.periods.forEach((p,order)=>{
    if(p.order!==order)Object.assign(p,{order,updatedAt:stamp});
  });
  doc.updatedAt=stamp;
}


/** Cambio de curso: copiar exclusivamente definiciones docentes. El documento
 * original se sustituye solo tras validar la copia completa. No se copian
 * alumnos, notas, observaciones, vínculos personales ni eventos fechados. */
export const ACADEMIC_ROLLOVER_OPTIONS=Object.freeze([
  ['groups','Asignaturas y estructura de grupos'],
  ['categories','Categorías, porcentajes y reglas de cálculo'],
  ['competencies','Competencias y sus vinculaciones'],
  ['rubrics','Rúbricas de evaluación'],
  ['itaca','Condiciones de redondeo de Ítaca'],
  ['activities','Estructura de las actividades'],
  ['final','Configuración de la evaluación final'],
  ['schedule','Horario semanal'],
  ['visual','Preferencias visuales (colores de materias, categorías y horario)']
].map(Object.freeze));

export function academicCourseNames(doc){
  return [...new Set([...(doc.planner?.years??[]).map(y=>y.name),...doc.groups.map(g=>g.course)])]
    .sort((a,b)=>b.localeCompare(a,'es'));
}
export function academicSubjectAccent(doc,course,level,subject){
  const key=subjectKey(level,subject),year=doc.planner?.years.find(y=>y.name===course);
  return year?.subjectAccents?.[key]??doc.settings.subjectAccents[key]??defaultSubjectAccent(level,subject);
}
export function setAcademicSubjectAccent(doc,course,level,subject,color){
  const year=doc.planner?.years.find(y=>y.name===course);
  if(!year?.subjectAccents)return setSubjectAccent(doc,level,subject,color);
  if(!validSubject(level,subject,doc)||!/^#[0-9a-fA-F]{6}$/.test(color))throw new Error('Color o materia inválidos.');
  year.subjectAccents[subjectKey(level,subject)]=color.toUpperCase();
  doc.updatedAt=now();
}

export function rolloverAcademicYear(doc,{sourceCourse,name,start,end,options}){
  if(!options||ACADEMIC_ROLLOVER_OPTIONS.some(([k])=>typeof options[k]!=='boolean'))throw new Error('Selecciona las opciones de traslado.');
  const dest=String(name??'').trim();
  const match=/^(\d{4})-(\d{4})$/.exec(dest);
  if(!match||Number(match[2])!==Number(match[1])+1)throw new Error('Usa un curso académico consecutivo, por ejemplo 2027-2028.');
  if(typeof start!=='string'||typeof end!=='string'||!start.startsWith(match[1]+'-')||!end.startsWith(match[2]+'-'))throw new Error('Las fechas deben corresponder al nuevo curso académico.');
  if(!academicCourseNames(doc).includes(sourceCourse))throw new Error('Curso de origen inexistente.');
  if(academicCourseNames(doc).includes(dest))throw new Error('El curso de destino ya existe. No se ha sobrescrito nada.');
  if(!options.groups&&['categories','competencies','itaca','activities','final'].some(k=>options[k]))throw new Error('Para trasladar ajustes de grupo, marca también la estructura de grupos.');
  if(!options.categories&&['competencies','itaca','activities'].some(k=>options[k]))throw new Error('Las competencias, las actividades y las condiciones de Ítaca requieren trasladar las categorías.');

  const next=structuredClone(doc),sourceYear=next.planner?.years.find(y=>y.name===sourceCourse);
  const oldGroups=next.groups.filter(g=>g.course===sourceCourse);
  const oldActivities=next.assessments.filter(a=>oldGroups.some(g=>g.id===a.groupId));
  if(options.schedule&&!sourceYear)throw new Error('El curso de origen no tiene calendario; desmarca el horario.');
  if(options.activities&&!options.rubrics&&oldActivities.some(a=>a.rubricId))throw new Error('Hay actividades con rúbrica: marca también el traslado de rúbricas o desmarca las actividades.');
  if(options.itaca&&oldGroups.some(g=>Object.values(g.itacaAttitudeConditions||{}).some(c=>c.mode==='criterion'))&&(!options.activities||!options.rubrics))throw new Error('La condición de Ítaca por criterio requiere copiar las actividades y sus rúbricas.');
  const stamp=now(),fresh=fields=>mark({...fields,id:uid(),createdAt:stamp},stamp);
  const groupMap=new Map(),rubricMap=new Map(),criterionMap=new Map(),assessmentMap=new Map();
  const oldGlobalCategoryIds=next.categories.filter(c=>!c.ownerGroupId).map(c=>c.id);
  // Las rúbricas que se utilizan en el origen se duplican con criterios nuevos.
  // Las plantillas de biblioteca sin actividad siguen disponibles globalmente.
  if(options.rubrics){
    const used=new Set(oldActivities.map(a=>a.rubricId).filter(Boolean));
    for(const r of next.rubrics.filter(r=>used.has(r.id))){
      const criteria=r.criteria.map(c=>{
        const id=uid();criterionMap.set(r.id+'|'+c.id,id);
        return {id,name:c.name,maxScore:c.maxScore,weight:c.weight,...(c.levels?{levels:structuredClone(c.levels)}:{})};
      });
      const copy=fresh({name:(r.name.slice(0,138)+' · '+dest).slice(0,150),criteria});
      rubricMap.set(r.id,copy.id);next.rubrics.push(copy);
    }
  }
  if(options.groups)for(const old of oldGroups){
    // Lista positiva: no copiar procedencias, excepciones individuales ni
    // campos desconocidos que puedan incorporar datos personales en el futuro.
    const group=fresh({name:old.name,course:dest,level:old.level,subject:old.subject,
      ...(old.legacyUnclassified===true?{legacyUnclassified:true}:{}),
      ...(old.weeklyHours!==undefined?{weeklyHours:old.weeklyHours}:{}),
      ...(options.categories&&old.orthographyRefundable!==undefined?{orthographyRefundable:old.orthographyRefundable}:{}),
      ...(options.itaca&&old.itacaRounding!==undefined?{itacaRounding:old.itacaRounding}:{}),
      ...(options.categories?{hiddenCategoryIds:[...oldGlobalCategoryIds]}:{})});
    next.groups.push(group);groupMap.set(old.id,group.id);
    const categoryMap=new Map();
    if(options.categories){
      for(const c of availableCategories(doc,old.id)){
        const copy=fresh({name:c.name,weight:c.weight,rule:c.rule,bestCount:c.bestCount??2,ownerGroupId:group.id,
          ...(options.visual&&c.columnColor?{columnColor:c.columnColor}:{})});
        next.categories.push(copy);categoryMap.set(c.id,copy.id);
      }
      for(const p of doc.periods){
        const effective=effectiveCategories(doc,old.id,p.id);
        next.gradingProfiles.push(fresh({groupId:group.id,periodId:p.id,
          categoryIds:effective.map(c=>categoryMap.get(c.id)),
          overrides:effective.map(c=>({categoryId:categoryMap.get(c.id),weight:c.weight,rule:c.rule,bestCount:c.bestCount??2}))}));
      }
    }
    if(options.competencies){
      for(const c of doc.competencies.filter(c=>c.groupId===old.id||(c.groupId===undefined&&doc.groups[0]?.id===old.id))){
        next.competencies.push(fresh({groupId:group.id,name:c.name,...(c.curriculumKey!==undefined?{curriculumKey:c.curriculumKey}:{}),
          links:c.links.filter(l=>categoryMap.has(l.categoryId)).map(l=>({categoryId:categoryMap.get(l.categoryId),weight:l.weight}))}));
      }
    }
    if(options.activities){
      const activities=oldActivities.filter(a=>a.groupId===old.id);
      for(const a of activities)assessmentMap.set(a.id,uid());
      for(const a of activities){
        const copy={...fresh({name:a.name,groupId:group.id,periodId:a.periodId,categoryId:categoryMap.get(a.categoryId),
          maxScore:a.maxScore,weight:a.weight,convertToTen:a.convertToTen,order:a.order,
          rubricId:a.rubricId?rubricMap.get(a.rubricId):null,
          ...(a.orthography!==undefined?{orthography:structuredClone(a.orthography)}:{}),
          ...(a.greekEtymologyBonusEnabled?{greekEtymologyBonusEnabled:true}:{}),
          ...(a.recoveryOf?{recoveryOf:assessmentMap.get(a.recoveryOf),recoveryMode:a.recoveryMode}:{})}),id:assessmentMap.get(a.id)};
        next.assessments.push(copy);
      }
    }
    if(options.itaca)for(const [periodId,c] of Object.entries(old.itacaAttitudeConditions||{})){
      const condition={mode:c.mode,categoryId:categoryMap.get(c.categoryId),minScore:c.minScore};
      if(c.mode==='criterion'){
        const source=oldActivities.find(a=>a.id===c.assessmentId);
        condition.assessmentId=assessmentMap.get(c.assessmentId);
        condition.criterionId=criterionMap.get(source?.rubricId+'|'+c.criterionId);
      }
      setItacaAttitudeCondition(next,group.id,periodId,condition);
    }
    if(options.final){
      const c=doc.finalConfigs.find(c=>c.groupId===old.id);
      if(c)next.finalConfigs.push(fresh({groupId:group.id,rule:c.rule,weights:structuredClone(c.weights),excludedPeriodIds:[...c.excludedPeriodIds]}));
    }
  }
  const year=addAcademicYear(next,{name:dest,start,end,copyFrom:options.schedule?sourceYear.id:null});
  if(options.schedule){
    // El método genérico relaciona por nombre; aquí usar exclusivamente IDs
    // para evitar asociaciones incorrectas entre grupos homónimos.
    year.slots=sourceYear.slots.map(s=>{
      const old=doc.groups.find(g=>g.id===s.groupId),groupId=groupMap.get(s.groupId)||null;
      return {id:uid(),day:s.day,start:s.start,end:s.end,type:s.type,groupId,
        label:groupId?'':(s.label||[old?.subject,old?.name].filter(Boolean).join(' · ')),room:s.room??'',
        ...(s.scheduleMode?{scheduleMode:s.scheduleMode}:{}),...(s.bandId?{bandId:s.bandId}:{}),
        ...(options.visual&&s.color?{color:s.color}:{})};
    });
  }
  year.subjectAccents=Object.fromEntries(catalogForNotebook(doc).flatMap(({level,subjects})=>subjects.map(subject=>[
    subjectKey(level,subject),options.visual?academicSubjectAccent(doc,sourceCourse,level,subject):defaultSubjectAccent(level,subject)
  ])));
  next.updatedAt=stamp;
  assertModel(next);
  Object.assign(doc,next);
  return {yearId:year.id,groups:groupMap.size,activities:assessmentMap.size,rubrics:rubricMap.size};
}
