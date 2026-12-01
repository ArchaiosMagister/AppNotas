import {CURRICULA} from './curriculum-data.js';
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
export function sourceForSubject(group,version='auto'){
 const spec=SUBJECTS[group?.subject];
 if(!spec||group.level!==spec.level)return null;
 const year=Number.parseInt(group.course?.slice(0,4),10);
 if(!Number.isFinite(year))return null;
 const current=[...spec.versions].reverse().find(x=>year>=x[1]);
 const selected=version==='auto'?current:(spec.versions.find(x=>x[0]===version)??current);
 if(!selected)return null;
 const [v,start,url]=selected,id=spec.id+'-'+v;
 const data=CURRICULA[id]??null;
 return {data,version:v,id,url,availableVersions:spec.versions.map(([version,start])=>({version,start})),future:year<start,warning:[year<start?'Versión futura: no utilizar en la evaluación de este curso.':'',data?.review==='pending-visual'?'Transcripción automática del DOGV pendiente de cotejo visual completo. Solo para consulta de desarrollo.':''].filter(Boolean).join(' ')};
}
export function evaluableCurriculum(group,version='auto'){
 const selected=sourceForSubject(group,version);
 if(!selected?.data||selected.future||selected.version!==sourceForSubject(group,'auto')?.version||selected.data.review!=='verified')return null;
 return selected;
}
