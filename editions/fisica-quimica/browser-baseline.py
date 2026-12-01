#!/usr/bin/env python3
"""Real browser baseline audit of the GitHub-built edition, synthetic data only.
The local R08 candidate is NOT this build. No deployment."""
import functools,http.server,threading,pathlib,json,traceback
from playwright.sync_api import sync_playwright,expect
ROOT=pathlib.Path(__file__).resolve().parents[2]
APP=ROOT/'dist-fq';OUT=ROOT/'fq-browser-results';OUT.mkdir(exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def end_headers(self):
  for line in (APP/'_headers').read_text().splitlines():
   if line.startswith('  ') and ':' in line and not line.strip().startswith('Cache-Control:'):
    k,v=line.strip().split(':',1);self.send_header(k,v.strip())
  super().end_headers()
 def log_message(self,*a):pass
 extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,'.js':'text/javascript','.webmanifest':'application/manifest+json'}
def exercise(browser,engine,url):
 ctx=browser.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,accept_downloads=True)
 p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.set_default_timeout(12000)
 steps=[]
 try:
  p.goto(url);expect(p.locator('#password')).to_be_visible();steps.append('unlock screen')
  password='Ficticio FQ 123456'
  p.locator('#password').fill(password);p.locator('#confirm-password').fill(password);p.locator('[data-create-mode="empty"]').click()
  expect(p.locator('.fq-stage')).to_have_count(6);steps.append('empty notebook')
  p.locator('.fq-stage[data-course-level="3eso"]').click()
  p.locator('.fq-subject[data-course-subject="Física y Química 3.º"]').click()
  p.locator('[data-fq-batch]').click();p.locator('textarea[name="names"]').fill('3A\n3B\n3C\n3D');p.locator('#modal-form [type="submit"]').click()
  expect(p.locator('.fq-group')).to_have_count(4);steps.append('four classes')
  p.once('dialog',lambda dialog:dialog.accept())
  p.locator('[data-fq-csv]').set_input_files({'name':'test.csv','mimeType':'text/csv','buffer':b'nombre;grupo\nFicticio A;3A\nFicticio B;3B\nFicticio C;3C\nFicticio D;3D'})
  expect(p.locator('.fq-group').filter(has_text='3A')).to_contain_text('1 alumno')
  for letter in 'ABCD':
   p.locator('.fq-group').filter(has_text='3'+letter).click();expect(p.locator('.grade-table')).to_contain_text('Ficticio '+letter)
  steps.append('CSV and individual groups')
  for width,height in [(320,568),(390,844),(834,1194),(1440,900)]:
   p.set_viewport_size({'width':width,'height':height})
   metrics=p.evaluate('() => ({v:document.documentElement.clientWidth,s:document.documentElement.scrollWidth})')
   p.screenshot(path=str(OUT/f'{engine}-{width}.png'));assert metrics['s']<=metrics['v']+2,(width,metrics)
  steps.append('responsive')
  p.wait_for_function('navigator.serviceWorker.controller !== null',timeout=20000)
  p.locator('#lock').click();expect(p.locator('#password')).to_be_visible()
  # Test an unavailable server as well as network emulation. The server
  # deliberately stops listening before WebKit reloads the same origin.
  if engine=='webkit':
   server.shutdown();server.server_close()
  else:ctx.set_offline(True)
  p.reload();p.locator('#password').fill(password);p.get_by_role('button',name='Desbloquear',exact=True).click()
  expect(p.locator('.fq-group')).to_have_count(4);p.locator('.fq-group').filter(has_text='3A').click();expect(p.locator('.grade-table')).to_contain_text('Ficticio A')
  steps.append('encrypted reload with server stopped' if engine=='webkit' else 'encrypted reload offline');assert not errors,errors
  return {'engine':engine,'status':'pass','steps':steps,'pageErrors':errors}
 except Exception:
  try:p.screenshot(path=str(OUT/f'{engine}-failure.png'))
  except Exception:pass
  return {'engine':engine,'status':'fail','steps':steps,'error':traceback.format_exc(),'pageErrors':errors}
 finally:ctx.close()
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(APP)))
threading.Thread(target=server.serve_forever,daemon=True).start();results=[]
try:
 with sync_playwright() as pw:
  for engine in ['chromium','webkit']:
   try:
    browser=getattr(pw,engine).launch()
    try:results.append(exercise(browser,engine,f'http://127.0.0.1:{server.server_port}/'))
    finally:browser.close()
   except Exception:results.append({'engine':engine,'status':'fail','error':traceback.format_exc()})
finally:server.shutdown();server.server_close()
(OUT/'report.json').write_text(json.dumps(results,indent=2));print(json.dumps(results,indent=2));raise SystemExit(0 if all(r['status']=='pass' for r in results) else 1)
