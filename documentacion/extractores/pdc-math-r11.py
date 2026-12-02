"""Generate *reference only* mathematics cards for PDC, from the bundled DOGV extracts.
No common PDC matrix or grading configuration is inferred. Page references are PDF-local.
Requires PyMuPDF. Reconstitutes split table cells by column, never by running text order.
"""
import fitz, json, pathlib, re, unicodedata, copy
ROOT=pathlib.Path(__file__).resolve().parents[2]; APP=ROOT/'dist-fq'; OUT=APP/'src/pdc-math-data.js'
SPEC={'2022':(12,14,24,25,30,42645,3,2),'2024':(16,19,31,33,40,31751,4,3)}
def clean(s):
 return unicodedata.normalize('NFC',re.sub(r'\s+',' ',re.sub(r'(?<=\w)-\s*\n\s*(?=\w)','',s or '')).strip())
def blocks(p):
 return [(b[1],clean(b[4])) for b in sorted(p.get_text('blocks'),key=lambda b:(b[1],b[0])) if b[6]==0 and clean(b[4]) and not clean(b[4]).startswith(('Num.','Núm.'))]
def parse(v,spec):
 mp,ss,se,cs,ce,base,sc,cc=spec; pdf=f'matematicas-{v}.pdf';doc=fitz.open(APP/'data/curriculos'/pdf)
 def pg(n):return {'page':n,'dogvPage':base+n}
 intro=[];comps=[];phase='intro';current=None
 for n in range(1,mp):
  for _,t in blocks(doc[n-1]):
   if re.match(r'^3\.\s*Conexiones de las competencias',t):phase='end';break
   if re.fullmatch(r'2\.\s*Competencias específicas del área de matemáticas\.?',t):phase='heading';continue
   m=re.match(r'^2\.(\d+)\.\s*Competencia específica\s+(\d+)\.?\s*(.*)$',t)
   if m:
    assert m[1]==m[2];current={'id':int(m[1]),'enunciado':m[3],'descripcion':'',**pg(n)};comps.append(current);phase='heading';continue
   m=re.match(r'^2\.\d+\.1\.\s*Descripción de la competencia\.?\s*(.*)$',t)
   if m:phase='description';t=m[1];
   if not t:continue
   if phase=='intro':intro.append(t)
   elif phase=='heading':
    assert current is not None,(v,n,t)
    current['enunciado']=clean(current['enunciado']+' '+t)
   elif phase=='description':
    current['descripcion']+= ('\n\n' if current['descripcion'] else '')+t;current['descriptionEndPage']=n
  if phase=='end':break
 assert [c['id'] for c in comps]==list(range(1,9)) and all(c['enunciado'] and c['descripcion'] for c in comps), (v,comps)
 matrix=doc[mp-1].find_tables().tables;assert len(matrix)==1
 rows=matrix[0].extract();keys=rows[0][1:];assert keys[0]=='CCL' and keys[-1]=='CCEC' and len(keys)==8
 assert len(rows)==9
 for c,r in zip(comps,rows[1:]):
  assert r[0].replace(' ','')=='CE'+str(c['id']) and all((x or '').strip() in ('','X') for x in r[1:]),(v,r)
  c['claves']=[k for k,x in zip(keys,r[1:]) if x=='X'];c['connectionPages']=[mp]
 # Preserve different columns for 3rd, 4th A and 4th B. 2024 also contains 2nd (not a PDC year).
 labels=['3','4a','4b'];indices=range(sc-3+1,sc+1);sab={k:[] for k in labels};currentBlock=0;sub=None;marked=0
 for n in range(ss,se+1):
  page=doc[n-1];events=[]
  for y,t in blocks(page):
   m=re.match(r'^4\.\d+\.\s*Bloque\s+(\d+)\.\s*(.+)$',t)
   if m:events.append((y,0,(m[1],m[2])))
  for tab in page.find_tables().tables:events.append((tab.bbox[1],1,tab.extract()))
  for y,kind,obj in sorted(events,key=lambda e:(e[0],e[1])):
   if kind==0:
    idx,title=obj;assert int(idx)==currentBlock+1,(v,n,obj);currentBlock=int(idx);sub=None
    for k in labels:sab[k].append({'codigo':idx,'titulo':title,'items':[],'subbloques':[],**pg(n)})
    continue
   assert currentBlock,(v,n)
   for r in obj:
    assert len(r)==sc+1,(v,n,r)
    t=clean(r[0]);marks=[clean(x) for x in r[1:]]
    if t.upper()=='SABERES BÁSICOS':continue
    if re.match(r'^\d+\.\s+[A-ZÁÉÍÓÚÑ]',t) and not any(marks):
     assert currentBlock==1,(v,n,t);code,title=t.split('.',1);sub=code
     for k in labels:sab[k][-1]['subbloques'].append({'codigo':str(currentBlock)+'.'+code,'titulo':title.strip(),'items':[],**pg(n)})
     continue
    assert t and all(x in ('','X') for x in marks) and any(marks),(v,n,r)
    for k,j in zip(labels,indices):
     if r[j]=='X':
      dest=sab[k][-1]['subbloques'][-1] if sub else sab[k][-1];dest['items'].append({'texto':t,**pg(n)});marked+=1
 assert currentBlock==8
 crit={'3':[],'4':[]};criteria_cols=[cc-2,cc-1]
 for n in range(cs,ce+1):
  for tab in doc[n-1].find_tables().tables:
   for r in tab.extract():
    assert len(r)==cc,(v,n,r)
    if all(re.fullmatch(r'[234]\s*[º°]\s*ESO',clean(x),re.I) for x in r):continue
    for k,j in zip(crit,criteria_cols):
     t=clean(r[j]);
     if not t:continue
     m=re.match(r'^(\d+)\.(\d+)\.\s*(.+)$',t)
     if m:crit[k].append({'codigo':m[1]+'.'+m[2],'competencia':int(m[1]),'texto':m[3],**pg(n)})
     else:
      assert crit[k],(v,n,t);prev=crit[k][-1];assert prev['page']<n,(v,n,t);prev['texto']+=' '+t;prev['endPage']=n
 for k,items in crit.items():
  for j in range(1,9):
   seq=[int(x['codigo'].split('.')[1]) for x in items if x['competencia']==j];assert seq==list(range(1,len(seq)+1)) and seq,(v,k,j,seq)
 records={}
 for k in labels:
  year=k[0];mode=k[1:].upper();title=f'Matemáticas {year}.º ESO'+(f' · modalidad {mode}' if mode else '')
  id=f'math{k}-{v}';blocks_=sab[k]
  for b in blocks_:
   b['subbloques']=[s for s in b['subbloques'] if s['items']]
  records[id]={'id':id,'titulo':title,'curso':year+'.º ESO','version':v,'estado':'vigente','norma':'Decreto '+('107/2022, DOGV 9403, 11.08.2022' if v=='2022' else '66/2024, DOGV 9878, 26.06.2024'),'fuente_web': 'https://dogv.gva.es/datos/'+('2022/08/11/pdf/2022_7573.pdf' if v=='2022' else '2024/06/26/pdf/2024_6134.pdf'),'fuente_pdf':'./data/curriculos/'+pdf,'evaluationReview':'reference-only','presentacion':'\n\n'.join(intro),'competencias':copy.deepcopy(comps),'criterios':copy.deepcopy(crit[year]),'saberes':blocks_,'complementos':[{'titulo':'Uso en el ámbito científico','texto':'Referencia de Matemáticas del decreto, no catálogo oficial de un ámbito integrado. Los criterios de 4.º son comunes a las dos modalidades; los saberes se distinguen según las columnas A y B. La concreción del ámbito corresponde a su programación docente. Transcripción estructurada pendiente de cotejo visual integral.'}]}
  print(id, 'CE',len(comps),'criterios',len(crit[year]),'saberes',sum(len(b['items'])+sum(len(s['items']) for s in b['subbloques']) for b in blocks_))
 return records
if __name__=='__main__':
 data={}
 for v,s in SPEC.items():data.update(parse(v,s))
 OUT.write_text('// Referencias de Matemáticas para PDC, nunca catálogo evaluable del ámbito.\nexport const PDC_MATH=Object.freeze('+json.dumps(data,ensure_ascii=False,separators=(',',':'))+');\n')
