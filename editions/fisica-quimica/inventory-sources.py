#!/usr/bin/env python3
"""Inventario de fuentes oficiales enlazadas; no activa currículos ni evalúa alumnado."""
import json, pathlib, re, urllib.parse, urllib.request, concurrent.futures
from html.parser import HTMLParser
import fitz
HOME='https://portal.edu.gva.es/noucurriculum/es/inici-2-es/'
START=[HOME,'https://portal.edu.gva.es/noucurriculum/es/secundaria/','https://portal.edu.gva.es/noucurriculum/es/bachillerato/','https://www.uv.es/gradofis/temario_presel_olimpvalencia']
HOSTS={'portal.edu.gva.es','ceice.gva.es','dogv.gva.es','www.uv.es','uv.es','gva.es'}
def allowed(url):
 p=urllib.parse.urlparse(url)
 return p.scheme=='https' and p.hostname in HOSTS and not p.username and not p.password
def fetch(url):
 if not allowed(url):raise ValueError('Origen no autorizado')
 with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'AppNotas curriculum-source inventory/1.0'}),timeout=15) as f:
  if not allowed(f.geturl()):raise ValueError('Redirección no autorizada')
  data=f.read(40_000_001)
  if len(data)>40_000_000:raise ValueError('Documento demasiado grande')
  return data,f.geturl(),f.headers.get('Content-Type','')
class Links(HTMLParser):
 def __init__(self):super().__init__();self.links=[];self.href=None;self.label=[]
 def handle_starttag(self,tag,attrs):
  if tag=='a':self.href=dict(attrs).get('href');self.label=[]
 def handle_data(self,data):
  if self.href:self.label.append(data)
 def handle_endtag(self,tag):
  if tag=='a' and self.href:self.links.append((self.href,' '.join(' '.join(self.label).split())));self.href=None
def inspect(url):
 try:
  data,base,typ=fetch(url);links=[]
  if data.startswith(b'%PDF'):
   with fitz.open(stream=data,filetype='pdf') as doc:
    for page in doc:
     for link in page.get_links():
      if link.get('uri'):links.append((link['uri'],page.get_textbox(link['from']).strip()))
  else:
   parser=Links();parser.feed(data.decode('utf-8','replace'));links=parser.links
  entries=[{'url':urllib.parse.urljoin(base,href),'label':label} for href,label in links if allowed(urllib.parse.urljoin(base,href))]
  return {'source':url,'resolved':base,'status':'ok','links':entries}
 except Exception as exc:return {'source':url,'status':'error','error':str(exc),'links':[]}
def run(urls):
 with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:return list(pool.map(inspect,urls))
def main():
 results=run(START)
 next_pages=sorted({l['url'] for r in results for l in r['links'] if 'portal.edu.gva.es/noucurriculum/es/' in l['url'] and re.search(r'secundaria|bachillerato|curricul|normativ',l['url']+' '+l['label'],re.I) and not re.search(r'\.pdf(?:$|[?#])',l['url'],re.I)}-set(START))[:12]
 results+=run(next_pages)
 out=pathlib.Path('source-inventory');out.mkdir(exist_ok=True)
 (out/'links.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf-8')
 for r in results:print(r['status'],r['source'],len(r['links']),r.get('error',''))
 if not any(r['status']=='ok' for r in results):raise SystemExit('Sin fuentes accesibles')
if __name__=='__main__':main()
