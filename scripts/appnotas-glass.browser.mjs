import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
const dir=resolve('app');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.pdf':'application/pdf'};
const server=createServer(async(req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const full=resolve(dir,pathname==='/'?'index.html':pathname.slice(1));
    if(!full.startsWith(dir+sep)){res.writeHead(403);return res.end();}
    const bytes=await readFile(full);
    res.writeHead(200,{'Content-Type':types[extname(full)]||'application/octet-stream','Cache-Control':'no-store'});
    res.end(bytes);
  }catch(e){res.writeHead(e.code==='ENOENT'?404:500);res.end(String(e.message));}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/';
try{
  for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){
    const browser=await type.launch({headless:true});
    try{
      const ctx=await browser.newContext({viewport:{width:834,height:1194},hasTouch:true,deviceScaleFactor:1});
      const page=await ctx.newPage(),errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      await page.goto(url);
      await page.locator('#password').fill('Frase ficticia para prueba óptica de AppNotas 2026');
      await page.locator('#confirm-password').fill('Frase ficticia para prueba óptica de AppNotas 2026');
      await page.locator('[data-create-mode="demo"]').click();
      await page.locator('.tabs [data-tab="cuaderno"]').waitFor({timeout:30000});
      const root=page.locator('html'),settings=page.locator('.header-tools>summary');
      assert.equal(await root.getAttribute('data-appnotas-style-choice'),'classic');
      await settings.click();
      await page.locator('#appnotas-style').selectOption('glass');
      assert.equal(await page.locator('[data-schola-optics-canvas]').count(),0);
      await settings.click();
      await page.waitForFunction(()=>['webgl','fallback'].includes(document.documentElement.dataset.appnotasOptics));
      const verify=async()=>{
        const result=await page.evaluate(()=>{
          const hosts=[...document.querySelectorAll('[data-schola-glass-active]')];
          return {count:hosts.length,safe:hosts.every(x=>x.matches('.nav-primary>button.tab[aria-current="page"],.academic-quick-nav>button[data-academic-quick][aria-current="page"]')),overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth+2};
        });
        assert(result.count>=1&&result.count<=2&&result.safe&&!result.overflow,name+' '+JSON.stringify(result));
      };
      await verify();
      await page.setViewportSize({width:390,height:844});await verify();
      // Real navigation regenerates the shell. Existing click handlers still win.
      await page.locator('.nav-primary [data-tab="planificador"]').click();
      await page.waitForFunction(()=>document.querySelector('.nav-primary [data-tab="planificador"]')?.getAttribute('aria-current')==='page');
      await page.waitForFunction(()=>document.querySelector('.nav-primary [data-tab="planificador"][data-schola-glass-active]'));
      await verify();
      await page.evaluate(()=>document.querySelector('#modal').showModal());
      await page.waitForFunction(()=>!document.querySelector('[data-schola-optics-canvas],[data-schola-glass-active]'));
      await page.evaluate(()=>document.querySelector('#modal').close());
      await page.waitForFunction(()=>document.querySelector('[data-schola-glass-active]'));
      await settings.click();
      await page.locator('#appnotas-style').selectOption('classic');
      await settings.click();
      await page.waitForFunction(()=>document.documentElement.dataset.appnotasStyleChoice==='classic'&&!document.querySelector('[data-schola-glass-active],[data-schola-optics-canvas]'));
      assert.deepEqual(errors,[]);
      await ctx.close();
    }finally{await browser.close();}
  }
}finally{await new Promise(r=>server.close(r));}
