#!/usr/bin/env python3
"""Cotejo explícito de las conexiones redactadas en prosa del Bachillerato 2022.
Las selecciones de párrafo han sido revisadas semánticamente; el script verifica
que cada pasaje existe en el PDF, localiza sus páginas y comprueba la cobertura.
No extrapola conexiones del preámbulo a una CE individual. No acredita que no
existan más relaciones implícitas ni certifica la literalidad tipográfica.
"""
import fitz, json, pathlib, runpy, re, bisect
ROOT=pathlib.Path(__file__).resolve().parents[2]
APP=ROOT/'dist-fq'
# Reutiliza únicamente la decodificación y normalización ya contrastadas de R07.
base=runpy.run_path(str(ROOT/'documentacion/extractores/audit-r07.py'))
norm,pagetext=base['norm'],base['pagetext']; data=base['DATA'];encoded=base['ENCODED']
# (CE descrita en la fuente, párrafo, claves, alcance). CE4 de CG se cita
# expresamente en la descripción de CE3; STEM de la optativa se declara común.
choices={
 'cg-2022':{
 1:[(1,4,['CPSAA','CC','CCL'],'individual')],2:[(2,3,['CCEC'],'individual')],
 3:[(3,2,['CCL','CP'],'CE3 y CE4'),(3,3,['CD'],'CE3 y CE4')],
 4:[(3,2,['CCL','CP'],'CE3 y CE4'),(3,3,['CD'],'CE3 y CE4')],
 5:[(5,2,['CPSAA','CC','CE'],'individual')],6:[(6,2,['CPSAA','CC','CE'],'individual')]},
 'fq1bach-2022':{1:[(1,4,['CCEC'],'individual')],2:[(2,3,['CE','CC'],'individual')],3:[(3,1,['CCL'],'individual')],4:[(4,4,['CC'],'individual')],5:[(5,2,['CE','CC'],'individual')]},
 'fisica-2022':{1:[(1,3,['STEM','CE','CPSAA'],'individual')],2:[(2,3,['STEM','CPSAA'],'individual')],3:[(3,4,['CCL','STEM','CD'],'individual')],4:[(4,4,['STEM','CD'],'individual')],5:[(5,2,['STEM','CC','CCEC'],'individual')],6:[(6,3,['CCL','CCEC','STEM'],'individual')]},
 'quimica-2022':{1:[(1,2,['STEM','CPSAA','CE'],'individual')],2:[(2,2,['STEM','CCEC','CD'],'individual')],3:[(3,1,['CC','CE'],'individual')],4:[(4,1,['STEM','CD','CP'],'individual')],5:[(5,3,['STEM','CC','CE','CCEC'],'individual')]},
 'experimental-2022':{i:[(0,0,['STEM'],'Todas las CE'),(i,n,[key],'individual')] for i,n,key in [(1,2,'CPSAA'),(2,2,'CE'),(3,1,'CPSAA'),(4,2,'CCL'),(5,3,'CCL')]},
}
shared='Todas las competencias específicas de la materia contribuyen a la adquisición de la competencia clave matemática y en ciencia, tecnología e ingeniería.'
report={'method':'Selección semántica de párrafos de las descripciones contrastadas; localización en PDF por coincidencia normalizada, conservando páginas inicial y final. No es una matriz exhaustiva de relaciones implícitas.','records':{}}
for id, rows in choices.items():
 d=data[id]; assert set(rows)=={c['id'] for c in d['competencias']}
 with fitz.open(APP/d['fuente_pdf'].removeprefix('./')) as pdf:
  pages=[norm(pagetext(p,id in encoded)) for p in pdf]
 offsets=[0]
 for p in pages:offsets.append(offsets[-1]+len(p))
 full=''.join(pages);out=[]
 for c in d['competencias']:
  ev=[]
  for source,index,codes,scope in rows[c['id']]:
   text=shared if source==0 else re.split(r'\n\s*\n',d['competencias'][source-1]['descripcion'])[index]
   needle=norm(text);pos=full.find(needle)
   assert pos>=0,(id,c['id'],text[:100]);assert full.find(needle,pos+len(needle))==-1,(id,c['id'],'duplicate passage')
   first=bisect.bisect_right(offsets,pos);last=bisect.bisect_right(offsets,pos+len(needle)-1)
   assert 1<=first<=last<=len(pages)
   ev.append({'claves':codes,'texto':text,'page':first,'endPage':last,'scope':scope,'sourceCE':source or None})
  assert list(dict.fromkeys(k for e in ev for k in e['claves']))==c['claves'],(id,c['id'])
  if 'connectionEvidence' in c:assert c['connectionEvidence']==ev,(id,c['id'],'evidence mismatch')
  c['connectionEvidence']=ev;out.append({'ce':c['id'],'evidence':ev})
 report['records'][id]=out
report['totals']={'rows':sum(len(v) for v in report['records'].values()),'links':sum(len(c['claves']) for id in choices for c in data[id]['competencias']),'passages':sum(len(r['evidence']) for rows in report['records'].values() for r in rows)}
assert report['totals']['rows']==27
# Preserve the common declaration that the old extraction did not surface.
for id in choices:
 d=data[id];comp=next(c for c in d['complementos'] if c['titulo']=='Conexiones con competencias clave')
 comp['texto']='La normativa de 2022 expresa las conexiones en las descripciones y, cuando procede, en declaraciones comunes a varias competencias. Las relaciones expresas se documentan en cada ficha con la página del PDF. No constituyen una matriz exhaustiva de relaciones implícitas ni se trasladan desde 2026.'+(('\n\n'+shared) if id=='experimental-2022' else '')
(ROOT/'documentacion/audit-prose-r08.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
(APP/'src/curriculum-data.js').write_text('export const CURRICULA=Object.freeze('+json.dumps(data,ensure_ascii=False,separators=(',',':'))+');\n')
print(json.dumps(report['totals'],ensure_ascii=False))
