import {evaluableCurriculum} from './fq-curriculum.js';
import {competencyGrade,competencyAcquisitionLevel,mean} from './calculations.js';
/** Catálogo oficial, consultable por grupo sin modificar notas ni inventar ponderaciones. */
export function curriculumForGroup(group,version='auto'){return evaluableCurriculum(group,version); }
export function officialCompetenciesForGroup(group,version='auto'){
  const cfg=curriculumForGroup(group,version);
  if(!cfg)return null;
  const competencias=cfg.data.competencias.map(c=>({
    code:'CE'+c.id, name:'CE'+c.id, enunciado:c.enunciado,
    key:cfg.data.id+':CE'+c.id, source:cfg.data.norma,
    page:c.page, sourcePdf:cfg.data.fuente_pdf
  }));
  return {...cfg,competencias};
}
export function groupCompetencies(doc,groupId){
  // Las competencias previas sin groupId pertenecen al primer grupo del cuaderno.
  const originalGroupId=doc.groups[0]?.id;
  return doc.competencies.filter(c=>c.groupId===groupId||(!c.groupId&&groupId===originalGroupId));
}
/** Una política única para tabla, modo alumno y comparativa. Si existe un
 * catálogo aplicable, nunca sustituir su media por competencias propias. */
export function competencyMeanScope(doc,groupId){
  const group=doc.groups.find(g=>g.id===groupId);
  if(!group)return {official:false,ids:[]};
  const catalog=officialCompetenciesForGroup(group);
  const own=groupCompetencies(doc,groupId);
  const keys=new Set(catalog?.competencias.map(c=>c.key)??[]);
  return {official:!!catalog,ids:own.filter(c=>catalog?keys.has(c.curriculumKey):!c.curriculumKey).map(c=>c.id)};
}
export function linkedOfficialCompetency(doc,groupId,key){
  return groupCompetencies(doc,groupId).find(c=>c.curriculumKey===key)||null;
}

/** Consulta pura: agrupa criterios por competencia específica de su propia versión curricular. */
export function curriculumCompetenciesWithCriteria(data,{competence='all',query=''}={}){
  if(!Array.isArray(data?.competencias)||!Array.isArray(data?.criterios))return [];
  const selected=String(competence),term=String(query??'').trim().toLocaleLowerCase('es');
  return data.competencias.flatMap(ce=>{
    if(selected!=='all'&&selected!==String(ce.id))return [];
    const own=data.criterios.filter(cr=>String(cr.competencia)===String(ce.id));
    const heading=`CE ${ce.id} CE${ce.id} ${ce.enunciado??''} ${ce.descripcion??''} ${(ce.claves??[]).join(' ')}`.toLocaleLowerCase('es');
    const matches=!term||heading.includes(term);
    const criterios=matches?own:own.filter(cr=>`${cr.codigo??''} ${cr.texto??''}`.toLocaleLowerCase('es').includes(term));
    return matches||criterios.length?[{competencia:ce,criterios}]:[];
  });
}

/** Competencias clave: identificador estable, nombre y conexión normativa. */
export const KEY_COMPETENCIES=Object.freeze({
  CCL:'Competencia en comunicación lingüística',CP:'Competencia plurilingüe',
  STEM:'Competencia matemática y competencia en ciencia, tecnología e ingeniería',
  CD:'Competencia digital',CPSAA:'Competencia personal, social y de aprender a aprender',
  CC:'Competencia ciudadana',CE:'Competencia emprendedora',CCEC:'Competencia en conciencia y expresión culturales'
});
export function keyCompetencyDefinitions(group){
  const cfg=officialCompetenciesForGroup(group,'auto');
  if(!cfg)return [];
  const source=cfg.data;
  const links=source.competencias.map(ce=>{
    const codes=ce.claves??[];
    const normalized=[...new Set((codes??[]).map(code=>String(code).replace(/\d+$/,'')).map(code=>['CMCT','CTEM'].includes(code)?'STEM':code))];
    return {code:'CE'+ce.id,key:source.id+':CE'+ce.id,title:ce.enunciado,codes:normalized,connectionEvidence:ce.connectionEvidence??[]};
  });
  return Object.entries(KEY_COMPETENCIES).map(([code,name])=>({
    code,name,source:source.norma,sourcePdf:source.fuente_pdf,
    linked:links.filter(ce=>ce.codes.includes(code))
  }));
}
export function keyCompetencyResults(doc,studentId,groupId,periodId){
  const group=doc.groups.find(g=>g.id===groupId);
  if(!group||!doc.students.some(s=>s.id===studentId&&s.groupId===groupId)||!doc.periods.some(p=>p.id===periodId))return [];
  const definitions=keyCompetencyDefinitions(group);
  const values=new Map();
  return definitions.map(def=>{
    const evidence=def.linked.map(ce=>{
      if(!values.has(ce.key)){
        const stored=linkedOfficialCompetency(doc,groupId,ce.key);
        values.set(ce.key,stored?competencyGrade(doc,studentId,stored.id,groupId,periodId):null);
      }
      return {...ce,grade:values.get(ce.key)};
    });
    const used=evidence.filter(ce=>ce.grade!==null);
    const grade=mean(used.map(ce=>ce.grade));
    return {...def,evidence,grade,level:competencyAcquisitionLevel(grade),evaluated:used.length,total:evidence.length};
  });
}
