// Vista individual: sólo consulta, no reutiliza el formulario de calificación.
const escape=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const num=v=>typeof v==='number'&&Number.isFinite(v)?String(v).replace('.',','):'—';
export function studentRubricDisclosure(doc,studentId,assessment){
 if(!assessment?.rubricId)return '';
 const rubric=doc.rubrics.find(r=>r.id===assessment.rubricId);
 if(!rubric)return '';
 const grade=doc.grades.find(g=>g.studentId===studentId&&g.assessmentId===assessment.id);
 // No mostrar puntuaciones históricas cuando la actividad está pendiente o NP.
 const ratings=!grade||grade.pendingJustified||grade.notSubmitted?[]:grade.rubricRatings??[];
 const criteria=rubric.criteria.map(c=>{
  const rating=ratings.find(r=>r.criterionId===c.id);
  const level=c.levels?.find(l=>l.score===rating?.score);
  const levels=c.levels?.length?'<details class="student-rubric-levels"><summary>Todos los niveles</summary><ul>'+c.levels.map(l=>'<li'+(level===l?' class="student-rubric-level-selected"':'')+'><strong>'+escape(l.label)+' · '+escape(num(l.score))+'</strong>'+(level===l?' <small>Seleccionado</small>':'')+(l.description?'<p>'+escape(l.description)+'</p>':'')+'</li>').join('')+'</ul></details>':'';
  return '<li><div><strong>'+escape(c.name)+'</strong><small>Peso '+escape(num(c.weight))+'</small>'+(level?'<p>'+escape(level.label)+(level.description?' · '+escape(level.description):'')+'</p>':'')+levels+'</div><strong class="student-rubric-score">'+escape(num(rating?.score))+' / '+escape(num(c.maxScore))+'</strong></li>';
 }).join('');
 return '<details class="student-rubric-disclosure"><summary>Ver rúbrica · '+escape(rubric.name)+(assessment.recoveryOf?' · '+escape(assessment.name):'')+'</summary>'+(!ratings.length?'<p class="hint">Sin puntuaciones de criterios disponibles.</p>':'')+'<ul class="student-rubric-criteria">'+criteria+'</ul></details>';
}
