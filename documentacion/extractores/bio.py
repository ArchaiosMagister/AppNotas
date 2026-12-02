import fitz,re,unicodedata,json,pathlib,copy,collections
R=pathlib.Path('/mnt/data/appnotas-fq-r05');O=pathlib.Path('/mnt/data/fq-originals')
SPEC=[('2022','anexos-eso.pdf',15,47,25,[28,29],[(31,1),(32,2),(33,3),(34,4),(35,5)],38,43,44,42371),('2024','eso-2024.pdf',203,245,217,[221],[(225,1),(226,2),(227,3),(228,4),(229,5)],233,239,240,31505)]
# Tables split at page boundary: first table on these pages continues previous block.
CONT={'2022':{32:1,34:3},'2024':{227:2}}
MATRIX24=[['CCL','CTEM','CD','CPSAA'],['CTEM','CD','CPSAA','CC'],['CCL','CP','CTEM'],['CTEM','CC','CCEC'],['CTEM','CPSAA','CC'],['CTEM','CPSAA','CC'],['CTEM','CPSAA','CC','CE','CCEC'],['CTEM','CPSAA','CC','CE','CCEC'],['CTEM','CPSAA','CC','CE','CCEC'],['CTEM','CPSAA','CC','CE'],['CCL','CTEM','CC','CE']]
def clean(x):
 return unicodedata.normalize('NFC',re.sub(r'\s+',' ',re.sub(r'(?<=\w)-\s*\n\s*(?=\w)','',x or '')).strip())
def blocks(D,n):
 return [clean(b[4]) for b in sorted(D[n-1].get_text('blocks'),key=lambda b:(b[1],b[0])) if b[6]==0 and 80<b[1]<790 and clean(b[4]) and not re.fullmatch(r'\d{5}',clean(b[4])) and not clean(b[4]).startswith('Num.')]
