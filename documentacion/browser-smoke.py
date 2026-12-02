#!/usr/bin/env python3
"""Gate in actual Chromium/WebKit, local test origin, synthetic data only.
Run in an environment permitting loopback browsing. No production network, no
actual pupils, no use of existing browser profiles. Requires Playwright browsers.
R08: accepts an installed Chromium binary when the Playwright download is absent.
A policy denial is reported as blocked, never as a successful test.
"""
import argparse, functools, http.server, json, pathlib, re, threading, traceback
from playwright.sync_api import sync_playwright, expect
ROOT=pathlib.Path(__file__).resolve().parents[1]
APP=ROOT/'dist-fq'; PASSWORD='Cuaderno ficticio de pruebas R13'
class Handler(http.server.SimpleHTTPRequestHandler):
 def end_headers(self):
  self.send_header('Cache-Control','no-store')
  # Same response policy as the Cloudflare deployment (except cache headers).
  for line in (APP/'_headers').read_text().splitlines():
   if line.startswith('  ') and ':' in line and not line.strip().startswith('Cache-Control:'):
    key,value=line.strip().split(':',1);self.send_header(key,value.strip())
  super().end_headers()
 def do_GET(self):
  if self.path.split('?',1)[0]=='/index.html':
   self.send_response(308);self.send_header('Location','/');self.end_headers();return
  super().do_GET()
 def log_message(self,*args):pass
 extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,'.js':'text/javascript','.webmanifest':'application/manifest+json','.pdf':'application/pdf'}

