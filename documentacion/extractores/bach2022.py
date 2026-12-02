import fitz,re,unicodedata,json,pathlib,collections
R=pathlib.Path('/mnt/data/appnotas-fq-r05'); O=pathlib.Path('/mnt/data/fq-originals'); D=fitz.open(O/'bach-2022.pdf')
M={0x69:'á',0x70:'é',0x74:'í',0x79:'ó',0x7e:'ú',0x78:'ñ',0x81:'ü',0xcb:'Í',0xc8:'Á',0xcf:'Ó',0x9e:'º',0xb3:'“',0xb4:'”',0xa2:'¿',0x87:'•',0x20:' ',0x358:'.',0x3ef:'3',0x3f3:'7'}
def clean(x):return unicodedata.normalize('NFC',re.sub(r'\s+',' ',x)).strip()
def dec(s):return ''.join(M.get(ord(c),chr(ord(c)+29) if 3<=ord(c)<=97 else c) for c in s)
def rows(doc,start,end,encoded=False):
 result=[]
 for n in range(start,end+1):
  p=doc[n-1]
  for b in sorted(p.get_text('dict')['blocks'],key=lambda x:(x['bbox'][1],x['bbox'][0])):
   if 'lines' not in b or (doc==D and b['bbox'][1]<95):continue
   lines=[]
   for l in b['lines']:
    spans=[]
    for s in l['spans']:
     t=s['text'];font=s['font']
     if font.startswith('Symbol') and clean(t) in ('x','\x78','\x10','-'):t='• '
     elif encoded and font.startswith('Arial'):t=dec(t)
     elif encoded and font.startswith('Calibri') and '\x03' in t:t=dec(t)
     spans.append(t)
    t=clean(''.join(spans));
    if t and not t.startswith('Num. 9404') and not re.fullmatch(r'4[34]\d{3}',t):lines.extend(x.strip() for x in re.split(r'(?<= )(?=• )',t.replace('\x10 ','- ')) if x.strip())
   if not lines:continue
   # PDF joins multiple list items or numbered subheadings into a block. Split by actual line starts.
   accum=''
   for l in lines:
    if re.match(r'^(?:\d+\.\d+\.|[•–-]\s|x\s)',l) and accum:
     result.append((n,accum));accum=l
    else:accum=clean(accum+' '+l)
   if accum:result.append((n,accum))
 return [(p,x.strip()) for p,t in result for x in re.split(r'(?<= )(?=• )',t) if x.strip()]
# Key links only where explicitly stated for each CE in description. CG CE3 discussion also names CE4.
# Map is filled below after inspecting the exact descriptions; do not infer missing links.
LINKS={
 'cg-2022':[['CPSAA','CC','CCL'],['CCEC'],['CCL','CP','CD'],['CCL','CP','CD'],['CPSAA','CC','CE'],['CPSAA','CC','CE']],
 'fq1bach-2022':[['CCEC'],['CE','CC'],['CCL'],['CC'],['CE','CC']],
 'fisica-2022':[['STEM','CE','CPSAA'],['STEM','CPSAA'],['CCL','STEM','CD'],['STEM','CD'],['STEM','CC','CCEC'],['CCL','CCEC','STEM']],
 'quimica-2022':[['STEM','CPSAA','CE'],['STEM','CCEC','CD'],['CC','CE'],['STEM','CD','CP'],['STEM','CC','CE','CCEC']],
 'experimental-2022':[['STEM','CPSAA'],['STEM','CE'],['STEM','CPSAA'],['STEM','CCL'],['STEM','CCL']]
}
SPECS=[('cg-2022','Ciencias Generales','2.º Bachillerato',703,714,6,5),('fq1bach-2022','Física y Química I','1.º Bachillerato',859,867,5,7),('fisica-2022','Física','2.º Bachillerato',868,875,6,4),('quimica-2022','Química','2.º Bachillerato',876,882,5,4),('experimental-2022','El Trabajo Experimental en Física y Química','2.º Bachillerato',1518,1524,5,6)]

