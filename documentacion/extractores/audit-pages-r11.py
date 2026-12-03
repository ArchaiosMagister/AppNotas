"""Verify the cited PDF page(s) of every CE heading, description, criterion and saber.
Normalized text contrast; not a full literal or visual certification. ESO cross-page
cells are reconstructed only within their original column. No changes without --annotate.
"""
import argparse, fitz, json, pathlib, re, unicodedata, collections, hashlib
ROOT=pathlib.Path(__file__).resolve().parents[2]; P=ROOT/'dist-fq';
M={0x69:'á',0x70:'é',0x74:'í',0x79:'ó',0x7e:'ú',0x78:'ñ',0x81:'ü',0xcb:'Í',0xc8:'Á',0xcf:'Ó',0x9e:'º',0xb3:'“',0xb4:'”',0xa2:'¿',0x87:'•',0x20:' ',0x358:'.',0x3ef:'3',0x3f3:'7'}
ENCODED={'cg-2022','fisica-2022','quimica-2022'}
def dec(s):return ''.join(M.get(ord(c),chr(ord(c)+29) if 3<=ord(c)<=97 else c) for c in s)
def norm(s):return re.sub(r'[\W_]+','',unicodedata.normalize('NFKC',s or '').casefold())
def pagetext(p,enc):
 lines=[]
 for b in sorted(p.get_text('dict')['blocks'],key=lambda x:(x['bbox'][1],x['bbox'][0])):
  if 'lines' not in b:continue
  for l in b['lines']:
   t=''.join(dec(s['text']) if enc and (s['font'].startswith('Arial') or s['font'].startswith('Calibri') and '\x03' in s['text']) else s['text'] for s in l['spans']).strip()
   if not t or re.match(r'^(?:N[uú]m\.\s*\d+|CVE:|https://dogv|\d+ / \d+|(?:3[12]|4[234])\d{3}$)',t):continue
   lines.append(t)
 return '\n'.join(lines)
def get_data(p):
 s=p.read_text();return json.loads(s[s.index('({')+1:s.rindex(');')])
def set_data(p,d):
 s=p.read_text();a=s.index('({')+1;b=s.rindex(');');p.write_text(s[:a]+json.dumps(d,ensure_ascii=False,separators=(',',':'))+s[b:])
