#!/usr/bin/env python3
"""Extract candidate 2026 Valencian Bachillerato curriculum from original DOGV PDF.
Do not mark verified automatically; page references point to original full pages in extracts.
"""
import argparse, json, pathlib, re, hashlib
import fitz
SPEC=[
 ('cg-2026','Ciencias Generales','2.º Bachillerato','CIENCIAS GENERALES','CORO Y TÉCNICA VOCAL',46,54,6),
 ('fisica-2026','Física','2.º Bachillerato','FÍSICA','FÍSICA Y QUÍMICA',150,158,6),
 ('fq1bach-2026','Física y Química I','1.º Bachillerato','FÍSICA Y QUÍMICA','FUNDAMENTOS ARTÍSTICOS',158,166,6),
 ('quimica-2026','Química','2.º Bachillerato','QUÍMICA','TÉCNICAS DE EXPRESIÓN GRÁFICO-PLÁSTICA',369,379,6),
]
KEYS={'CCL','CP','STEM','CD','CPSAA','CC','CE','CCEC'}
URL='https://dogv.gva.es/datos/2026/07/02/pdf/2026_21842_es.pdf'
def compact(t):
 return re.sub(r'\s+',' ',t).strip()
def rows(doc,start,end):
 out=[]
 for p in range(start,end+1):
  for b in sorted(doc[p].get_text('blocks'),key=lambda b:(b[1],b[0])):
   if b[6]!=0:continue
   text=compact(b[4])
   if not text or text.startswith(('Núm. 10396','CVE: DOGV-C-2026-21842')):continue
   out.append((p,text))
 return out
def section(doc,first,last,start,end):
 data=rows(doc,start,end)
 a=[i for i,(_,t) in enumerate(data) if t==first]
 z=[i for i,(_,t) in enumerate(data) if t==last]
 assert len(a)==1 and len(z)==1 and a[0]<z[0],(first,last,a,z)
 return data[a[0]+1:z[0]]
