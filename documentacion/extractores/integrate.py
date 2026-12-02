import json,re,fitz
from pathlib import Path
P=Path('/mnt/data/appnotas-fq-r05');W=Path('/mnt/data/fq-r05-work');O=Path('/mnt/data/fq-originals')
d=json.loads((W/'all.json').read_text());a=json.loads((W/'audit.json').read_text())
for k,v in d.items():
 assert not any(a[k][x] for x in ('ce_not_matched','criteria_not_matched','saberes_not_matched')),k
 if k.endswith('2026'):
  s=' '.join(re.sub(r'Núm\. 10396 / 02\.07\.2026\n\d+ / 462\nCVE: DOGV-C-2026-21842\nhttps://dogv\.gva\.es/\n','',p.get_text()) for p in fitz.open(P/v['fuente_pdf'].removeprefix('./')))
  links=re.findall(r'Esta competencia específica se conecta con las siguientes competencias clave:\s*([^\.]+)\.',s,re.I)
  assert len(links)==len(v['competencias'])
  for x,y in zip(v['competencias'],links):assert set(x['claves'])==set(re.findall(r'\b[A-Z]{2,5}\b',y)),(k,x['id'])
 v['evaluationReview']='consultation-only' if v.get('legacyCriterionMismatch') else 'source-checked'
 v['connectionBasis']='explicit-prose' if k in ('cg-2022','fisica-2022','fq1bach-2022','quimica-2022','experimental-2022') else 'official-matrix-or-list'
 a[k]['evaluationReview']=v['evaluationReview'];a[k]['connectionBasis']=v['connectionBasis']
(W/'audit.json').write_text(json.dumps(a,ensure_ascii=False,indent=2))
(P/'src/curriculum-data.js').write_text('export const CURRICULA=Object.freeze('+json.dumps(d,ensure_ascii=False,separators=(',',':'))+');\n')
for name,source,start,end in [('matematicas-2022','anexos-eso.pdf',275,304),('matematicas-2024','eso-2024.pdf',247,286),('pdc-2024','eso-2024.pdf',197,197)]:
 with fitz.open(O/source) as src,fitz.open() as out:
  out.insert_pdf(src,from_page=start-1,to_page=end-1);out.save(P/'data/curriculos'/f'{name}.pdf',garbage=4,deflate=True)
p=P/'src/fq-curriculum.js';s=p.read_text();s=s.replace("(spec.versions.find(x=>x[0]===version)??current)","spec.versions.find(x=>x[0]===version)")
s=s.replace(" const data=CURRICULA[id]??null;",''' const data=CURRICULA[id]??null;
 const n=spec.id.slice(-1),components=spec.id.startsWith('pdc')?[
  {title:'Física y Química '+n+'.º',pdf:CURRICULA['fq'+n+'-2022'].fuente_pdf},
  {title:'Biología y Geología '+n+'.º',pdf:CURRICULA['bio'+n+'-'+v].fuente_pdf},
  {title:'Matemáticas',pdf:'./data/curriculos/matematicas-'+v+'.pdf'},
  ...(v==='2024'?[{title:'Regulación del ámbito científico · art. 18.3',pdf:'./data/curriculos/pdc-2024.pdf'}]:[])
 ]:null;''')
