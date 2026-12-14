import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat,mkdir,writeFile} from 'node:fs/promises';
import {resolve,join,extname,sep} from 'node:path';
import {chromium,webkit} from 'playwright';
import {auditRubricEditing} from './rubric-editing.browser.mjs';
const dist=resolve('dist'),engine=process.argv[2];
assert.ok(['chromium','webkit'].includes(engine));
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  const file=resolve(dist,'.'+decodeURIComponent(path)+(path.endsWith('/')?'index.html':''));
  if(!file.startsWith(dist+sep)||!(await stat(file)).isFile())throw Error('outside dist');
  res.writeHead(200,{'content-type':mime[extname(file)]||'application/octet-stream'});res.end(await readFile(file));
 }catch{res.writeHead(404);res.end('Not found');}
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+server.address().port+'/';
const out='build/touch-layout-'+engine;
await mkdir(out,{recursive:true});
const samples=[],errors=[];
let browser,context;
async function disclosure(page,selector,open){
 const summary=page.locator(selector+'> summary').first();
 await summary.waitFor();
 if(await summary.evaluate(n=>n.parentElement.open)!==open)await summary.click();
}
async function scan(page,name,selector,{toggle=false,disabled=false,desktop=false}={}){
 const nodes=await page.locator(selector).all();
 assert.ok(nodes.length,name+' missing controls');
 for(const node of nodes){
  await node.scrollIntoViewIfNeeded();
  const data=await node.evaluate(e=>{
   const r=e.getBoundingClientRect(),s=getComputedStyle(e);
   const p=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
   return {height:r.height,width:r.width,viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,
    inside:r.left>=-2&&r.right<=innerWidth+2,hit:p===e||e.contains(p),
    disabled:!!e.disabled,display:s.display,label:(e.getAttribute('aria-label')||e.innerText||'').trim().slice(0,100)};
  });
  samples.push({name,engine,desktop,...data});
  assert.ok(data.documentWidth<=data.viewport+2,name+' page overflow '+JSON.stringify(data));
  assert.ok(data.inside,name+' outside viewport '+JSON.stringify(data));
  if(!desktop)assert.ok(data.height>=43,name+' insufficient touch height '+JSON.stringify(data));
  if(!disabled&&!data.disabled)assert.ok(data.hit,name+' obstructed '+JSON.stringify(data));
  if(toggle){
   const before=await node.evaluate(e=>e.parentElement.open);
   await node.click();
   assert.equal(await node.evaluate(e=>e.parentElement.open),!before,name+' native disclosure');
   await node.click();
  }
 }
}
async function preferences(page,theme,style){
 await disclosure(page,'.header-tools',true);
 await page.locator('#theme-select').selectOption(theme);
 await disclosure(page,'.header-tools',true);
 await page.locator('#appnotas-style').selectOption(style);
 await page.waitForFunction(([theme,style])=>document.documentElement.dataset.appnotasStyle===style&&document.documentElement.dataset.theme===theme,[theme,style]);
 await disclosure(page,'.header-tools',false);
}
async function tab(page,key){
 await page.locator('button[data-tab="'+key+'"]').first().click();
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
}
async function closeResources(page){
 const summary=page.locator('.academic-disclosure > summary');
 if(await summary.isVisible()&&await summary.evaluate(e=>e.parentElement.open))await summary.click();
}
try{
 browser=await ({chromium,webkit}[engine]).launch({headless:true});
 // Fresh synthetic-only data per session. Never connect to Dropbox or the published app.
 for(const desktop of [false,true]){
  context=await browser.newContext({viewport:{width:desktop?1280:320,height:900},hasTouch:!desktop,locale:'es-ES',reducedMotion:'reduce',serviceWorkers:'block'});
  await context.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin&&['GET','HEAD'].includes(r.request().method())?r.continue():r.abort());
  const page=await context.newPage();
  page.on('pageerror',e=>errors.push(String(e.message)));
  const response=await page.goto(base,{waitUntil:'load'});assert.equal(response.status(),200);
  await page.locator('#password').fill('Synthetic-demo-only-2026');
  await page.locator('#confirm-password').fill('Synthetic-demo-only-2026');
  await page.locator('[data-create-mode=demo]').click();
  await page.locator('.notebook-panel').waitFor({timeout:20000});
  for(const [width,height] of desktop?[[1280,900]]:[[320,844],[390,844],[820,1180],[1180,820]]){
   await page.setViewportSize({width,height});
   for(const theme of ['light','dark','oled']){
    for(const style of ['classic','glass']){
     await preferences(page,theme,style);
     await tab(page,'cuaderno');await closeResources(page);
     const state=width+' '+theme+' '+style;
     await scan(page,'convocatorias '+state,'.notebook-eval-open',{desktop});
     await page.locator('[data-academic-quick=calculos]').click();
     await scan(page,'restablecer color '+state,'.category-color-reset',{desktop,disabled:true});
     await page.locator('[data-academic-quick=competencias]').click();
     await scan(page,'competencias '+state,'.comp-weights > summary',{desktop,toggle:true});
     await scan(page,'competencias personalizadas '+state,'.custom-competencies > summary',{desktop,toggle:true});
     await disclosure(page,'.academic-disclosure',true);
     await tab(page,'curriculo');await closeResources(page);
     await scan(page,'descripcion curricular '+state,'.curr-details > summary',{desktop,toggle:true});
     await tab(page,'cuaderno');
    }
   }
  }
  await context.close();context=null;
 }
 await auditRubricEditing(browser,base,engine);
}catch(e){
 errors.push(String(e.stack||e));console.error('AUDIT_ERROR '+JSON.stringify(errors.at(-1)));
 if(context?.pages().length)await context.pages()[0].screenshot({path:join(out,'failure.png'),animations:'disabled'}).catch(()=>{});
}finally{
 await context?.close();await browser?.close();
 server.closeAllConnections();await new Promise(done=>server.close(done));
 await writeFile(join(out,'report.json'),JSON.stringify({engine,samples,errors},null,2)+'\n');
 console.log('TOUCH '+JSON.stringify({engine,checks:samples.length,errors}));
}
assert.deepEqual(errors,[]);