def check(browser,engine,url,output,stop_server):
 context=browser.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,accept_downloads=True)
 # Headless Playwright does not operate the native OS save/share sheet.
 # Explicitly test the application's browser-download fallback, NOT those native UIs.
 context.add_init_script("""Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true});Object.defineProperty(navigator,'share',{value:undefined,configurable:true});""")
 errors=[];csp=[];violations=[];steps=[];viewports=[]
 context.expose_binding('__fqReportCSP',lambda source,detail:violations.append({**detail,'afterStep':steps[-1] if steps else 'inicio'}))
 context.add_init_script("""document.addEventListener('securitypolicyviolation',e=>{window.__fqReportCSP({directive:e.effectiveDirective,blockedURI:e.blockedURI,sourceFile:e.sourceFile,lineNumber:e.lineNumber,columnNumber:e.columnNumber,disposition:e.disposition,sample:e.sample}).catch(()=>{});});""")
 page=context.new_page()
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.on('console',lambda msg: csp.append({'text':msg.text,'location':msg.location,'afterStep':steps[-1] if steps else 'inicio'}) if msg.type=='error' and ('Content Security Policy' in msg.text or 'Content-Security-Policy' in msg.text) and 'frame-ancestors' not in msg.text else None)
 page.set_default_timeout(15000)
 try:
  page.goto(url);expect(page.locator('#password')).to_be_visible();steps.append('pantalla inicial')
  assert 'Palatino' not in page.locator('.entry-brand h1').evaluate('(el)=>getComputedStyle(el).fontFamily')
  assert page.locator('.fq-emblem').count()==1
  page.locator('#password').fill(PASSWORD);page.locator('#confirm-password').fill(PASSWORD);page.locator('[data-create-mode="empty"]').click()
  expect(page.locator('.fq-stage')).to_have_count(6);steps.append('cuaderno vacío cifrado')
  expect(page.locator('html')).to_have_attribute('data-course-skin','science')
  for theme in ['dark','oled','light']:
   page.locator('#theme-select').evaluate('(el,value)=>{el.value=value;el.dispatchEvent(new Event("change",{bubbles:true}));}',theme)
   expect(page.locator('html')).to_have_attribute('data-theme',theme)
   assert 'Palatino' not in page.locator('.brand-copy strong').evaluate('(el)=>getComputedStyle(el).fontFamily')
   if theme=='oled':assert page.locator('body').evaluate('(el)=>getComputedStyle(el).backgroundColor')=='rgb(0, 0, 0)'
  steps.append('identidad científica y temas claro, oscuro y OLED')
  page.locator('.fq-stage[data-course-level="3eso"]').click();page.locator('.fq-subject[data-course-subject="Física y Química 3.º"]').click()
  if not page.locator('[data-fq-batch]').is_visible():page.locator('.fq-operations > summary').click()
  page.locator('[data-fq-batch]').click();page.locator('textarea[name="names"]').fill('3A\n3B\n3C\n3D');page.locator('#modal-form [type="submit"]').click()
  expect(page.locator('.fq-group')).to_have_count(4);steps.append('cuatro clases')
  page.once('dialog',lambda dialog:dialog.accept())
  page.locator('[data-fq-csv]').set_input_files({'name':'ficticio.csv','mimeType':'text/csv','buffer':b'nombre;grupo\nAlumno ficticio A;3A\nAlumno ficticio B;3B\nAlumno ficticio C;3C\nAlumno ficticio D;3D'})
  expect(page.locator('.fq-group').filter(has_text='3A')).to_contain_text('1 alumno')
  for letter in 'ABCD':
   page.locator('.fq-group').filter(has_text='3'+letter).click();expect(page.locator('.grade-table')).to_contain_text('Alumno ficticio '+letter)
  steps.append('CSV distribuido por clases')
  # Create an original numerical assessment, replicate it and check grades remain independent.
  page.locator('.fq-group').filter(has_text='3A').click()
  page.locator('#new-assessment').click();page.locator('#activity-form [name=name]').fill('Control ficticio');page.locator('#activity-form [name=categoryId]').select_option(label='Exámenes');page.locator('#activity-form summary').filter(has_text='Penalización ortográfica').click();page.locator('#activity-form [name=orthEnabled]').select_option('false');page.locator('#activity-form [type=submit]').click()
  grade=page.get_by_role('textbox',name='Nota de Alumno ficticio A en Control ficticio',exact=True)
  expect(grade).to_be_visible();grade.fill('7,5');grade.press('Enter')
  expect(page.locator('#save-status')).to_have_text('Guardado cifrado')
  page.wait_for_function("() => !document.querySelector('#save-status').classList.contains('pending')");assert float(grade.input_value().replace(',','.'))==7.5
  if not page.locator('[data-fq-copy-activity]').is_visible():page.locator('.fq-operations > summary').click()
  page.locator('[data-fq-copy-activity]').click();page.locator('dialog input[name=target]').nth(0).check();page.locator('dialog input[name=target]').nth(1).check();page.locator('dialog form [type=submit]').click()
  expect(page.locator('#modal')).not_to_be_visible()
  for letter in 'BC':
   page.locator('.fq-group').filter(has_text='3'+letter).click();other=page.get_by_role('textbox',name='Nota de Alumno ficticio '+letter+' en Control ficticio',exact=True);expect(other).to_have_value('')
  page.locator('.fq-group').filter(has_text='3D').click();expect(page.get_by_role('textbox',name='Nota de Alumno ficticio D en Control ficticio',exact=True)).to_have_count(0)
  page.locator('#new-assessment').click();page.locator('#activity-form [name=name]').fill('Lote ficticio');page.locator('#activity-form [name=categoryId]').select_option(label='Exámenes');page.locator('#activity-form summary').filter(has_text='Penalización ortográfica').click();page.locator('#activity-form [name=orthEnabled]').select_option('false');page.locator('#activity-form [type=submit]').click()
  if not page.locator('#grade-batch').is_visible():page.locator('.notebook-more-actions > summary').click()
  page.locator('#grade-batch').click()
  page.locator('#batch-notes').fill('11');page.locator('#batch-preview').click();expect(page.locator('#grade-batch-form .modal-error')).to_contain_text('Fila 1');expect(page.locator('#batch-save')).to_be_disabled()
  page.locator('#batch-notes').fill('6,25');page.locator('#batch-preview').click();expect(page.locator('#batch-review')).to_contain_text('Alumno ficticio D');expect(page.locator('#batch-save')).to_be_enabled();page.locator('#batch-save').click()
  expect(page.locator('#modal')).not_to_be_visible();expect(page.get_by_role('textbox',name='Nota de Alumno ficticio D en Lote ficticio',exact=True)).to_have_value(re.compile(r'^6[,.]25$'))
  steps.append('entrada de notas por lotes con validación y confirmación')
  page.locator('.fq-group').filter(has_text='3A').click();assert float(grade.input_value().replace(',','.'))==7.5
  steps.append('nota guardada y actividad compartida sin copiar calificaciones')
  # Close an evaluation through its contextual menu. An expected rejected edit
  # must leave the recorded note unchanged (not merely display a lock icon).
  term=page.locator('[data-period-choice][aria-pressed="true"]')
  term.press('Shift+F10')
  expect(page.locator('[data-period-action="review"]')).to_be_visible()
  # Duplicate contextmenu and viewport events must not dismiss the live menu.
  term.dispatch_event('contextmenu')
  expect(page.locator('[data-period-action="review"]')).to_be_visible()
  page.evaluate("() => {window.dispatchEvent(new Event('scroll'));window.dispatchEvent(new Event('resize'));}")
  # Deliberately keep the menu open longer than the 100 ms deferred refresh.
  page.wait_for_timeout(300)
  expect(page.locator('[data-period-action="review"]')).to_be_visible()
  page.locator('[data-period-action="review"]').press('Escape')
  expect(page.locator('#period-context-menu')).to_have_count(0)
  term.press('Shift+F10')
  page.locator('[data-period-action="review"]').click()
  expect(page.locator('#confirm-evaluation-review')).to_be_enabled()
  page.once('dialog',lambda dialog:dialog.accept());page.locator('#confirm-evaluation-review').click()
  expect(term).to_contain_text('🔒');expect(page.locator('#save-status')).to_have_text('Guardado cifrado')
  expect(grade).to_have_attribute('readonly','');expect(page.locator('#fq-closure-review')).to_be_visible();expect(page.locator('#new-assessment')).to_be_disabled()
  grade.evaluate("el => {el.value='2';el.dispatchEvent(new Event('change',{bubbles:true}));}");expect(page.locator('#toast')).to_contain_text('Evaluación cerrada')
  expect(grade).to_have_value(re.compile(r'^7[,.]5(?:0)?$'))
  term.press('Shift+F10');page.locator('[data-period-action="review"]').click();expect(page.locator('#reopen-evaluation-review')).to_be_visible()
  page.once('dialog',lambda dialog:dialog.accept());page.locator('#reopen-evaluation-review').click();expect(term).not_to_contain_text('🔒');expect(grade).to_be_editable()
  term.press('Shift+F10');page.locator('[data-period-action="review"]').click();page.once('dialog',lambda dialog:dialog.accept());page.locator('#confirm-evaluation-review').click();expect(term).to_contain_text('🔒')
  steps.append('cierre, rechazo de edición, reapertura y nuevo cierre')
  page.locator('[data-view-student]').first.click();page.locator('#student-period-select').select_option('final');expect(page.locator('.student-final-summary')).to_be_visible();page.locator('#hide-student').click()
  steps.append('modo alumno: evaluación final')
  # The Agenda creation disclosure must be fully usable, not just present in the DOM.
  page.locator('[data-tab="planificador"]').first.click()
  expect(page.locator('.planner-view')).to_be_visible()
  for width,height in [(320,568),(390,844),(834,1194),(1440,900)]:
   page.set_viewport_size({'width':width,'height':height})
   page.locator('#planner-create-menu > summary').click()
   expect(page.locator('#planner-create-menu')).to_have_attribute('open','')
   for option in page.locator('.planner-create-options > button').all():
    expect(option).to_be_visible()
    option.scroll_into_view_if_needed()
    assert option.evaluate('el=>{const r=el.getBoundingClientRect();const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return r.left>=0&&r.right<=document.documentElement.clientWidth+1&&el.contains(hit)}'),(engine,width,option.inner_text())
   page.locator('#plan-add-event').press('Escape')
   expect(page.locator('#planner-create-menu')).not_to_have_attribute('open','')
  page.locator('#planner-create-menu > summary').click();page.locator('#plan-add-task').click()
  expect(page.locator('#modal-heading')).to_have_text('Nueva tarea personal')
  page.locator('#modal-form [name=title]').fill('Tarea ficticia de agenda');page.locator('#modal-form [type=submit]').click()
  expect(page.locator('#modal')).not_to_be_visible();expect(page.locator('.planner-bottom')).to_contain_text('Tarea ficticia de agenda')
  page.locator('[data-plan-mode="month"]').click();expect(page.locator('.planner-month-cell')).to_have_count(42)
  page.locator('[data-plan-mode="week"]').click();expect(page.locator('.planner-weekday')).to_have_count(5)
  page.locator('#plan-show-evaluations').click();expect(page.locator('.evaluation-workspace')).to_be_visible()
  page.locator('[data-eval-workspace-tab="notas"]').click();expect(page.locator('.eval-workspace-empty')).to_contain_text('notas diferenciadas por materia')
  page.locator('[data-tab="cuaderno"]').first.click();expect(grade).to_have_value(re.compile(r'^7[,.]5(?:0)?
  # Resources are in a disclosure, not visible until expanded.
  if not page.locator('[data-tab="curriculo"]').first.is_visible():page.locator('.academic-disclosure > summary').click()
  page.locator('[data-tab="curriculo"]').first.click();expect(page.locator('.curr-hero')).to_contain_text('Física y Química');expect(page.locator('.curr-competency')).to_have_count(11)
  page.locator('.fq-subject[data-course-subject="Ámbito Científico 3.º"]').click();page.locator('[data-fq-pdc-component="fq3-2022"]').click();expect(page.locator('.curr-competency')).to_have_count(11)
  page.locator('[data-fq-pdc-component="math3-2024"]').click();expect(page.locator('.curr-competency')).to_have_count(8);expect(page.locator('.curr-hero')).to_contain_text('Matemáticas 3.º ESO')
  page.locator('[data-curr-section="saberes"]').click();expect(page.locator('.curr-block')).to_have_count(8);expect(page.locator('.curr-item-source').first).to_be_visible()
  page.locator('.fq-stage[data-course-level="4eso"]').click();page.locator('.fq-subject[data-course-subject="Ámbito Científico 4.º"]').click();page.locator('[data-fq-pdc-component="math4a-2024"]').click();expect(page.locator('.curr-hero')).to_contain_text('modalidad A');page.locator('[data-fq-pdc-component="math4b-2024"]').click();expect(page.locator('.curr-hero')).to_contain_text('modalidad B')
  page.locator('.fq-stage[data-course-level="2bach"]').click();page.locator('.fq-subject[data-course-subject="Física"]').click();page.locator('#fq-curr-version').select_option('2026');expect(page.locator('#fq-curr-version')).to_have_value('2026');expect(page.locator('.curr-hero')).to_contain_text('103/2026')
  steps.append('currículo, ámbito y transición normativa')
  page.locator('.fq-stage[data-course-level="3eso"]').click();page.locator('.fq-subject[data-course-subject="Física y Química 3.º"]').click();page.locator('[data-tab="cuaderno"]').first.click()
  # No existing real profiles; only this context's four synthetic students.
  for width,height in [(320,568),(390,844),(834,1194),(1440,900)]:
   page.set_viewport_size({'width':width,'height':height});metrics=page.evaluate('''() => ({viewport:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth})''');assert metrics['scroll']<=metrics['viewport']+2,(engine,width,metrics)
   # Playwright 1.51 injects a temporary inline style when capturing WebKit.
   # Keep screenshots out of acceptance; the measurements are the evidence.
   viewports.append({'width':width,'height':height,**metrics})
  steps.append('cuatro anchuras de pantalla')
  # Real browser CacheStorage and encrypted IndexedDB, not a simulated harness.
  page.wait_for_function('navigator.serviceWorker.controller !== null',timeout=30000)
  # Download a real encrypted .cdoc through the settings UI, then open it in a fresh profile.
  if not page.locator('#close-notebook').is_visible():page.locator('.header-tools > summary').click()
  page.locator('.header-tools [data-tab="ajustes"]').click()
  page.locator('#backup-previous-save').click();expect(page.locator('[data-download-previous]').first).to_be_visible();assert 1<=page.locator('[data-download-previous]').count()<=5
  with page.expect_download(timeout=20000) as downloaded:page.locator('[data-download-previous]').first.click()
  previous=output/f'{engine}-previous.cdoc';downloaded.value.save_as(str(previous))
  try:
   data=previous.read_text();assert json.loads(data)['format']=='CuadernoDocenteEncrypted' and 'Alumno ficticio' not in data
  finally:previous.unlink(missing_ok=True)
  page.locator('#close-previous-saves').click();steps.append('descarga de historial cifrado local')
  with page.expect_download(timeout=20000) as downloaded:page.locator('#backup-download').click()
  backup=output/f'{engine}-ficticio.cdoc';downloaded.value.save_as(str(backup))
  content=backup.read_text();envelope=json.loads(content);assert envelope['format']=='CuadernoDocenteEncrypted' and 'Alumno ficticio' not in content
  second=browser.new_context(viewport={'width':390,'height':844},accept_downloads=True)
  try:
   restored=second.new_page();restored.goto(url);restored.locator('#restore-locked-file').set_input_files(str(backup))
   restored.locator('#backup-password').fill(PASSWORD);restored.locator('#backup-password-form [type=submit]').click()
   restored.locator('#import-confirm').click();expect(restored.locator('.fq-group')).to_have_count(4)
   restored.locator('.fq-group').filter(has_text='3A').click();saved=restored.get_by_role('textbox',name='Nota de Alumno ficticio A en Control ficticio',exact=True)
   expect(saved).to_be_visible();assert float(saved.input_value().replace(',','.'))==7.5;expect(restored.locator('[data-period-choice][aria-pressed="true"]')).to_contain_text('🔒')
   # An actual aborted IndexedDB transaction: history and main must remain
   # exactly unchanged, and the user can download the encrypted failed edit.
   restored.locator('.fq-group').filter(has_text='3D').click()
   batch=restored.get_by_role('textbox',name='Nota de Alumno ficticio D en Lote ficticio',exact=True)
   expect(batch).to_have_value(re.compile(r'^6[,.]25$'))
   state_js="""async () => {const m=await import('./src/storage.js');const db=await m.openDb();try{return {main:await m.readEnvelope(db),history:await m.readPreviousSaves(db)}}finally{db.close()}}"""
   before=restored.evaluate(state_js)
   restored.evaluate("""() => {const put=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(value,key){if(key==='main')throw new DOMException('Cuota ficticia de prueba','QuotaExceededError');return put.call(this,value,key)}}""")
   batch.fill('8,25');batch.press('Enter')
   expect(restored.locator('#save-status')).to_have_text('¡Sin guardar!')
   expect(restored.locator('#save-rescue')).to_be_visible();expect(restored.locator('#save-rescue-download')).to_be_enabled()
   assert restored.evaluate(state_js)==before,'La transacción abortada modificó el almacenamiento'
   expect(batch).to_have_value(re.compile(r'^6[,.]25$'))
   with restored.expect_download(timeout=20000) as rescue:restored.locator('#save-rescue-download').click()
   rescue_file=output/f'{engine}-intento-ficticio.cdoc';rescue.value.save_as(str(rescue_file))
   try:
    data=rescue_file.read_text();assert json.loads(data)['format']=='CuadernoDocenteEncrypted' and 'Alumno ficticio' not in data
    proof=browser.new_context(viewport={'width':390,'height':844})
    try:
     recovered=proof.new_page();recovered.goto(url);recovered.locator('#restore-locked-file').set_input_files(str(rescue_file))
     recovered.locator('#backup-password').fill(PASSWORD);recovered.locator('#backup-password-form [type=submit]').click()
     recovered.locator('#import-confirm').click();expect(recovered.locator('.fq-group')).to_have_count(4)
     recovered.locator('.fq-group').filter(has_text='3D').click();expect(recovered.get_by_role('textbox',name='Nota de Alumno ficticio D en Lote ficticio',exact=True)).to_have_value(re.compile(r'^8[,.]25$'))
    finally:proof.close()
   finally:rescue_file.unlink(missing_ok=True)
   steps.append('fallo de cuota real: transacción intacta y rescate cifrado restaurable')
  finally:second.close();backup.unlink(missing_ok=True)
  steps.append('descarga cifrada y restauración en perfil nuevo')
  # Portable .cuaderno, separate from the legacy .cdoc envelope. The native
  # system share/save route must still be checked on physical devices.
  if not page.locator('#close-notebook').is_visible():page.locator('.header-tools > summary').click()
  page.locator('#close-notebook').click()
  with page.expect_download(timeout=20000) as downloaded:page.locator('#close-save').click()
  portable=output/f'{engine}-ficticio.cuaderno';downloaded.value.save_as(str(portable))
  try:
   data=portable.read_text();outer=json.loads(data);assert outer['type']=='AppNotasFQCuaderno' and 'Alumno ficticio' not in data
   expect(page.locator('#close-lock')).to_be_visible();page.locator('#close-cancel').click()
   other=browser.new_context(viewport={'width':390,'height':844},accept_downloads=True)
   try:
    restored=other.new_page();restored.goto(url);restored.locator('#restore-locked-file').set_input_files(str(portable))
    restored.locator('#backup-password').fill(PASSWORD);restored.locator('#backup-password-form [type=submit]').click()
    restored.locator('#import-confirm').click();expect(restored.locator('.fq-group')).to_have_count(4)
    restored.locator('.fq-group').filter(has_text='3A').click();saved=restored.get_by_role('textbox',name='Nota de Alumno ficticio A en Control ficticio',exact=True)
    expect(saved).to_be_visible();assert float(saved.input_value().replace(',','.'))==7.5;expect(restored.locator('[data-period-choice][aria-pressed="true"]')).to_contain_text('🔒')
   finally:other.close()
  finally:portable.unlink(missing_ok=True)
  steps.append('copia .cuaderno auténtica: descarga alternativa y restauración en otro perfil')
  page.locator('[data-tab="cuaderno"]').first.click()
  page.locator('#lock').click();expect(page.locator('#password')).to_be_visible()
  if engine=='webkit':stop_server()
  else:context.set_offline(True)
  page.reload();page.locator('#password').fill(PASSWORD);page.get_by_role('button',name='Desbloquear',exact=True).click();expect(page.locator('.fq-group')).to_have_count(4)
  page.locator('.fq-group').filter(has_text='3A').click();expect(page.locator('.grade-table')).to_contain_text('Alumno ficticio A')
  offlinegrade=page.get_by_role('textbox',name='Nota de Alumno ficticio A en Control ficticio',exact=True);assert float(offlinegrade.input_value().replace(',','.'))==7.5;expect(page.locator('[data-period-choice][aria-pressed="true"]')).to_contain_text('🔒')
  page.locator('.academic-disclosure > summary').click() if not page.locator('[data-tab="curriculo"]').first.is_visible() else None
  page.locator('[data-tab="curriculo"]').first.click();expect(page.locator('.curr-competency')).to_have_count(11)
  pdf=page.evaluate('''async () => {const r=await fetch('./data/curriculos/fq-eso-2022.pdf');return {ok:r.ok,magic:new TextDecoder().decode((await r.arrayBuffer()).slice(0,5))};}''');assert pdf=={'ok':True,'magic':'%PDF-'},pdf
  steps.append('PDF completo disponible sin conexión')
  partial=page.evaluate("""async () => {const r=await fetch('./data/curriculos/fq-eso-2022.pdf',{headers:{Range:'bytes=0-4'}});return {status:r.status,range:r.headers.get('content-range'),magic:new TextDecoder().decode(await r.arrayBuffer())};}""");assert partial['status']==206 and partial['range'].startswith('bytes 0-4/') and partial['magic']=='%PDF-',partial
  steps.append('PDF parcial: 206 y cabecera de cinco bytes correctos')
  # Launch URL variant: requires service-worker navigation, not live server.
  page.goto(url+'index.html?inicio=pwa');page.locator('#password').fill(PASSWORD);page.get_by_role('button',name='Desbloquear',exact=True).click();expect(page.locator('.fq-group')).to_have_count(4)
  steps.append('reapertura cifrada, intervalo PDF y URL alternativa offline ('+('servidor detenido' if engine=='webkit' else 'red emulada')+')')
  # Drain delivery of CSP events before asserting, without changing CSP.
  page.wait_for_timeout(200)
  assert not errors,errors;assert not csp,csp;assert not violations,violations
  return {'engine':engine,'status':'pass','steps':steps,'pageErrors':errors,'cspErrors':csp,'cspViolations':violations,'viewports':viewports}
 except Exception:
  # Capture the actual failure evidence first. A diagnostic screenshot
  # can itself generate a WebKit CSP violation, so do not include it.
  errors=list(errors);csp=list(csp);violations=list(violations)
  return {'engine':engine,'status':'fail','steps':steps,'error':traceback.format_exc(),'pageErrors':errors,'cspErrors':csp,'cspViolations':violations,'viewports':viewports}
 finally:context.close()

def main():
 parser=argparse.ArgumentParser();parser.add_argument('--engines',nargs='+',choices=['chromium','webkit'],default=['chromium','webkit']);parser.add_argument('--output',type=pathlib.Path,default=ROOT/'browser-results');parser.add_argument('--chromium-executable',type=str,default=None,help='Optional authorized local Chromium installation');args=parser.parse_args();args.output.mkdir(parents=True,exist_ok=True)
 results=[]
 try:
  with sync_playwright() as p:
   for name in args.engines:
    browser=None
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(APP)))
    threading.Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}/'
    stopped=False
    def stop_server():
     nonlocal stopped
     if not stopped:
      server.shutdown();server.server_close();stopped=True
    try:
     launch_options={'executable_path':args.chromium_executable} if name=='chromium' and args.chromium_executable else {}
     browser=getattr(p,name).launch(**launch_options);results.append(check(browser,name,url,args.output,stop_server))
    except Exception:results.append({'engine':name,'status':'fail','error':traceback.format_exc()})
    finally:
     if browser:browser.close()
     stop_server()
 finally:
  for result in results:
   if 'ERR_BLOCKED_BY_ADMINISTRATOR' in result.get('error',''):result['status']='blocked';result['blocker']='Browser navigation denied by environment policy.'
   elif "BrowserType.launch: Executable doesn't exist" in result.get('error',''):result['status']='blocked';result['blocker']='The requested Playwright browser binary is not installed.'
  (args.output/'report.json').write_text(json.dumps(results,ensure_ascii=False,indent=2));print(json.dumps(results,ensure_ascii=False,indent=2))
 raise SystemExit(0 if results and all(r['status']=='pass' for r in results) else 1)
