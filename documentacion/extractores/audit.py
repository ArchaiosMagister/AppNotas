import fitz,re,unicodedata,json,pathlib,collections,sys
from bach2022 import rows, D
P=pathlib.Path('/mnt/data/appnotas-fq-r05'); W=pathlib.Path('/mnt/data/fq-r05-work')
s=(P/'src/curriculum-data.js').read_text();data=json.loads(s[s.index('({')+1:s.rindex(');')]);data.update(json.loads((W/'bach2022.json').read_text()));data.update(json.loads((W/'bio.json').read_text()))
def norm(s):
 return re.sub(r'[\W_]+','',unicodedata.normalize('NFKC',s or '').casefold())
def flatten(x):
 if isinstance(x,str):yield x
 elif isinstance(x,list):
  for y in x:yield from flatten(y)
 elif isinstance(x,dict):
  for y in x.values():yield from flatten(y)
report={};cache={}
for k,v in data.items():
 doc=fitz.open(P/v['fuente_pdf'].removeprefix('./'));enc=k in ('cg-2022','fisica-2022','quimica-2022')
 # Independent full-text search across the extract; for legacy font use decoded span extraction.
 if enc:
  # rows() treats input as encoded and removes standalone page number; pages have same font codes.
  texts=[norm(' '.join(t for _,t in rows(doc,i+1,i+1,True))) for i in range(len(doc))]
 else:texts=[norm(re.sub(r"Núm\. 10396 / 02\.07\.2026\n\d+ / 462\nCVE: DOGV-C-2026-21842\nhttps://dogv\.gva\.es/\n", "", p.get_text())) for p in doc]
 combined=''.join(texts)
 # Search criterion cells by separate columns as a second route for tables.
 coltext=[]
 if k.startswith(('fq2-','fq3-','fq4-','bio')):
  if v['fuente_pdf'] not in cache:
   tables=[tab.extract() for i,p in enumerate(doc) if i>=9 for tab in p.find_tables().tables]
   coltext=[norm(t) for table in tables for row in table for t in row if t]
   for i in range(3):coltext.append(''.join(norm(r[i]) for table in tables for r in table if len(r)>i and r[i]))
   cache[v['fuente_pdf']]=coltext
  coltext=cache[v['fuente_pdf']]
 ce_bad=[];cr_bad=[];sab_bad=[]
 for x in v['competencias']:
  assert 1<=x['page']<=len(doc)
  t=norm(x['enunciado'])
  if t not in combined:ce_bad.append(x['id'])
 for i,x in enumerate(v['criterios']):
  assert 1<=x['page']<=len(doc)
  t=norm(x['texto']);
  if t not in combined and not any(t in col for col in coltext):cr_bad.append(x.get('codigo',str(i+1)))
 for b in v['saberes']:
  for x in b.get('items',[])+[i for sub in b.get('subbloques',[]) for i in sub['items']]:
   assert 1<=x['page']<=len(doc)
   t=norm(x['texto'])
   if t not in combined and not any(t in col for col in coltext):sab_bad.append(x['texto'][:80])
 # every source ref and stable key validated; no controls
 assert set(x['competencia'] for x in v['criterios'])<=set(x['id'] for x in v['competencias'])
 assert not any(re.search(r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]',x) for x in flatten(v)),k
 report[k]={'ce':len(v['competencias']),'criteria':len(v['criterios']),'saberes':sum(len(b.get('items',[]))+sum(len(s['items']) for s in b.get('subbloques',[])) for b in v['saberes']),'ce_not_matched':ce_bad,'criteria_not_matched':cr_bad,'saberes_not_matched':sab_bad}
 print(k,report[k],flush=True)
(W/'audit.json').write_text(json.dumps(report,ensure_ascii=False,indent=2));(W/'all.json').write_text(json.dumps(data,ensure_ascii=False,indent=2))