parser=argparse.ArgumentParser();parser.add_argument('--annotate',action='store_true');args=parser.parse_args()
paths=[P/'src/curriculum-data.js',P/'src/pdc-math-data.js'];datasets=[get_data(p) for p in paths];data={k:v for d in datasets for k,v in d.items()};cache={};report={'method':'Normalized textual contrast within the cited page, adjacent pages, and same-column continuation for tables. Math references are not evaluable PDC curricula. Not a complete literal/visual certificate.','records':{},'files':{}}
for k,v in data.items():
 name=v['fuente_pdf'].removeprefix('./')
 if name not in cache:
  doc=fitz.open(P/name);pages=[];tables=[]
  for i,p in enumerate(doc):
   t=norm(pagetext(p,k in ENCODED));ts=[t];tt=[]
   if name.endswith(('fq-eso-2022.pdf','bio-2022.pdf','bio-2024.pdf','matematicas-2022.pdf','matematicas-2024.pdf')) and i>=9:
    for table in p.find_tables().tables:
     tab=table.extract();tt.append(tab);ts.extend(norm(x) for r in tab for x in r if x);ts.extend(''.join(norm(r[j]) for r in tab if j<len(r)) for j in range(max(map(len,tab),default=0)))
   pages.append(ts);tables.append(tt)
  cache[name]=(pages,tables);report['files'][name]={'sha256':hashlib.sha256((P/name).read_bytes()).hexdigest(),'pages':len(doc)}
 pages,tables=cache[name];counts=collections.Counter();spans=[];fail=[]
 rows=[('ce',x,'enunciado') for x in v['competencias']]+[('cr',x,'texto') for x in v['criterios']]+[('sb',x,'texto') for b in v['saberes'] for x in b.get('items',[])+[i for sub in b.get('subbloques',[]) for i in sub['items']]]
 for kind,x,field in rows:
  t=norm(x[field]);i=x['page']-1;counts[kind]+=1;end=None;method=None
  if any(t in a for a in pages[i]):end=i;method='page'
  elif i+1<len(pages) and t in pages[i][0]+pages[i+1][0]:end=i+1;method='adjacent prose pages'
  elif i+1<len(pages) and kind=='cr' and tables[i] and tables[i+1]:
   # Only matching the last row in the same column to the first continuation row.
   first=tables[i][-1][-1];second=tables[i+1][0][0]
   if len(first)==len(second):
    for j,(a,b) in enumerate(zip(first,second)):
     if a and b and not re.match(r'^\s*\d+\.\d+',b) and t in norm(a)+norm(b):end=i+1;method=f'continuation column {j+1}';break
  if end is None:fail.append({'kind':kind,'page':i+1,'text':x[field][:200]});continue
  counts['matched']+=1
  if end>i:
   spans.append({'kind':kind,'page':i+1,'endPage':end+1,'method':method,'code':x.get('codigo',x.get('id')),'text':x[field][:150]})
   if args.annotate:x['endPage']=end+1
   elif x.get('endPage')!=end+1:fail.append({'kind':kind,'page':i+1,'missingEndPage':end+1,'text':x[field][:150]})
 for ce in v['competencias']:
  counts['desc']+=1;heading=norm(ce['enunciado']);desc=norm(ce['descripcion']);start=ce['page']-1;end=None
  for j in range(start,min(start+8,len(pages))):
   full=''.join(p[0] for p in pages[start:j+1]);pos=full.find(heading)
   if pos>=0 and full.find(desc,pos+len(heading))>=0:end=j;break
  if end is None:fail.append({'kind':'desc','page':start+1,'ce':ce['id']});continue
  counts['descMatched']+=1
  if args.annotate:ce['descriptionEndPage']=end+1
  elif ce.get('descriptionEndPage')!=end+1:fail.append({'kind':'desc','page':start+1,'ce':ce['id'],'expectedEnd':end+1})
 report['records'][k]={'counts':dict(counts),'spans':spans,'fail':fail};print(k,dict(counts),'fail',len(fail))