def parse(spec):
 id,title,course,start,end,nce,nb=spec
 # FQ I has a separately published clean GVA copy; use it, compare with full DOGV for audit.
 doc=D; a,b=start,end;encoded=start<1000
 if id=='fq1bach-2022':doc=fitz.open(O/'fq1bach-2022.pdf');a,b=1,len(doc);encoded=False
 lines=rows(doc,a,b,encoded)
 if id=='fq1bach-2022':
  print('FQ source clean',len(lines))
 # Find exact section headings.
 def at(regex):
  found=[i for i,(p,t) in enumerate(lines) if re.match(regex,t,re.I)];assert len(found)==1,(id,regex,found);return found[0]
 c=at(r'^\d+\.\s*Competencias específicas\.?$');s=at(r'^\d+\.\s*Saberes básicos\.?$');cr=at(r'^\d+\.\s*Criterios de evaluación\.?$');situ=[i for i,(p,t) in enumerate(lines) if re.match(r'^\d+\.\s*Situaciones de aprendizaje',t,re.I)]
 sp=situ[0] if situ else cr
 assert c<s<sp<=cr
 def pg(p):return {'page':p-a+1,'dogvPage':start+(p-a)+43158}
 ce=[];curr=None;mode='head'
 for p,t in lines[c+1:s]:
  m=re.match(r'^\d+\.(\d+)\.\s*Competencia(?: específica)?\s+\d+\.?$',t,re.I)
  if m:curr={'id':int(m[1]),'enunciado':'','descripcion':'','claves':LINKS[id][int(m[1])-1],**pg(p)};ce.append(curr);mode='head';continue
  if re.match(r'^\d+\.\d+\.1\.?\s*Descripción de la competencia',t,re.I):mode='desc';continue
  if not curr:
   if id=='experimental-2022' and t.startswith('Todas las competencias específicas'):continue
   raise ValueError((id,'unexpected CE content',t))
  if id=='quimica-2022' and mode=='head' and curr['enunciado']:mode='desc'
  k='enunciado' if mode=='head' else 'descripcion';curr[k]+=('\n\n' if curr[k] else '')+t
 assert [x['id'] for x in ce]==list(range(1,nce+1)),(id,[(x['id'],x['enunciado']) for x in ce])
 # numbered criteria, preserve official 3-part code
 criteria=[];cur=None
 for p,t in lines[cr+1:]:
  m=re.match(r'^(\d+\.([1-9]\d*)\.([1-9]\d*))\.?\s*[-–]?\s*(.+)$',t)
  if m:
   cur={'codigo':m[1],'competencia':int(m[2]),'texto':m[4],**pg(p)};criteria.append(cur);continue
  if re.match(r'^\d+\.\d+\.\s*Competencia',t,re.I) or re.match(r'^CE\s*\d+\s*[.:]',t,re.I):cur=None;continue
  if cur:cur['texto']+=' '+t
  elif t and not re.match(r'^\d+º?\s*(de )?[Bb]achillerato',t):print('criterion heading ignored',id,p,t[:100])
 for k in range(1,nce+1):
  codes=[x['codigo'] for x in criteria if x['competencia']==k];assert codes and [int(x.split('.')[-1]) for x in codes]==list(range(1,len(codes)+1)),(id,k,codes)
 # Saberes: retain introductory paragraph as complement, separate numbered or bulleted records.
 blocks=[];block=None;sub=None;item=None;intro=[]
 for p,t in lines[s+1:sp]:
  m=re.match(r'^\d+\.\d+\.\s*Bloque\s*(\d+)\s*[:.]?\s*(.+)$',t,re.I)
  if m:block={'codigo':m[1],'titulo':m[2],'items':[],'subbloques':[],**pg(p)};blocks.append(block);sub=None;item=None;continue
  if not block:intro.append(t);continue
  m=re.match(r'^(\d+\.\d+\.\d+)\.\s*(.+)$',t)
  if m and id=='fisica-2022':sub={'codigo':m[1],'titulo':m[2],'items':[],**pg(p)};block['subbloques'].append(sub);item=None;continue
  if id=='quimica-2022' and not re.match(r'^[•–-]\s',t):sub={'codigo':block['codigo']+'.'+str(len(block['subbloques'])+1),'titulo':t,'items':[],**pg(p)};block['subbloques'].append(sub);item=None;continue
  if m or re.match(r'^[•–-]\s|^x\s',t):
   text=m[2] if m else re.sub(r'^[•–x-]\s+','',t)
   item={'texto':text,**pg(p)}; 
   if m:item['codigo']=m[1]
   (sub or block)['items'].append(item);continue
  if item:item['texto']+=' '+t
  else:
   item={'texto':t,**pg(p)};(sub or block)['items'].append(item)
 assert len(blocks)==nb,(id,'blocks',[(b['codigo'],b['titulo']) for b in blocks])
 assert all(b['items'] or b['subbloques'] for b in blocks)
 # Original PDF extract, no modifications to the pages.
 pdfname=id+'.pdf';part=fitz.open();part.insert_pdf(doc,from_page=a-1,to_page=b-1);part.save(R/'data/curriculos'/pdfname,garbage=4,deflate=True);part.close()
 complements=[{'titulo':'Introducción a los saberes básicos','texto':'\n\n'.join(intro)}]
 if situ:complements.append({'titulo':'Situaciones de aprendizaje','texto':'\n\n'.join(t for p,t in lines[sp+1:cr])})
 complements.append({'titulo':'Conexiones con competencias clave','texto':'La normativa de 2022 describe las conexiones en el texto de cada competencia. Las etiquetas de esta candidata recogen relaciones explícitas; no se han trasladado automáticamente las matrices de 2026. Pendientes de cotejo completo.'})
 return {'id':id,'titulo':title,'curso':course,'version':'2022','estado':'vigente','norma':'Decreto 108/2022, DOGV 9404, 12.08.2022','fuente_web':'https://dogv.gva.es/datos/2022/08/12/pdf/2022_7578.pdf','fuente_pdf':'./data/curriculos/'+pdfname,'review':'pending-visual','presentacion':'\n\n'.join(t for p,t in lines[:c]),'competencias':ce,'criterios':criteria,'saberes':blocks,'complementos':complements}

if __name__=='__main__':
 out={}
 for spec in SPECS:
  try:
   d=parse(spec);out[spec[0]]=d;print(spec[0],len(d['competencias']),len(d['criterios']),len(d['saberes']))
  except Exception as e:print('FAILED',spec[0],repr(e))
 pathlib.Path('/mnt/data/fq-r05-work/bach2022.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
