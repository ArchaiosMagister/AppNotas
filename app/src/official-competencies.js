import {CURRICULA} from './curriculum-data.js';
import {competencyGrade,competencyAcquisitionLevel,mean} from './calculations.js';
// Repertorio de conexiones del currículo 2022 de Griego I y II, apartado 2. Fuente oficial de la Generalitat.
const GR2_2022={
  "id": "gr2-2022",
  "version": "2022",
  "norma": "Decreto 108/2022, de 5 de agosto (DOGV 9404, 12.08.2022)",
  "fuente_pdf": "https://ceice.gva.es/documents/162640733/364026431/Griego%2BI%2By%2BII.pdf/97eca3fd-5af2-3e16-8f73-bb6a8853f9d7?t=1663309599919",
  "competencias": [
    {
      "id": 1,
      "enunciado": "Analizar los elementos básicos de la lengua griega, identificando y reflexionando sobre su funcionamiento lingüístico a través de la comparación con el latín y con las lenguas conocidas por el alumnado.",
      "claves": [
        "CCL1",
        "CCL2",
        "CP2",
        "STEM2"
      ],
      "page": 3
    },
    {
      "id": 2,
      "enunciado": "Identificar y valorar los principales elementos léxicos griegos, sus cambios y su legado en las lenguas conocidas por el alumnado, a través del aprendizaje de la etimología, los helenismos, los neologismos, la composición y derivación, tanto de vocabulario cotidiano como especializado.",
      "claves": [
        "CP2",
        "CP3",
        "STEM1",
        "CPSAA7"
      ],
      "page": 3
    },
    {
      "id": 3,
      "enunciado": "Argumentar, interpretar, traducir y producir textos griegos, escritos y orales, de dificultad graduada a partir de estrategias de deducción e inducción utilizando el contexto lingüístico, histórico, social y político.",
      "claves": [
        "CCL4",
        "CCEC1",
        "CCEC2"
      ],
      "page": 4
    },
    {
      "id": 4,
      "enunciado": "Identificar y valorar las contribuciones del mundo griego en el origen de la democracia y de la ciudadanía europea, relacionando críticamente el presente y el pasado.",
      "claves": [
        "CCL3",
        "CP3",
        "CD1",
        "CPSAA4",
        "CC1"
      ],
      "page": 5
    },
    {
      "id": 5,
      "enunciado": "Identificar y valorar el patrimonio, material e inmaterial, de la civilización griega como fuente de saber y de inspiración de diferentes manifestaciones culturales.",
      "claves": [
        "CCL3",
        "CD3",
        "CC1",
        "CC4",
        "CE1",
        "CCEC1",
        "CCEC2"
      ],
      "page": 5
    }
  ],
  "criterios": []
};

/** Catálogo oficial, consultable por grupo sin modificar notas ni inventar ponderaciones. */
export function curriculumForGroup(group,version='auto'){
  if(!group)return null;
  const bySubject={'Latín 4.º':CURRICULA.lat4,'Latín I':CURRICULA.lat1,'Griego I':CURRICULA.gr1,'Griego II':CURRICULA.gr2};
  if(group.subject==='Latín II'){
    const firstYear=Number.parseInt(group.course?.slice(0,4),10);
    const selected=version==='auto'?(firstYear>=2027?'2026':'2022'):version;
    if(!['2022','2026'].includes(selected))throw new Error('Versión curricular no disponible.');
    const data=selected==='2022'?CURRICULA['lat2-2022']:CURRICULA.lat2;
    return {data,version:selected,warning:selected==='2026'&&(!Number.isFinite(firstYear)||firstYear<2027)?'La versión 2026 corresponde a 2.º de Bachillerato a partir de 2027–2028. Se presenta como referencia futura.':''};
  }
  if(group.subject==='Griego II'){
    const firstYear=Number.parseInt(group.course?.slice(0,4),10);
    const selected=version==='auto'?(firstYear>=2027?'2026':'2022'):version;
    if(!['2022','2026'].includes(selected))throw new Error('Versión curricular no disponible.');
    return {data:selected==='2022'?GR2_2022:CURRICULA.gr2,version:selected,
      warning:selected==='2022'?'Currículo 2022: conexiones y enunciados incorporados. Los criterios completos se consultan en la fuente oficial. Las vinculaciones de la versión 2026 se conservan por separado.':
      (!Number.isFinite(firstYear)||firstYear<2027)?'La versión 2026 se presenta como referencia futura.':''};
  }
  const data=bySubject[group.subject];
  if(!data)return null;
  const firstYear=Number.parseInt(group.course?.slice(0,4),10);
  const warning=group.subject==='Griego II'&&(!Number.isFinite(firstYear)||firstYear<2027)
    ?'La fuente aportada de Griego II es la versión 2026, aplicable a partir de 2027–2028. No se ha aportado el currículo de 2022 para 2026–2027; consulta este repertorio como referencia futura.':'';
  return {data,version:data.version,warning};
}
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
// Decreto 107/2022, apartado 3.3, DOGV p. 42639. CMCT se normaliza a STEM.
const ESO_KEYS=[
  ['CCL','CD','CPSAA','CC','CCEC'],
  ['CCL','CP','STEM','CD','CPSAA','CC'],
  ['CCL','CP','CD','CPSAA'],
  ['CCL','CP','CD','CPSAA'],
  ['CD','CPSAA','CC','CE','CCEC']
];
export function keyCompetencyDefinitions(group){
  const cfg=officialCompetenciesForGroup(group,'auto');
  if(!cfg)return [];
  const firstYear=Number.parseInt(group.course?.slice(0,4),10);
  // No atribuir a primero de cursos anteriores la normativa de 2026.
  if(['Latín I','Griego I'].includes(group.subject)&&!(firstYear>=2026))return [];
  const source=cfg.data;
  const links=source.competencias.map(ce=>{
    const codes=source.id==='lat4'?ESO_KEYS[Number(ce.id)-1]:(ce.claves??[]);
    const normalized=[...new Set((codes??[]).map(code=>String(code).replace(/\d+$/,'')).map(code=>code==='CMCT'?'STEM':code))];
    return {code:'CE'+ce.id,key:source.id+':CE'+ce.id,title:ce.enunciado,codes:normalized};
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
