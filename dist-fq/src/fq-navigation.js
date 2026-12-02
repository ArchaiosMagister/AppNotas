import {wholeClassKey} from './model.js';
export function navigation({choices,level,subject,groupId,matching,students,esc,progress,operationsOpen=false}) {
  const stages=[...new Map(choices.map(c=>[c.level,c.stage])).entries()];
  const current=choices.filter(c=>c.level===level);
  const stageButtons=stages.map(([id,label])=>{
    const candidates=choices.filter(c=>c.level===id);
    const target=candidates.find(c=>c.subject===subject)||candidates.find(c=>c.groupNames.length)||candidates[0];
    const count=candidates.reduce((n,c)=>n+c.groupNames.length,0);
    return `<button type="button" class="btn fq-stage" data-course-level="${esc(id)}" data-course-subject="${esc(target.subject)}" aria-pressed="${level===id}"><strong>${esc(label)}</strong><small>${count} ${count===1?'grupo':'grupos'}</small></button>`;
  }).join("");
  const subjects=current.map(c=>`<button type="button" class="btn fq-subject" data-course-level="${esc(c.level)}" data-course-subject="${esc(c.subject)}" aria-pressed="${c.subject===subject}">${esc(c.subject)}</button>`).join("");
  const ordered=[...matching].sort((a,b)=>a.name.localeCompare(b.name,"es",{numeric:true,sensitivity:"base"}));
  const groups=ordered.map(g=>{const n=students.filter(s=>s.groupId===g.id).length;return `<button type="button" class="btn group-choice fq-group" data-group-choice="${esc(g.id)}" aria-pressed="${g.id===groupId}"><strong>${esc(g.name)}</strong><small>${n} ${n===1?'alumno':'alumnos'}</small>${progress(g)}</button>`;}).join("");
  return `<div class="fq-navigation"><div class="fq-label">Curso</div><div class="fq-stages" role="group" aria-label="Cursos">${stageButtons}</div><div class="fq-label">Materia</div><div class="fq-subjects" role="group" aria-label="Materias del curso">${subjects}</div><div class="fq-label">Grupos de clase</div><div class="fq-groups" role="group" aria-label="Grupos de clase">${groups||'<span class="fq-empty">Todavía no hay grupos.</span>'}<button type="button" class="btn fq-add" data-fq-create ${level==='legacy'?'disabled':''}>+ Nuevo grupo</button></div><details class="fq-operations" data-shell-disclosure="fqOperations" ${operationsOpen?'open':''}><summary>Operaciones entre clases <span class="disclosure-chevron" aria-hidden="true">⌄</span></summary><div class="fq-tools" role="group" aria-label="Operaciones entre clases"><button type="button" class="btn small" data-fq-batch ${level==='legacy'?'disabled':''}>+ Varios grupos</button><button type="button" class="btn small" data-fq-copy-config ${matching.length<2||!groupId?'disabled':''}>Copiar configuración</button><button type="button" class="btn small" data-fq-copy-activity ${matching.length<2||!groupId?'disabled':''}>Compartir actividad</button><button type="button" class="btn small" data-fq-import ${!matching.length?'disabled':''}>Importar CSV por clases</button><button type="button" class="btn small" data-fq-summary ${!current.some(c=>c.groupNames.length)?'disabled':''}>Vista de curso</button><input type="file" accept=".csv,text/csv" class="hidden" data-fq-csv></div></details></div>`;
}
export function nextClassName(level,groups,catalog) {
  const label=catalog[level]?.label?.split(" ")[0]||"Grupo";
  const used=new Set(groups.map(g=>String(g.name).trim().toLocaleUpperCase("es")));
  const keys=new Set(groups.map(g=>wholeClassKey({...g,level})).filter(Boolean));
  for(let n=0;n<26;n++){const name=label+" "+String.fromCharCode(65+n);if(!used.has(name.toLocaleUpperCase("es"))&&!keys.has(wholeClassKey({name,level})))return name;}
  for(let n=27;;n++){const name=label+" "+n;if(!used.has(name.toLocaleUpperCase("es")))return name;}
}