report['totals']=dict(sum((collections.Counter(x['counts']) for x in report['records'].values()),collections.Counter()))
report['totals']['fail']=sum(len(x['fail']) for x in report['records'].values());report['totals']['spanningEntries']=sum(len(x['spans']) for x in report['records'].values())
(ROOT/'documentacion/audit-pages-r11.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
print(report['totals'])
if report['totals']['fail']:raise SystemExit('Page audit failed; no data written')

# Supplementary review: conservative literal comparison and structural integrity.
# Keep the existing normalized audit and its report unchanged.
def literal(s):
 return re.sub(r'\s+',' ',unicodedata.normalize('NFKC',s or '')).strip()

literal_report={'method':'NFKC and whitespace only; case, punctuation, accents and word boundaries retained. Unmatched text is a review candidate, not a proven error. No automatic corrections.','records':{},'files':report['files'],'visualCertified':False}
structural_errors=[]
literal_cache={}
for k,v in data.items():
 name=v['fuente_pdf'].removeprefix('./')
 pages,tables=cache[name]
 if name not in literal_cache:
  with fitz.open(P/name) as pdf:
   literal_cache[name]=[literal(pagetext(p,k in ENCODED)) for p in pdf]
 raw=literal_cache[name]
 counts=collections.Counter();queue=[];evidence=[];seen=set()
 ids={str(c['id']) for c in v['competencias']}
 if len(ids)!=len(v['competencias']):structural_errors.append([k,'duplicate CE identifier'])
 codes=[x['codigo'] for x in v['criterios'] if x.get('codigo')]
 if len(codes)!=len(set(codes)):structural_errors.append([k,'duplicate explicit criterion code'])
 rows=[('ce',x,'enunciado') for x in v['competencias']]+[('desc',x,'descripcion') for x in v['competencias']]+[('cr',x,'texto') for x in v['criterios']]+[('sb',x,'texto') for b in v['saberes'] for x in b.get('items',[])+[i for sub in b.get('subbloques',[]) for i in sub['items']]]
 for kind,x,field in rows:
  counts[kind]+=1
  first=x['page'];last=x.get('descriptionEndPage',first) if kind=='desc' else x.get('endPage',first)
  needle=literal(x[field])
  key=(kind,str(x.get('competencia','')) if kind=='cr' else '',needle.casefold())
  if not needle or (kind!='desc' and key in seen):structural_errors.append([k,kind,'empty or duplicate text',first])
  seen.add(key)
  if kind=='cr' and str(x.get('competencia')) not in ids:structural_errors.append([k,'orphan criterion',x.get('competencia')])
  if not x.get('dogvPage'):structural_errors.append([k,kind,'missing DOGV page',first])
  if not 1<=first<=last<=len(pages):
   structural_errors.append([k,kind,'invalid pages',first,last]);continue
  candidates=[literal(' '.join(raw[first-1:last]))]
  if kind!='desc':
   for tab in tables[first-1]:
    candidates.extend(literal(a) for row in tab for a in row if a)
    candidates.extend(literal(' '.join(row[j] or '' for row in tab if j<len(row))) for j in range(max(map(len,tab),default=0)))
   if last>first and kind=='cr' and tables[first-1] and tables[last-1]:
    a=tables[first-1][-1][-1];b=tables[last-1][0][0]
    if len(a)==len(b):candidates.extend(literal(x+' '+y) for x,y in zip(a,b) if x and y)
  if any(needle in t for t in candidates):counts['matched']+=1
  else:queue.append({'kind':kind,'page':first,'endPage':last,'code':x.get('codigo',x.get('id')),'competence':x.get('competencia'),'text':x[field]})
 for ce in v['competencias']:
  for p in ce.get('connectionPages',[]):
   if not isinstance(p,int) or not 1<=p<=len(pages):structural_errors.append([k,'connection page',ce['id'],p])
  for ev in ce.get('connectionEvidence',[]):
   first,last=ev['page'],ev['endPage']
   matched=1<=first<=last<=len(pages) and norm(ev['texto']) in ''.join(p[0] for p in pages[first-1:last])
   counts['connectionPassages']+=1;counts['connectionPassagesMatched']+=int(matched)
   if not matched:structural_errors.append([k,'connection passage not found on cited pages',ce['id'],first,last])
   evidence.append({'ce':ce['id'],'page':first,'endPage':last,'matched':matched,'claves':ev['claves']})
 literal_report['records'][k]={'counts':dict(counts),'reviewQueue':queue,'connectionEvidence':evidence,'unnumberedCriteria':sum(not x.get('codigo') for x in v['criterios'])}
literal_report['totals']=dict(sum((collections.Counter(x['counts']) for x in literal_report['records'].values()),collections.Counter()))
literal_report['totals']['reviewQueue']=sum(len(x['reviewQueue']) for x in literal_report['records'].values())
literal_report['structuralErrors']=structural_errors
out=ROOT/'browser-results';out.mkdir(exist_ok=True)
(out/'curriculum-literal-review.json').write_text(json.dumps(literal_report,ensure_ascii=False,indent=2)+'\n')
print('Literal review (not visual certification):',literal_report['totals'],'structuralErrors',len(structural_errors))
if structural_errors:raise SystemExit('Curriculum structure or cited connection evidence failed')


# R0.13.10 — Resolve explicit end-of-line hyphenation without erasing
# punctuation, accents or ordinary internal spaces. Keep strict queue intact.
def locate_source_slice(source,target):
 source=unicodedata.normalize('NFKC',source)
 chars=[];positions=[]
 for i,c in enumerate(source):
  for cc in c.casefold():
   if cc.isalnum():chars.append(cc);positions.append(i)
 needle=norm(target)
 if not needle:return None
 j=''.join(chars).find(needle)
 if j<0:return None
 first,last=positions[j],positions[j+len(needle)-1]+1
 # Preserve adjacent final punctuation rather than normalizing it away.
 while last<len(source) and source[last] in '.,;:!?)]”’':last+=1
 return source[first:last]

def resolve_line_wrap(source,target):
 target=literal(target);decisions=[]
 def join(m):
  joined=m.group(1)+m.group(3);compound=m.group(1)+'-'+m.group(3)
  if re.search(r'(?<!\w)'+re.escape(joined)+r'(?!\w)',target,flags=re.I):chosen=joined
  elif re.search(r'(?<!\w)'+re.escape(compound)+r'(?!\w)',target,flags=re.I):chosen=compound
  else:return m.group(0)
  decisions.append({'source':m.group(0),'resolved':chosen})
  return chosen
 resolved=literal(re.sub(r'([^\W\d_]+)([-‐])\s*\n\s*([^\W\d_]+)',join,source))
 return resolved==target and bool(decisions),decisions

wrap_report={'method':'Source substring located using alphanumeric alignment, then compared with NFKC/whitespace and only explicit hyphen at physical line break. Target-guided choice of compound hyphen or word continuation; all other case, accents, punctuation and ordinary word boundaries retained. Evidence is not full visual review or proof of completeness.','visualCertified':False,'files':report['files'],'records':{},'unresolved':[]}
wrap_cache={}
for k,v in literal_report['records'].items():
 queue=v['reviewQueue'];name=data[k]['fuente_pdf'].removeprefix('./')
 rows=[]
 if queue:
  if name not in wrap_cache:
   with fitz.open(P/name) as pdf:wrap_cache[name]=[pagetext(p,k in ENCODED) for p in pdf]
  raw=wrap_cache[name];_,tables=cache[name]
  for q in queue:
   first,last=q['page']-1,q['endPage']-1
   candidates=['\n'.join(raw[first:last+1])]
   if q['kind']!='desc':
    for tab in tables[first]:
     candidates.extend(a for row in tab for a in row if a)
     candidates.extend('\n'.join(row[j] or '' for row in tab if j<len(row)) for j in range(max(map(len,tab),default=0)))
    if last>first and q['kind']=='cr' and tables[first] and tables[last]:
     a=tables[first][-1][-1];b=tables[last][0][0]
     if len(a)==len(b):candidates.extend(x+'\n'+y for x,y in zip(a,b) if x and y)
   match=None
   for candidate in candidates:
    source=locate_source_slice(candidate,q['text'])
    if source is None:continue
    ok,decisions=resolve_line_wrap(source,q['text'])
    if ok:
     match={'source':source,'decisions':decisions};break
   row={**q,'status':'line-wrap-confirmed' if match else 'unresolved'}
   if match:row.update(match)
   else:wrap_report['unresolved'].append({'dataset':k,**q})
   rows.append(row)
 wrap_report['records'][k]=rows
strict_total=literal_report['totals']['matched']
queue_total=literal_report['totals']['reviewQueue']
resolved_count=sum(r['status']=='line-wrap-confirmed' for rows in wrap_report['records'].values() for r in rows)
wrap_report['totals']={'strictMatches':strict_total,'originalQueue':queue_total,'lineWrapMatches':resolved_count,'remaining':len(wrap_report['unresolved']),'textualMatchesAfterLineWrap':strict_total+resolved_count}
assert resolved_count+len(wrap_report['unresolved'])==queue_total
(out/'curriculum-linewrap-review.json').write_text(json.dumps(wrap_report,ensure_ascii=False,indent=2)+'\n')
print('Line-wrap review (not visual certification):',wrap_report['totals'])
# Never promote unresolved textual discrepancies to a release candidate.
if wrap_report['unresolved']:raise SystemExit('Unresolved literal discrepancies; inspect the line-wrap review artifact')

if args.annotate:
 for p,d in zip(paths,datasets):set_data(p,d)
