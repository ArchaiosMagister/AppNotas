import {CURRICULA} from './curriculum-data.js';
import {PDC_MATH} from './pdc-math-data.js';
const eso='https://dogv.gva.es/datos/2022/08/11/pdf/2022_7573.pdf';
const bach='https://dogv.gva.es/datos/2022/08/12/pdf/2022_7578.pdf';
const newBach='https://dogv.gva.es/datos/2026/07/02/pdf/2026_21842_es.pdf';
const updateEso='https://dogv.gva.es/datos/2024/06/26/pdf/2024_6134.pdf';
export const SUBJECTS=Object.freeze({
 'Biología y Geología 1.º':{id:'bio1',level:'1eso',versions:[['2022',2022,eso],['2024',2024,updateEso]]},
 'Física y Química 2.º':{id:'fq2',level:'2eso',versions:[['2022',2023,eso]]},
 'Física y Química 3.º':{id:'fq3',level:'3eso',versions:[['2022',2022,eso]]},
 'Biología y Geología 3.º':{id:'bio3',level:'3eso',versions:[['2022',2022,eso],['2024',2024,updateEso]]},
 'Ámbito Científico 3.º':{id:'pdc3',level:'3eso',versions:[['2022',2022,eso],['2024',2024,updateEso]]},
 'Física y Química 4.º':{id:'fq4',level:'4eso',versions:[['2022',2023,eso]]},
 'Biología y Geología 4.º':{id:'bio4',level:'4eso',versions:[['2022',2023,eso],['2024',2024,updateEso]]},
 'Ámbito Científico 4.º':{id:'pdc4',level:'4eso',versions:[['2022',2023,eso],['2024',2024,updateEso]]},
 'Física y Química I':{id:'fq1bach',level:'1bach',versions:[['2022',2022,bach],['2026',2026,newBach]]},
 'Física':{id:'fisica',level:'2bach',versions:[['2022',2023,bach],['2026',2027,newBach]]},
 'Química':{id:'quimica',level:'2bach',versions:[['2022',2023,bach],['2026',2027,newBach]]},
 'Ciencias Generales':{id:'cg',level:'2bach',versions:[['2022',2023,bach],['2026',2027,newBach]]},
 'El Trabajo Experimental en Física y Química':{id:'experimental',level:'2bach',versions:[['2022',2023,bach]]}
});
/** Aceptar año académico completo o la abreviatura histórica 2026-27.
 * No deducir una norma a partir de texto libre o un intervalo no consecutivo. */
export function academicStartYear(course){
 const match=/^(\d{4})\s*[-–]\s*(\d{4}|\d{2})$/.exec(String(course??'').trim());
 if(!match)return null;
 const start=Number(match[1]),end=start+1;
 return (match[2].length===2?Number(match[2])===end%100:Number(match[2])===end)?start:null;
}
export function sourceForSubject(group,version='auto'){
 const spec=SUBJECTS[group?.subject];
 if(!spec||group.level!==spec.level)return null;
 const year=academicStartYear(group.course);
 if(year===null)return null;
 const current=[...spec.versions].reverse().find(x=>year>=x[1]);
 const selected=version==='auto'?current:spec.versions.find(x=>x[0]===version);
 if(!selected)return null;
 const [v,start,url]=selected,id=spec.id+'-'+v;
 const data=CURRICULA[id]??null;
 const n=spec.id.slice(-1),components=spec.id.startsWith('pdc')?[
  {id:'fq'+n+'-2022',title:'Física y Química '+n+'.º',pdf:CURRICULA['fq'+n+'-2022'].fuente_pdf},
  {id:'bio'+n+'-'+v,title:'Biología y Geología '+n+'.º',pdf:CURRICULA['bio'+n+'-'+v].fuente_pdf},
  ...(n==='3'?['3']:['4a','4b']).map(k=>{const data=PDC_MATH['math'+k+'-'+v];return {id:data.id,title:data.titulo,pdf:data.fuente_pdf};}),
  ...(v==='2024'?[{title:'Regulación del ámbito científico · art. 18.3',pdf:'./data/curriculos/pdc-2024.pdf'}]:[])
 ]:null;
 return {data,components,version:v,id,url,availableVersions:spec.versions.map(([version,start])=>({version,start})),future:year<start,warning:[year<start?'Versión futura: no utilizar en la evaluación de este curso.':'',components?'Ámbito integrado: se muestran los currículos de referencia. No se asigna una matriz única no publicada en las fuentes.':data?.legacyCriterionMismatch?'Versión histórica: numeración no concordante entre el currículo y la adenda de 4.º. Solo consulta.':data?.evaluationReview==='source-checked'?'Enunciados, criterios, saberes y descripciones contrastados textualmente con el PDF. Normalización de espacios y puntuación; cotejo literal y visual integral pendiente.':'',data?.connectionBasis==='explicit-prose'?'Conexiones expresas documentadas con su pasaje normativo, incluidas las declaraciones comunes; no se infieren conexiones adicionales ni se presentan como una matriz exhaustiva.':''].filter(Boolean).join(' ')};
}
/** Consulta independiente de los componentes. Nunca activa su catálogo para el ámbito. */
export function referenceCurriculum(config,componentId){
 const component=config?.components?.find(c=>c.id&&c.id===componentId);
 return component?(CURRICULA[component.id]??PDC_MATH[component.id]??null):null;
}
export function evaluableCurriculum(group,version='auto'){
 const selected=sourceForSubject(group,version);
 if(!selected?.data||selected.future||selected.version!==sourceForSubject(group,'auto')?.version||!['verified','source-checked'].includes(selected.data.evaluationReview))return null;
 return selected;
}
