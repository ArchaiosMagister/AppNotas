import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8'),css=readFileSync(new URL('../styles.css',import.meta.url),'utf8');
test('ficha de alumno: solo tres secciones con notas por evaluación',()=>{
 const view=app.slice(app.indexOf('function renderStudentView(){'),app.indexOf('function bindStudentView(){'));
 assert.equal((view.match(/=section\('/g)||[]).length,3);
 for(const id of ['categories','specific','key'])assert(view.includes("section('"+id+"'"));
 for(const removed of ['renderActivities','renderRubricBreakdown','toggle-student-sections','Evaluación final del curso'])assert(!view.includes(removed),removed);
 assert(view.includes('effectiveCategories(doc,groupId,p.id)'));
 assert(view.includes('keyCompetencyResults(doc,student.id,groupId,p.id)'));
 assert(view.includes('presenting?[]:allStudents()'));
 assert(view.includes('student-evaluation-summary'));
 assert(view.includes('gradeChip(overallGrade(doc,student.id,groupId,p.id))'));
 assert(view.includes('itacaChip(doc,student.id,groupId,p.id)'));
 assert(view.includes('data-student-competencies'));
 assert(view.includes('data-student-category'));
 assert(view.includes('studentCategoryDisclosure(doc,student.id,groupId,p.id,c,'));
 assert(!view.includes('data-student-competencies open'));
});
test('pistas separadas y acotadas sin depender del contenido',()=>{
 assert(css.includes('grid-template-columns:minmax(0,1fr) 76px'));
 assert(css.includes('.student-summary-card .student-summary-row .student-grade-label'));
 assert(css.includes('.student-summary-grid.student-period[data-student-period]{grid-template-columns:minmax(0,1fr)'));
 assert(css.includes('grid-template-columns:repeat(3,minmax(0,1fr))'));
 assert(css.includes('grid-template-columns:repeat(2,minmax(0,1fr))'));
 assert(css.includes('overflow-wrap:anywhere'));
});

test('modo alumno: opción final al terminar los periodos y cálculo anual de solo lectura',()=>{
 const view=app.slice(app.indexOf('function renderStudentView(){'),app.indexOf('function bindStudentView(){'));
 assert(view.includes("opt('final','Evaluación final',STATE.studentPeriodId)"));
 assert(view.includes("if(!finalSelected)STATE.studentPeriodId=p.id"));
 assert(view.includes('const annual=finalEvidence(doc,student.id,groupId)'));
 assert(view.includes('gradeChip(annual.grade)'));
 assert(view.includes('data-student-explanation="final"'));
 assert(view.includes('data-student-period="final"'));
 assert(view.includes('annual.used.includes(e)'));
 assert(view.includes('Nota manual'));
 assert(view.includes('hay evaluaciones pendientes de calificar'));
 assert(view.indexOf('if(finalSelected){')<view.indexOf('const categories=effectiveCategories('));
 assert(!view.includes('commit('));
 assert(css.includes('.student-evaluation-summary-final{grid-template-columns:minmax(0,1fr)}'));
});
