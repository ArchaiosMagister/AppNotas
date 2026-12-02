"""Independent normalized textual contrast of descriptions, and exact key-link
rows of ESO matrices and 2026 Bachillerato lists. Reads only bundled extracts.
Requires Python 3 and PyMuPDF. Does not certify literal punctuation, completeness
of sections, or a full manual visual cotejo. Does not modify curricular data.
"""
import fitz, re, unicodedata, json, pathlib, hashlib, subprocess, collections
ROOT=pathlib.Path(__file__).resolve().parents[2]
APP=ROOT/'dist-fq'
DATA=json.loads(subprocess.check_output(['node','--input-type=module','-e',f'import {{CURRICULA}} from {json.dumps((APP/"src/curriculum-data.js").as_uri())}; console.log(JSON.stringify(CURRICULA))'],text=True))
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
def get_matrix(doc,pages):
 rows={};header=None
 for i in pages:
  for table in doc[i].find_tables().tables:
   for r in table.extract():
    if len(r)==9 and r[1]=='CCL': header=r[1:];continue
    if header and len(r)==9 and re.fullmatch('CE\\d+',r[0] or ''):
     assert all((c or '').strip().upper() in ('','X') for c in r[1:]),r
     rows[int(r[0][2:])]=[h for h,c in zip(header,r[1:]) if (c or '').strip().upper()=='X']
 return rows
MATRICES={'fq-eso-2022.pdf':[29,30],'bio-2022.pdf':[13,14],'bio-2024.pdf':[18,19]}
report={'method':'NFKC, casefold, whitespace/punctuation and isolated printed page headers removed; text order preserved. Link rows compared exactly to official matrix or explicit 2026 list. Not an exhaustive visual or literal transcription certificate.','records':{},'files':{},'totals':{}}
cache={};unique_desc=set();unique_links=set();checked=0;total=0
for k,v in DATA.items():
 path=APP/v['fuente_pdf'].removeprefix('./');name=path.name
 if name not in cache:
  with fitz.open(path) as doc:
   text='\n'.join(pagetext(p,k in ENCODED) for p in doc)
   full=norm(text);rows=None;method=None
   if name in MATRICES:
    rows=get_matrix(doc,MATRICES[name]);method='matrix'
   elif k.endswith('-2026'):
    src=' '.join(p.get_text() for p in doc)
    matches=re.findall(r'Esta competencia específica\s+se conecta con las siguientes competencias clave:\s*([^.]+)\.',src,re.I)
    assert len(matches)==len(v['competencias']),(k,len(matches))
    rows={i+1:re.findall(r'\b(?:CCEC|CPSAA|STEM|CCL|CP|CD|CC|CE)\b',x) for i,x in enumerate(matches)};method='explicit-list'
   cache[name]=(full,rows,method)
   report['files'][name]={'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'pages':len(doc),'linkMethod':method,'matrixPages':[x+1 for x in MATRICES.get(name,[])]}
 full,rows,method=cache[name];desc_results=[];link_results=[]
 for ce in v['competencias']:
  description=norm(ce['descripcion']);heading=norm(ce['enunciado']);total+=1
  assert description and heading and description in full,(k,ce['id'],'description not matched')
  # The separate enunciado precedes its own full description, not another CE.
  start=full.find(heading);pos=full.find(description,start+len(heading));assert start>=0 and pos>=start,(k,ce['id'],'order')
  desc_results.append({'ce':ce['id'],'charactersNormalized':len(description),'match':True});unique_desc.add((name,ce['id']))
  if rows is not None:
   assert rows.get(ce['id'])==ce['claves'],(k,ce['id'],rows.get(ce['id']),ce['claves'])
   checked+=1;unique_links.add((name,ce['id']));link_results.append({'ce':ce['id'],'claves':ce['claves'],'match':True})
 report['records'][k]={'descriptions':desc_results,'links':link_results,'connectionMethod':method or 'explicit-prose; retained from R0.5, not a normative matrix','legacyCriterionMismatch':bool(v.get('legacyCriterionMismatch'))}
report['totals']={'records':len(DATA),'descriptionsMatched':total,'distinctDescriptionRows':len(unique_desc),'matrixOrListEntriesMatched':checked,'distinctMatrixOrListRows':len(unique_links),'explicitProseEntriesNotRecheckedAutomatically':total-checked}
(ROOT/'documentacion/audit-r07.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(report['totals'],ensure_ascii=False))
