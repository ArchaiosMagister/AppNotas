export const COURSES={
  "1eso": {
    "label": "1.º ESO",
    "subjects": [
      "Biología y Geología 1.º"
    ]
  },
  "2eso": {
    "label": "2.º ESO",
    "subjects": [
      "Física y Química 2.º"
    ]
  },
  "3eso": {
    "label": "3.º ESO",
    "subjects": [
      "Física y Química 3.º",
      "Biología y Geología 3.º",
      "Ámbito Científico 3.º"
    ]
  },
  "4eso": {
    "label": "4.º ESO",
    "subjects": [
      "Física y Química 4.º",
      "Biología y Geología 4.º",
      "Ámbito Científico 4.º"
    ]
  },
  "1bach": {
    "label": "1.º Bachillerato",
    "subjects": [
      "Física y Química I"
    ]
  },
  "2bach": {
    "label": "2.º Bachillerato",
    "subjects": [
      "Física",
      "Química",
      "Ciencias Generales",
      "El Trabajo Experimental en Física y Química"
    ]
  }
};
export const COLORS={
  "1eso:Biología y Geología 1.º": "#398054",
  "2eso:Física y Química 2.º": "#159A9C",
  "3eso:Física y Química 3.º": "#197B84",
  "3eso:Biología y Geología 3.º": "#398054",
  "3eso:Ámbito Científico 3.º": "#8964B0",
  "4eso:Física y Química 4.º": "#3563A6",
  "4eso:Biología y Geología 4.º": "#398054",
  "4eso:Ámbito Científico 4.º": "#8964B0",
  "1bach:Física y Química I": "#365C9F",
  "2bach:Física": "#326BBD",
  "2bach:Química": "#B47724",
  "2bach:Ciencias Generales": "#7D62A5",
  "2bach:El Trabajo Experimental en Física y Química": "#137A6F"
};
export function adaptSources(input,courses,colors) {
 const result={...input};
 function replaceOnce(s,from,to,desc){if(s.split(from).length!==2)throw new Error("Ancla no única: "+desc);return s.replace(from,()=>to);}
 function replaceBetween(s,start,end,to,desc){const a=s.indexOf(start),b=s.indexOf(end,a+start.length);if(a<0||b<0)throw new Error("Ancla ausente: "+desc);return s.slice(0,a)+to+s.slice(b);}
 const change=(path,fn)=>{if(typeof result[path]!=="string")throw new Error("Falta "+path);result[path]=fn(result[path]);};
 change("src/model.js",s=>{
   s=replaceBetween(s,"export const COURSE_SUBJECTS = Object.freeze({","// Estos valores",`export const COURSE_SUBJECTS = Object.freeze(${JSON.stringify(courses,null,2)});\n`,"catálogo");
   s=replaceBetween(s,"export const SUBJECT_COLORS = Object.freeze({","// Paleta de la versión",`export const SUBJECT_COLORS = Object.freeze(${JSON.stringify(colors,null,2)});\n`,"colores");
   s=replaceOnce(s,"name: 'Latín I · A', course: '2026-2027', level:'1bach', subject: 'Latín I'","name: '3.º A', course: '2026-2027', level:'3eso', subject: 'Física y Química 3.º'","demo");
   s=replaceOnce(s,"name:'CE1 · Interpretación de textos'","name:'Competencia propia de ejemplo'","demo CE");
   s=replaceOnce(s,"subject='Latín I',course=","subject='Física y Química 3.º',course=","default materia");
   s=replaceOnce(s,"title:'CuadernoDocente',createdAt","title:'AppNotas · Física y Química',createdAt","título cuaderno");
   s=replaceOnce(s,"  const weekly=weeklyHours===null||weeklyHours===''?null:Number(weeklyHours);","  if(doc.groups.some(g=>g.level===level&&g.subject===subject&&g.course===course.trim()&&g.name.trim().toLocaleLowerCase('es')===n.toLocaleLowerCase('es')))throw new Error('Ya existe un grupo con ese nombre en esta materia y curso académico.');\n  const weekly=weeklyHours===null||weeklyHours===''?null:Number(weeklyHours);","grupo duplicado");
   return s;
 });
 change("app.js",s=>{
   s="import {navigation as renderFqNavigation,nextClassName} from './src/fq-navigation.js';\nimport {bindParallelTools} from './src/fq-parallel-ui.js';\nimport {sourceForSubject} from './src/fq-curriculum.js';\n"+s;
   s=replaceOnce(s,"STATE.subject=group?group.subject:'Latín I';","STATE.subject=group?group.subject:'Física y Química 3.º';","default selección");
   s=replaceOnce(s,"available.find(x=>x.level==='1bach'&&x.subject==='Latín I')","available.find(x=>x.level==='3eso'&&x.subject==='Física y Química 3.º')","selección inicial");
   s=replaceOnce(s,"STATE.level=selected?.level||'1bach';STATE.subject=selected?.subject||'Latín I';","STATE.level=selected?.level||'3eso';STATE.subject=selected?.subject||'Física y Química 3.º';","reserva selección");
   s=replaceBetween(s,'    <div class="course-switch" role="group"','  </div>\n  <div class="actions class-more-actions">','    ${renderFqNavigation({choices:courseChoices,level:STATE.level,subject:STATE.subject,groupId:STATE.groupId,matching,students:STATE.doc.students,esc,progress:sessionProgressBadge})}\n',"selector clases");
   s=replaceOnce(s,"  $('#new-group').onclick=()=>{","  document.querySelectorAll('[data-fq-create]').forEach(b=>b.onclick=()=>$('#new-group')?.click());\n  bindParallelTools({root,dialog,esc,state:STATE,commit,fieldsModal,showInfo,groupsForSubject,selectedAcademicCourse,render,toast,catalog:COURSE_SUBJECTS,fail});\n  $('#new-group').onclick=()=>{","acceso crear");
   s=replaceOnce(s,"label:'Nombre del grupo de la asignatura',value:'Grupo A'","label:'Nombre del grupo de clase',value:nextClassName(boundLevel,groupsForSubject(),COURSE_SUBJECTS)","sugerir letra");
   s=replaceOnce(s,"El grupo se verá bajo su materia y podrá reunir alumnos de varias tutorías.","Cada clase tiene su propia lista de alumnos, actividades y notas. Puedes crear también un grupo mixto cuando sea necesario.","texto crear");
   s=replaceOnce(s,"  STATE.groupId=groupsForSubject()[0]?.id||null;\n  render();","  STATE.groupId=groupsForSubject()[0]?.id||null;STATE.studentId=null;\n  if(STATE.tab==='alumno')STATE.tab='cuaderno';\n  render();","cambio materia seguro");
   s=s.replaceAll("STATE.groupId=groupId;STATE.competencyVersion='auto';","STATE.groupId=groupId;STATE.competencyVersion='auto';STATE.studentId=null;if(STATE.tab==='alumno')STATE.tab='cuaderno';");
   s=replaceBetween(s,"function currentCurriculum(){","function curriculumText(text){","function currentCurriculum(){return sourceForSubject({level:STATE.level,subject:STATE.subject,course:selectedAcademicCourse()},STATE.fqCurriculumVersion??'auto')?.data??null;}\n","consulta curricular por vigencia");
   s=replaceOnce(s,"function renderCurriculum(){","function renderFqCurriculum(){\n const config=sourceForSubject({level:STATE.level,subject:STATE.subject,course:selectedAcademicCourse()},STATE.fqCurriculumVersion??'auto');\n if(!config)return renderCurriculum();\n const selector='<section class=\"panel panel-pad\"><label>Normativa de consulta <select id=\"fq-curr-version\"><option value=\"auto\" '+((STATE.fqCurriculumVersion??'auto')==='auto'?'selected':'')+'>Vigente en el curso</option>'+config.availableVersions.map(v=>'<option value=\"'+esc(v.version)+'\" '+(STATE.fqCurriculumVersion===v.version?'selected':'')+'>'+esc(v.version+' · desde '+v.start+'–'+(v.start+1))+'</option>').join('')+'</select></label>'+(config.warning?'<p class=\"curr-warning\">'+esc(config.warning)+'</p>':'')+(!config.data?'<p>Transcripción oficial pendiente de incorporación para esta versión. <a href=\"'+esc(config.url)+'\" target=\"_blank\" rel=\"noopener noreferrer\">Consultar DOGV</a>.</p>':'')+'</section>';\n return selector+(config.data?renderCurriculum():'');\n}\nfunction renderCurriculum(){","selector de vigencia");
   s=replaceOnce(s,"STATE.tab==='curriculo'?renderCurriculum():","STATE.tab==='curriculo'?renderFqCurriculum():","render FQ");
   s=replaceOnce(s,"function bindCurriculum(){","function bindCurriculum(){\n  $('#fq-curr-version')?.addEventListener('change',e=>{STATE.fqCurriculumVersion=e.target.value;STATE.curriculumQuery='';STATE.curriculumCompetence='all';render();});","selector curricular");
   s=s.replaceAll("STATE.level=level;STATE.subject=subject;STATE.competencyVersion='auto';","STATE.level=level;STATE.subject=subject;STATE.competencyVersion='auto';STATE.fqCurriculumVersion='auto';");
   s=s.replaceAll("Latín · Griego · Evaluación","Física · Química · Evaluación").replaceAll("<strong>AppNotas</strong><small>Cuaderno docente</small>","<strong>AppNotas</strong><small>Física y Química</small>").replaceAll("SCHOLA MARMOREA","FÍSICA Y QUÍMICA").replaceAll("CuadernoDocente-","AppNotas-FQ-");
   s=s.replaceAll("cuaderno-docente-static-v230-dev","appnotas-fq-static-v003").replaceAll(/,'\.\/data\/curriculos\/[^']+\.pdf'/g,"");
   s=replaceOnce(s,"'./src/official-competencies.js'];","'./src/official-competencies.js','./src/fq-navigation.js','./src/fq-parallel.js','./src/fq-parallel-ui.js','./src/fq-curriculum.js'];","diagnóstico PWA");
   return s;
 });
 change("src/official-competencies.js",s=>{
   s="import {evaluableCurriculum} from './fq-curriculum.js';\n"+s;
   return replaceBetween(s,"export function curriculumForGroup(group,version='auto'){","export function officialCompetenciesForGroup","export function curriculumForGroup(group,version='auto'){return evaluableCurriculum(group,version); }\n","registro curricular FQ");
 });
 change("src/storage.js",s=>replaceOnce(s,"const DB_NAME='cuaderno-docente-v1';","const DB_NAME='appnotas-fq-v1';","base aislada"));
 change("src/dropbox-config.js",s=>`// Edición independiente: no usa la aplicación OAuth ni el fichero de Clásicas.\nexport const DROPBOX_CLIENT_ID='';\nexport const DROPBOX_ORIGIN='';\nexport const DROPBOX_TEST_ORIGIN='';\nexport const DROPBOX_TEST_PATH='/appnotas-fq-pruebas.json';\nexport const DROPBOX_PRODUCTION_PATH='/appnotas-fq-cifrado.json';\nexport const DROPBOX_PRODUCTION_ENABLED=false;\nexport const dropboxConfigured=()=>false;\nexport const isDropboxTest=()=>false;\nexport const dropboxFilePath=()=>DROPBOX_PRODUCTION_PATH;\nexport const validDropboxRedirect=()=>false;\n`);
 change("src/curriculum-data.js",()=>`// No se publican currículos de Clásicas ni transcripciones no verificadas.\nexport const CURRICULA=Object.freeze({});\n`);
 change("sw.js",s=>{
   s=s.replaceAll("cuaderno-docente-static-v230-dev","appnotas-fq-static-v003").replaceAll("cuaderno-docente-static-","appnotas-fq-static-").replaceAll(/,'\.\/data\/curriculos\/[^']+\.pdf'/g,"");
   return replaceOnce(s,"'./src/official-competencies.js'];","'./src/official-competencies.js','./src/fq-navigation.js','./src/fq-parallel.js','./src/fq-parallel-ui.js','./src/fq-curriculum.js'];","precache nuevo selector");
 });
 change("manifest.webmanifest",s=>{const j=JSON.parse(s);j.name="AppNotas · Física y Química";j.short_name="AppNotas FQ";j.description="Cuaderno docente de Física y Química";j.id="./appnotas-fq";return JSON.stringify(j,null,2)+"\n";});
 change("index.html",s=>s.replaceAll("CuadernoDocente · v1.0 · Tabularium","AppNotas · Física y Química · Desarrollo").replaceAll('content="Cuaderno"','content="AppNotas FQ"').replaceAll("<strong>CuadernoDocente</strong>","<strong>AppNotas · Física y Química</strong>"));
 change("styles.css",s=>s+`\n/* Edición FQ: los grupos son botones permanentes, no un desplegable. */\n.fq-navigation{display:grid;gap:.45rem;min-width:0;width:100%}.fq-label{font-size:.72rem;font-weight:700;letter-spacing:.045em;text-transform:uppercase;opacity:.8}.fq-stages,.fq-subjects,.fq-groups{display:flex;flex-wrap:wrap;gap:.45rem;align-items:stretch}.fq-stage,.fq-group{display:flex!important;flex-direction:column;align-items:flex-start!important;justify-content:center;min-height:44px;min-width:92px;gap:.18rem}.fq-stage small,.fq-group small{font-size:.72rem;opacity:.8}.fq-stage[aria-pressed=true],.fq-subject[aria-pressed=true],.fq-group[aria-pressed=true]{border:2px solid var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}.fq-subject,.fq-add{min-height:44px}.fq-empty{align-self:center;opacity:.75}.fq-group:focus-visible,.fq-stage:focus-visible,.fq-subject:focus-visible,.fq-add:focus-visible{outline:2px solid var(--accent);outline-offset:2px}@media(max-width:600px){.fq-stages{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}.fq-stage{min-width:0;padding:.4rem!important}.fq-groups{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}.fq-group{min-width:0}.fq-subjects .btn{white-space:normal;text-align:left}}\n`);
 result['styles.css']+='\n.fq-tools{display:flex;flex-wrap:wrap;gap:.45rem}.fq-target{display:flex;align-items:center;gap:.4rem;padding:.45rem}.fq-tools .btn{min-height:44px}\n';
 return result;
}