def parse(spec):
 v,f,start,end,ceend,mpages,stables,cs,ce,a4,off=spec;D=fitz.open(O/f)
 def pg(p):return {'page':p-start+1,'dogvPage':p+off}
 ce_list=[];intro=[];phase='intro';cur=None
 for n in range(start,ceend+1):
  for t in blocks(D,n):
   if re.match(r'^3\.\s*Conexiones',t):phase='end';break
   if re.fullmatch(r'2\.\s*Competencias espec[ií]ficas',t):phase='ce';continue
   m=re.fullmatch(r'2\.(\d+)\.\s*Competencia espec[ií]fica\s+(\d+)',t)
   if m:
    assert m[1]==m[2];cur={'id':int(m[1]),'enunciado':'','descripcion':'',**pg(n)};ce_list.append(cur);phase='heading';continue
   m=re.match(r'^2\.\d+\.1\.?\s*Descripci[oó]n de la competencia\s*\d*\s*(.*)',t)
   if m:
    phase='desc';t=m[1];
    if not t:continue
   if phase=='intro':intro.append(t)
   elif phase=='heading':cur['enunciado']=clean(cur['enunciado']+' '+t)
   elif phase=='desc':cur['descripcion']+= ('\n\n' if cur['descripcion'] else '')+t
   elif phase=='ce':raise Exception(('unexpected CE',n,t))
  if phase=='end':break
 assert [c['id'] for c in ce_list]==list(range(1,12)),(v,'CE',[(c['id'],c['enunciado'][:40]) for c in ce_list])
 # official matrix; 2024 manually checked visually
 matrix=[]
 for n in mpages:
  for tab in D[n-1].find_tables().tables:
   for row in tab.extract():
    row=[clean(x) for x in row]
    if row[0]=='':keys=row[1:];continue
    if re.fullmatch(r'CE\s*\d+',row[0]):
     assert len(row)==9;matrix.append((int(re.search(r'\d+',row[0]).group()),[k for k,x in zip(keys,row[1:]) if x.upper()=='X'],n))
 assert [r[0] for r in matrix]==list(range(1,12)),matrix
 if v=='2024':assert [r[1] for r in matrix]==MATRIX24,matrix
 for c,(_,keys,n) in zip(ce_list,matrix):c['claves']=keys;c['connectionPages']=[pg(n)['page']]
 # Course-specific basic knowledge tables. Verify column marks are X/empty exclusively.
 titles={'2022':['Metodología de la ciencia','El cuerpo humano y los hábitos saludables','Los seres vivos','La Tierra','Sostenibilidad'],'2024':['METODOLOGÍA DE LA CIENCIA','CUERPO HUMANO Y HÁBITOS SALUDABLES','LOS SERES VIVOS','La Tierra','Ecología y sostenibilidad']}[v]
 sab={y:{i:{'codigo':str(i),'titulo':titles[i-1],'items':[],**pg(n)} for n,i in stables} for y in [1,3]}
 for n,default in stables:
  for idx,tab in enumerate(D[n-1].find_tables().tables):
   block=CONT[v].get(n,default) if idx==0 else default
   for row in tab.extract():
    row=[clean(x) for x in row];assert len(row)==3
    if row[0]=='Saberes básicos' or not row[0]:continue
    assert all(x.upper() in ('','X') for x in row[1:]),(v,n,row)
    for y,x in zip([1,3],row[1:]):
     if x:sab[y][block]['items'].append({'texto':row[0],**pg(n)})
 # evaluation criteria tables, append split rows only to the same previous cell/column
 crit={1:[],3:[]}
 for n in range(cs,ce+1):
  for tab in D[n-1].find_tables().tables:
   for row in tab.extract():
    row=[clean(x) for x in row];assert len(row)==2
    if 'curso de la ESO' in row[0] and 'curso de la ESO' in row[1]:continue
    for y,t in zip([1,3],row):
     if not t:continue
     m=re.match(r'^(\d+)\.(\d+)\.?\s*[-–]?\s*(.*)$',t)
     if m:crit[y].append({'codigo':m[1]+'.'+m[2],'competencia':int(m[1]),'texto':m[3],**pg(n)})
     else:
      assert crit[y],(v,n,t);crit[y][-1]['texto']+=' '+t
 for y,vals in crit.items():
  for k in range(1,12):
   codes=[x['codigo'] for x in vals if x['competencia']==k];assert [int(c.split('.')[1]) for c in codes]==list(range(1,len(codes)+1)),(v,y,k,codes)
 # 4th year adenda: headings and bullet lists, preserving page references
 b4=[];c4=[];current=None;mode='sab';item=None
 for n in range(a4,end+1):
  # split bullets even when several in one PDF block
  for t in blocks(D,n):
   if t.startswith('BIOLOGÍA Y GEOLOGÍA') or t=='SABERES BÁSICOS':continue
   if t.startswith('CRITERIOS DE EVALUACIÓN'):
    mode='crit';current=None;item=None;t=t[len('CRITERIOS DE EVALUACIÓN'):].strip()
    if not t:continue
   for t in re.split(r'(?<= )(?=•\s)|(?<= )(?=CE\s*\d+(?:\s|$))',t):
    t=t.strip()
    if not t:continue
    if mode=='sab':
     m=re.match(r'^([A-Z])\.\s+(.+)$',t)
     if m:current={'codigo':m[1],'titulo':m[2],'items':[],**pg(n)};b4.append(current);item=None;continue
    else:
     m=re.fullmatch(r'CE\s*(\d+)',t)
     if m:current=int(m[1]);item=None;continue
    if t.startswith('•'):
     assert current is not None,(v,n,t)
     item={'texto':t.lstrip('• ').rstrip('”'),**pg(n)}
     if mode=='sab':current['items'].append(item)
     else:item['competencia']=current;c4.append(item)
    elif item:item['texto']+=' '+t.rstrip('”')
    else:raise ValueError((v,n,mode,t))
 assert b4 and c4 and set(c['competencia'] for c in c4)==set(range(1,11 if v=='2022' else 12)),(v,'4th',[(b['codigo'],len(b['items'])) for b in b4],collections.Counter(c['competencia'] for c in c4))
 pdfname='bio-'+v+'.pdf';part=fitz.open();part.insert_pdf(D,from_page=start-1,to_page=end-1);part.save(R/'data/curriculos'/pdfname,garbage=4,deflate=True);part.close()
 out={}
 for y in [1,3,4]:
  key=f'bio{y}-{v}';b=b4 if y==4 else [b for b in sab[y].values() if b['items']];criteria=c4 if y==4 else crit[y]
  out[key]={'id':key,'titulo':f'Biología y Geología {y}.º ESO','curso':f'{y}.º ESO','version':v,'estado':'vigente','norma':'Decreto '+('107/2022, DOGV 9403, 11.08.2022' if v=='2022' else '66/2024, DOGV 9878, 26.06.2024'),'fuente_web': 'https://dogv.gva.es/datos/'+('2022/08/11/pdf/2022_7573.pdf' if v=='2022' else '2024/06/26/pdf/2024_6134.pdf'),'fuente_pdf':'./data/curriculos/'+pdfname,'review':'pending-visual','presentacion':'\n\n'.join(intro),'competencias':copy.deepcopy(ce_list),'criterios':criteria,'saberes':b,'complementos':[{'titulo':'Conexiones normativas','texto':'Las competencias y sus conexiones proceden de la matriz oficial del decreto. Los saberes y criterios de 1.º y 3.º se separan conforme a las columnas originales. Los de 4.º proceden de la adenda. La explicación completa de las conexiones y situaciones de aprendizaje se conserva en el PDF.'}]}
  if v=='2022' and y==4:
   out[key]['complementos'].append({'titulo':'Advertencia sobre la numeración original','texto':'La adenda de 2022 numera sus criterios CE1–CE10, mientras que el apartado principal tiene once competencias. Se mantiene la numeración literal; no se establece una equivalencia automática. El Decreto 66/2024 publica una adenda de once CE.'})
   out[key]['legacyCriterionMismatch']=True
  print(key,len(ce_list),len(criteria),sum(len(b['items']) for b in b),collections.Counter(x['competencia'] for x in criteria))
 return out
out={}
for spec in SPEC:
 try:out.update(parse(spec))
 except Exception as e:print('FAILED',spec[0],repr(e))
pathlib.Path('/mnt/data/fq-r05-work/bio.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