if __name__=='__main__':main()
))
  page.set_viewport_size({'width':390,'height':844})
  steps.append('agenda: menú accesible en cuatro anchuras, creación de tarea, semana/mes y acceso a evaluaciones')
  # Resources are in a disclosure, not visible until expanded.
  if not page.locator('[data-tab="curriculo"]').first.is_visible():page.locator('.academic-disclosure > summary').click()
  page.locator('[data-tab="curriculo"]').first.click();expect(page.locator('.curr-hero')).to_contain_text('Física y Química');expect(page.locator('.curr-competency')).to_have_count(11)
  page.locator('.fq-subject[data-course-subject="Ámbito Científico 3.º"]').click();page.locator('[data-fq-pdc-component="fq3-2022"]').click();expect(page.locator('.curr-competency')).to_have_count(11)
  page.locator('[data-fq-pdc-component="math3-2024"]').click();expect(page.locator('.curr-competency')).to_have_count(8);expect(page.locator('.curr-hero')).to_contain_text('Matemáticas 3.º ESO')
  page.locator('[data-curr-section="saberes"]').click();expect(page.locator('.curr-block')).to_have_count(8);expect(page.locator('.curr-item-source').first).to_be_visible()
  page.locator('.fq-stage[data-course-level="4eso"]').click();page.locator('.fq-subject[data-course-subject="Ámbito Científico 4.º"]').click();page.locator('[data-fq-pdc-component="math4a-2024"]').click();expect(page.locator('.curr-hero')).to_contain_text('modalidad A');page.locator('[data-fq-pdc-component="math4b-2024"]').click();expect(page.locator('.curr-hero')).to_contain_text('modalidad B')
  page.locator('.fq-stage[data-course-level="2bach"]').click();page.locator('.fq-subject[data-course-subject="Física"]').click();page.locator('#fq-curr-version').select_option('2026');expect(page.locator('#fq-curr-version')).to_have_value('2026');expect(page.locator('.curr-hero')).to_contain_text('103/2026')
  steps.append('currículo, ámbito y transición normativa')
  page.locator('.fq-stage[data-course-level="3eso"]').click();page.locator('.fq-subject[data-course-subject="Física y Química 3.º"]').click();page.locator('[data-tab="cuaderno"]').first.click()
  # No existing real profiles; only this context's four synthetic students.
  for width,height in [(320,568),(390,844),(834,1194),(1440,900)]:
   page.set_viewport_size({'width':width,'height':height});metrics=page.evaluate('''() => ({viewport:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth})''');assert metrics['scroll']<=metrics['viewport']+2,(engine,width,metrics)
   # Playwright 1.51 injects a temporary inline style when capturing WebKit.
   # Keep screenshots out of acceptance; the measurements are the evidence.
   viewports.append({'width':width,'height':height,**metrics})
  steps.append('cuatro anchuras de pantalla')
  # Real browser CacheStorage and encrypted IndexedDB, not a simulated harness.
  page.wait_for_function('navigator.serviceWorker.controller !== null',timeout=30000)
  # Download a real encrypted .cdoc through the settings UI, then open it in a fresh profile.
  if not page.locator('#close-notebook').is_visible():page.locator('.header-tools > summary').click()
  page.locator('.header-tools [data-tab="ajustes"]').click()
  page.locator('#backup-previous-save').click();expect(page.locator('[data-download-previous]').first).to_be_visible();assert 1<=page.locator('[data-download-previous]').count()<=5
  with page.expect_download(timeout=20000) as downloaded:page.locator('[data-download-previous]').first.click()
  previous=output/f'{engine}-previous.cdoc';downloaded.value.save_as(str(previous))
  try:
   data=previous.read_text();assert json.loads(data)['format']=='CuadernoDocenteEncrypted' and 'Alumno ficticio' not in data
  finally:previous.unlink(missing_ok=True)
  page.locator('#close-previous-saves').click();steps.append('descarga de historial cifrado local')
  with page.expect_download(timeout=20000) as downloaded:page.locator('#backup-download').click()
  backup=output/f'{engine}-ficticio.cdoc';downloaded.value.save_as(str(backup))
  content=backup.read_text();envelope=json.loads(content);assert envelope['format']=='CuadernoDocenteEncrypted' and 'Alumno ficticio' not in content
  second=browser.new_context(viewport={'width':390,'height':844},accept_downloads=True)
  try:
   restored=second.new_page();restored.goto(url);restored.locator('#restore-locked-file').set_input_files(str(backup))
   restored.locator('#backup-password').fill(PASSWORD);restored.locator('#backup-password-form [type=submit]').click()
   restored.locator('#import-confirm').click();expect(restored.locator('.fq-group')).to_have_count(4)
   restored.locator('.fq-group').filter(has_text='3A').click();saved=restored.get_by_role('textbox',name='Nota de Alumno ficticio A en Control ficticio',exact=True)
   expect(saved).to_be_visible();assert float(saved.input_value().replace(',','.'))==7.5;expect(restored.locator('[data-period-choice][aria-pressed="true"]')).to_contain_text('🔒')
   # An actual aborted IndexedDB transaction: history and main must remain
   # exactly unchanged, and the user can download the encrypted failed edit.
   restored.locator('.fq-group').filter(has_text='3D').click()
   batch=restored.get_by_role('textbox',name='Nota de Alumno ficticio D en Lote ficticio',exact=True)
   expect(batch).to_have_value(re.compile(r'^6[,.]25$'))
   state_js="""async () => {const m=await import('./src/storage.js');const db=await m.openDb();try{return {main:await m.readEnvelope(db),history:await m.readPreviousSaves(db)}}finally{db.close()}}"""
   before=restored.evaluate(state_js)
   restored.evaluate("""() => {const put=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(value,key){if(key==='main')throw new DOMException('Cuota ficticia de prueba','QuotaExceededError');return put.call(this,value,key)}}""")
   batch.fill('8,25');batch.press('Enter')
   expect(restored.locator('#save-status')).to_have_text('¡Sin guardar!')
   expect(restored.locator('#save-rescue')).to_be_visible();expect(restored.locator('#save-rescue-download')).to_be_enabled()
   assert restored.evaluate(state_js)==before,'La transacción abortada modificó el almacenamiento'
   expect(batch).to_have_value(re.compile(r'^6[,.]25$'))
   with restored.expect_download(timeout=20000) as rescue:restored.locator('#save-rescue-download').click()
   rescue_file=output/f'{engine}-intento-ficticio.cdoc';rescue.value.save_as(str(rescue_file))
   try:
    data=rescue_file.read_text();assert json.loads(data)['format']=='CuadernoDocenteEncrypted' and 'Alumno ficticio' not in data
    proof=browser.new_context(viewport={'width':390,'height':844})
    try:
     recovered=proof.new_page();recovered.goto(url);recovered.locator('#restore-locked-file').set_input_files(str(rescue_file))
     recovered.locator('#backup-password').fill(PASSWORD);recovered.locator('#backup-password-form [type=submit]').click()
     recovered.locator('#import-confirm').click();expect(recovered.locator('.fq-group')).to_have_count(4)
     recovered.locator('.fq-group').filter(has_text='3D').click();expect(recovered.get_by_role('textbox',name='Nota de Alumno ficticio D en Lote ficticio',exact=True)).to_have_value(re.compile(r'^8[,.]25$'))
    finally:proof.close()
   finally:rescue_file.unlink(missing_ok=True)
   steps.append('fallo de cuota real: transacción intacta y rescate cifrado restaurable')
  finally:second.close();backup.unlink(missing_ok=True)
  steps.append('descarga cifrada y restauración en perfil nuevo')
  # Portable .cuaderno, separate from the legacy .cdoc envelope. The native
  # system share/save route must still be checked on physical devices.
  if not page.locator('#close-notebook').is_visible():page.locator('.header-tools > summary').click()
  page.locator('#close-notebook').click()
  with page.expect_download(timeout=20000) as downloaded:page.locator('#close-save').click()
  portable=output/f'{engine}-ficticio.cuaderno';downloaded.value.save_as(str(portable))
  try:
   data=portable.read_text();outer=json.loads(data);assert outer['type']=='AppNotasFQCuaderno' and 'Alumno ficticio' not in data
   expect(page.locator('#close-lock')).to_be_visible();page.locator('#close-cancel').click()
   other=browser.new_context(viewport={'width':390,'height':844},accept_downloads=True)
   try:
    restored=other.new_page();restored.goto(url);restored.locator('#restore-locked-file').set_input_files(str(portable))
    restored.locator('#backup-password').fill(PASSWORD);restored.locator('#backup-password-form [type=submit]').click()
    restored.locator('#import-confirm').click();expect(restored.locator('.fq-group')).to_have_count(4)
    restored.locator('.fq-group').filter(has_text='3A').click();saved=restored.get_by_role('textbox',name='Nota de Alumno ficticio A en Control ficticio',exact=True)
    expect(saved).to_be_visible();assert float(saved.input_value().replace(',','.'))==7.5;expect(restored.locator('[data-period-choice][aria-pressed="true"]')).to_contain_text('🔒')
   finally:other.close()
  finally:portable.unlink(missing_ok=True)
  steps.append('copia .cuaderno auténtica: descarga alternativa y restauración en otro perfil')
  page.locator('[data-tab="cuaderno"]').first.click()
  page.locator('#lock').click();expect(page.locator('#password')).to_be_visible()
  if engine=='webkit':stop_server()
  else:context.set_offline(True)
  page.reload();page.locator('#password').fill(PASSWORD);page.get_by_role('button',name='Desbloquear',exact=True).click();expect(page.locator('.fq-group')).to_have_count(4)
  page.locator('.fq-group').filter(has_text='3A').click();expect(page.locator('.grade-table')).to_contain_text('Alumno ficticio A')
  offlinegrade=page.get_by_role('textbox',name='Nota de Alumno ficticio A en Control ficticio',exact=True);assert float(offlinegrade.input_value().replace(',','.'))==7.5;expect(page.locator('[data-period-choice][aria-pressed="true"]')).to_contain_text('🔒')
  page.locator('.academic-disclosure > summary').click() if not page.locator('[data-tab="curriculo"]').first.is_visible() else None
  page.locator('[data-tab="curriculo"]').first.click();expect(page.locator('.curr-competency')).to_have_count(11)
  pdf=page.evaluate('''async () => {const r=await fetch('./data/curriculos/fq-eso-2022.pdf');return {ok:r.ok,magic:new TextDecoder().decode((await r.arrayBuffer()).slice(0,5))};}''');assert pdf=={'ok':True,'magic':'%PDF-'},pdf
  steps.append('PDF completo disponible sin conexión')
  partial=page.evaluate("""async () => {const r=await fetch('./data/curriculos/fq-eso-2022.pdf',{headers:{Range:'bytes=0-4'}});return {status:r.status,range:r.headers.get('content-range'),magic:new TextDecoder().decode(await r.arrayBuffer())};}""");assert partial['status']==206 and partial['range'].startswith('bytes 0-4/') and partial['magic']=='%PDF-',partial
  steps.append('PDF parcial: 206 y cabecera de cinco bytes correctos')
  # Launch URL variant: requires service-worker navigation, not live server.
  page.goto(url+'index.html?inicio=pwa');page.locator('#password').fill(PASSWORD);page.get_by_role('button',name='Desbloquear',exact=True).click();expect(page.locator('.fq-group')).to_have_count(4)
  steps.append('reapertura cifrada, intervalo PDF y URL alternativa offline ('+('servidor detenido' if engine=='webkit' else 'red emulada')+')')
  # Drain delivery of CSP events before asserting, without changing CSP.
  page.wait_for_timeout(200)
  assert not errors,errors;assert not csp,csp;assert not violations,violations
  return {'engine':engine,'status':'pass','steps':steps,'pageErrors':errors,'cspErrors':csp,'cspViolations':violations,'viewports':viewports}
 except Exception:
  # Capture the actual failure evidence first. A diagnostic screenshot
  # can itself generate a WebKit CSP violation, so do not include it.
  errors=list(errors);csp=list(csp);violations=list(violations)
  return {'engine':engine,'status':'fail','steps':steps,'error':traceback.format_exc(),'pageErrors':errors,'cspErrors':csp,'cspViolations':violations,'viewports':viewports}
 finally:context.close()