s=s.replace('return {data,version:v,id,url,','return {data,components,version:v,id,url,')
s=s.replace("data?.review==='pending-visual'?'Transcripción del DOGV pendiente de certificación completa. Solo para consulta de desarrollo.':''","components?'Ámbito integrado: se muestran los currículos de referencia. No se asigna una matriz única no publicada en las fuentes.':data?.legacyCriterionMismatch?'Versión histórica: numeración no concordante entre el currículo y la adenda de 4.º. Solo consulta.':data?.evaluationReview==='source-checked'?'Enunciados, criterios y saberes contrastados con el PDF. Revisión literal integral de las descripciones pendiente.':'',data?.connectionBasis==='explicit-prose'?'Conexiones expresas de la descripción normativa; no se infieren conexiones adicionales ni se presentan como una matriz exhaustiva.':''")
s=s.replace("selected.data.review!=='verified'","!['verified','source-checked'].includes(selected.data.evaluationReview)")
p.write_text(s)
p=P/'src/official-competencies.js';s=p.read_text();s=s[:s.index('// Repertorio')]+s[s.index('/** Catálogo oficial'):];s=s.replace("import {CURRICULA} from './curriculum-data.js';\n",'');s=s[:s.index('// Decreto 107/2022, apartado 3.3')]+s[s.index('export function keyCompetencyDefinitions'):];s=re.sub(r'  const firstYear=.*?return \[\];\n','',s,flags=re.S);s=s.replace("source.id==='lat4'?ESO_KEYS[Number(ce.id)-1]:(ce.claves??[])","ce.claves??[]").replace("code==='CMCT'?'STEM':code","['CMCT','CTEM'].includes(code)?'STEM':code");p.write_text(s)
p=P/'app.js';s=p.read_text();s=s.replace("(!config.data?'<p>Transcripción oficial pendiente", "(!config.data&&!config.components?'<p>Transcripción oficial pendiente");s=s.replace("return selector+(config.data?renderCurriculum():'');",'''return selector+(config.data?renderCurriculum():config.components?'<section class="panel panel-pad"><h2>Currículos de referencia del ámbito científico</h2><p>Consulta de los componentes del ámbito. Define las competencias y ponderaciones de tu programación en el cuaderno.</p><ul>'+config.components.map(c=>'<li><a href="'+esc(c.pdf)+'" target="_blank" rel="noopener noreferrer">'+esc(c.title)+'</a></li>').join('')+'</ul></section>':'');''')
s=s.replace("STATE.competencyVersion='auto';", "STATE.competencyVersion='auto';STATE.fqCurriculumVersion='auto';").replace("STATE.fqCurriculumVersion='auto';STATE.fqCurriculumVersion='auto';","STATE.fqCurriculumVersion='auto';")
s=s.replace('Esta materia no tiene currículo oficial precargado. Puedes crear competencias propias y asociarlas a categorías, sin modificar las notas por defecto.','No hay un catálogo oficial activado para esta materia y curso. Consulta la biblioteca curricular y crea competencias propias sin modificar las notas por defecto.')
s=s.replace("if(!config)return renderCurriculum();","if(!config){STATE.fqCurriculumVersion='auto';return renderCurriculum();}")
p.write_text(s)
for name in ['app.js','sw.js']:
 p=P/name;s=p.read_text().replace('appnotas-fq-static-v004','appnotas-fq-static-v005');marker="'./data/curriculos/fq-eso-correccion.pdf'];";assert s.count(marker)==1
 extra=[str(x.relative_to(P)) for x in sorted((P/'data/curriculos').glob('*.pdf')) if "'./"+str(x.relative_to(P))+"'" not in s];s=s.replace(marker,marker[:-2]+','+','.join("'./"+x+"'" for x in extra)+'];');p.write_text(s)
p=P/'src/fq-parallel.js';s=p.read_text().replace('overallGrade,itacaGrade,mean','overallGrade,itacaGrade,mean,competencyArithmeticMean,competencyAcquisitionLevel');s="import {groupCompetencies,officialCompetenciesForGroup} from './official-competencies.js';\n"+s;s=s.replace('   return {id:g.id,name:g.name,subject:g.subject,students:', '''   const official=officialCompetenciesForGroup(g),keys=new Set(official?.competencias.map(c=>c.key)??[]);
   const ids=groupCompetencies(doc,g.id).filter(c=>official?keys.has(c.curriculumKey):!c.curriculumKey).map(c=>c.id);
   const competential=students.map(s=>competencyArithmeticMean(doc,s.id,ids,g.id,periodId)).filter(x=>x!==null);
   const acquisition=[1,2,3,4].map(level=>competential.filter(x=>competencyAcquisitionLevel(x)===level).length);
   return {competencyAverage:mean(competential),competencyEvaluated:competential.length,acquisition,id:g.id,name:g.name,subject:g.subject,students:''');p.write_text(s)
p=P/'src/fq-parallel-ui.js';s=p.read_text().replace('Se cuentan matrículas, no personas únicas.','Media competencial: media de las medias individuales de CE evaluadas, sin ponderación entre CE; niveles 1–4: número de alumnos en cada nivel. Se cuentan matrículas, no personas únicas.').replace('<th>Aprobados</th>','<th>Aprobados</th><th>Media CE /10</th><th>Con evidencias CE</th><th>Niveles 1 / 2 / 3 / 4</th>').replace("r.itacaEvaluated+'</td></tr>'","r.itacaEvaluated+'</td><td>'+number(r.competencyAverage)+'</td><td>'+r.competencyEvaluated+'</td><td>'+r.acquisition.join(' / ')+'</td></tr>'");p.write_text(s)
print('Registros',len(d),'CE',sum(x['ce'] for x in a.values()),'criterios',sum(x['criteria'] for x in a.values()),'saberes',sum(x['saberes'] for x in a.values()))