def parse(doc,spec):
 id,title,course,first,last,start,end,expected=spec
 data=section(doc,first,last,start,end)
 def at(label):
  indexes=[i for i,(_,t) in enumerate(data) if t==label]
  assert len(indexes)==1,(id,label,indexes)
  return indexes[0]
 c,cr,s=map(at,('Competencias específicas','Criterios de evaluación','Saberes básicos'))
 assert c<cr<s
 ce=[]; current=None; connection=False
 for p,t in data[c+1:cr]:
  m=re.match(r'^(\d+)\.\s+(.+)$',t)
  if m:
   assert not current or current['claves'],(id,'missing previous keys',current)
   current={'id':int(m[1]),'enunciado':m[2],'descripcion':'','claves':[],'page':p-start+1,'dogvPage':p+1}
   ce.append(current);connection=False
  elif current is None:raise ValueError((id,'unexpected CE content',t))
  elif 'competencias clave:' in t and re.match(r'^Esta competencia específica',t):
   current['_link']=t.split('competencias clave:',1)[1]
   connection=True
   current['claves']=re.findall(r'\b(?:CCEC|CPSAA|STEM|CCL|CP|CD|CC|CE)\b',current['_link'])
  elif connection:
   current['_link']+=' '+t
   current['claves']=re.findall(r'\b(?:CCEC|CPSAA|STEM|CCL|CP|CD|CC|CE)\b',current['_link'])
  elif not current['enunciado'].endswith(('.', '!', '?')) and not current['descripcion']:
   current['enunciado']+=' '+t
  else:current['descripcion']+= ('\n\n' if current['descripcion'] else '')+t
 assert [x['id'] for x in ce]==list(range(1,expected+1)),(id,'CE ids',[x['id'] for x in ce])
 for x in ce:
  assert x['enunciado'] and x['descripcion'] and x['claves'] and set(x['claves'])<=KEYS,(id,'CE invalid',x['id'])
  assert x['_link'].rstrip().endswith('.'),(id,'connection incomplete',x['_link'])
  residue=re.sub(r'\b(?:CCEC|CPSAA|STEM|CCL|CP|CD|CC|CE)\b|[\s,.]|\by\b','',x.pop('_link'))
  assert not residue,(id,'unexpected connection text',residue)
  x['claves']=list(dict.fromkeys(x['claves']))
 criteria=[]; current=None; ce_id=None
 for p,t in data[cr+1:s]:
  m=re.fullmatch(r'Competencia específica\s+(\d+)\.?',t)
  if m:ce_id=int(m[1]);current=None;continue
  m=re.match(r'^(\d+)\.(\d+)\.?\s+(.+)$',t)
  if m:
   assert ce_id==int(m[1]),(id,'criterion CE mismatch',t)
   current={'id':m[1]+'.'+m[2],'codigo':m[1]+'.'+m[2],'competencia':ce_id,'texto':m[3],'page':p-start+1,'dogvPage':p+1}
   criteria.append(current)
  elif current is not None:current['texto']+=' '+t
  else:raise ValueError((id,'unexpected criterion content',t))
 for k in range(1,expected+1):
  ids=[x['id'] for x in criteria if x['competencia']==k]
  assert ids and ids==[f'{k}.{i}' for i in range(1,len(ids)+1)],(id,'criterion sequence',ids)
 blocks=[]; block=None; sub=None; item=None
 for p,t in data[s+1:]:
  m=re.match(r'^([A-Z])\.\s+(.+)$',t)
  if m:
   block={'id':m[1],'codigo':m[1],'titulo':m[2],'page':p-start+1,'dogvPage':p+1,'items':[],'subbloques':[]};blocks.append(block);sub=None;item=None;continue
  assert block is not None,(id,'unexpected block',t)
  m=re.match(r'^(\d+)\.\s+(.+)$',t)
  if m:
   sub={'id':block['id']+'.'+m[1],'codigo':block['id']+'.'+m[1],'titulo':m[2],'page':p-start+1,'dogvPage':p+1,'items':[]};block['subbloques'].append(sub);item=None;continue
  if t.startswith(('− ','– ','- ','• ')):
   dest=sub if sub else block
   item={'texto':t[2:].strip(),'page':p-start+1,'dogvPage':p+1};dest['items'].append(item)
  elif item is not None:item['texto']+=' '+t
  elif sub is not None:sub['titulo']+=' '+t
  else:block['titulo']+=' '+t
 assert blocks and [x['id'] for x in blocks]==[chr(65+i) for i in range(len(blocks))],(id,'block sequence')
 assert all(b['items'] or b['subbloques'] for b in blocks),(id,'empty block')
 assert all(sb['items'] for b in blocks for sb in b['subbloques']),(id,'empty subblock')
 return {'id':id,'materia':title,'titulo':title,'estado':'nuevo','curso':course,'version':'2026','norma':'Decreto 103/2026, DOGV 10396, 02.07.2026','fuente_web':URL,'fuente_pdf':'./data/curriculos/'+id+'.pdf','review':'pending-visual','presentacion':'\n\n'.join(t for _,t in data[:c]),'competencias':ce,'criterios':criteria,'saberes':blocks,'otros':[],'complementos':[]}
def main():
 ap=argparse.ArgumentParser();ap.add_argument('pdf');ap.add_argument('output');args=ap.parse_args()
 src=pathlib.Path(args.pdf);out=pathlib.Path(args.output);out.mkdir(parents=True,exist_ok=True)
 doc=fitz.open(src)
 assert len(doc)==462 and 'DOGV-C-2026-21842' in doc[0].get_text(), 'No es el documento DOGV esperado'
 data={};report={'source_sha256':hashlib.sha256(src.read_bytes()).hexdigest(),'status':'pending-visual','subjects':{}}
 for spec in SPEC:
  id=spec[0];curr=parse(doc,spec);data[id]=curr
  part=fitz.open();part.insert_pdf(doc,from_page=spec[5],to_page=spec[6]);part.save(out/(id+'.pdf'),garbage=4,deflate=True);part.close()
  counts={'ce':len(curr['competencias']),'criteria':len(curr['criterios']),'blocks':len(curr['saberes']),'items':sum(len(b['items'])+sum(len(s['items']) for s in b['subbloques']) for b in curr['saberes'])}
  report['subjects'][id]=counts
  print(id,counts)
 (out/'curricula.json').write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf-8')
 (out/'audit.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
 print('4 materias extraídas; revisión visual pendiente.')
if __name__=='__main__':main()