def main():
 parser=argparse.ArgumentParser();parser.add_argument('--engines',nargs='+',choices=['chromium','webkit'],default=['chromium','webkit']);parser.add_argument('--output',type=pathlib.Path,default=ROOT/'browser-results');parser.add_argument('--chromium-executable',type=str,default=None,help='Optional authorized local Chromium installation');args=parser.parse_args();args.output.mkdir(parents=True,exist_ok=True)
 results=[]
 try:
  with sync_playwright() as p:
   for name in args.engines:
    browser=None
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(APP)))
    threading.Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}/'
    stopped=False
    def stop_server():
     nonlocal stopped
     if not stopped:
      server.shutdown();server.server_close();stopped=True
    try:
     launch_options={'executable_path':args.chromium_executable} if name=='chromium' and args.chromium_executable else {}
     browser=getattr(p,name).launch(**launch_options);results.append(check(browser,name,url,args.output,stop_server))
    except Exception:results.append({'engine':name,'status':'fail','error':traceback.format_exc()})
    finally:
     if browser:browser.close()
     stop_server()
 finally:
  for result in results:
   if 'ERR_BLOCKED_BY_ADMINISTRATOR' in result.get('error',''):result['status']='blocked';result['blocker']='Browser navigation denied by environment policy.'
   elif "BrowserType.launch: Executable doesn't exist" in result.get('error',''):result['status']='blocked';result['blocker']='The requested Playwright browser binary is not installed.'
  (args.output/'report.json').write_text(json.dumps(results,ensure_ascii=False,indent=2));print(json.dumps(results,ensure_ascii=False,indent=2))
 raise SystemExit(0 if results and all(r['status']=='pass' for r in results) else 1)
if __name__=='__main__':main()
