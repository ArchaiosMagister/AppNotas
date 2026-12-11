import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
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
await mkdir('glass-screenshots',{recursive:true});
try{
  for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){
    const browser=await type.launch({headless:true,...(name==='chromium'?{args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}: {})});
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
      await page.waitForFunction(()=>document.documentElement.dataset.appnotasStyle==='glass');
      assert.equal(await page.locator('[data-schola-optics-canvas]').count(),0);
      assert.match(await page.locator('.header-tools-panel').evaluate(n=>getComputedStyle(n).boxShadow),/inset/);

      // The update controller is tested elsewhere. Here reproduce its exact
      // native textContent change, without requesting an install or update.
      const updateLabel=page.locator('.header-tools-panel .pwa-update-label');
      await page.waitForFunction(()=>!document.querySelector('.header-tools-panel[data-appnotas-motion]'));
      const labelBefore=await updateLabel.evaluate(n=>({text:n.textContent,children:n.childElementCount,disabled:n.parentElement.disabled}));
      await updateLabel.evaluate(n=>{n.textContent='Buscando…';});
      await page.waitForFunction(()=>document.querySelector('.header-tools-panel .pwa-update-label').dataset.appnotasMotion==='swap');
      assert.equal(await updateLabel.textContent(),'Buscando…');
      assert.equal(await updateLabel.evaluate(n=>n.childElementCount),labelBefore.children);
      assert.equal(await updateLabel.evaluate(n=>n.parentElement.disabled),labelBefore.disabled);
      assert.equal(await page.locator('.header-tools-panel button[data-pwa-update]').getByText('Buscando…',{exact:true}).count(),1);
      await page.waitForFunction(()=>!document.querySelector('.header-tools-panel .pwa-update-label').hasAttribute('data-appnotas-motion'));
      await updateLabel.evaluate((n,text)=>{n.textContent=text;},labelBefore.text);
      await page.waitForFunction(()=>document.querySelector('.header-tools-panel .pwa-update-label').dataset.appnotasMotion==='swap');
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.waitForFunction(()=>matchMedia('(prefers-reduced-motion: reduce)').matches&&!document.querySelector('[data-appnotas-motion="swap"]'));
      await updateLabel.evaluate(n=>{n.textContent='Buscando…';});
      await updateLabel.evaluate((n,text)=>{n.textContent=text;},labelBefore.text);
      assert.equal(await page.locator('[data-appnotas-motion="swap"]').count(),0);
      await page.emulateMedia({reducedMotion:'no-preference'});
      await page.waitForFunction(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches);
      await settings.click();
      await page.waitForFunction(()=>!document.querySelector('.header-tools').open&&document.querySelector('[data-schola-glass-active]')&&['webgl','fallback'].includes(document.documentElement.dataset.appnotasOptics));
      const verify=async()=>{
        await page.waitForFunction(()=>document.querySelector('[data-schola-glass-active]')&&['webgl','fallback'].includes(document.documentElement.dataset.appnotasOptics));
        const result=await page.evaluate(()=>{
          const hosts=[...document.querySelectorAll('[data-schola-glass-active]')];
          const width=document.documentElement.clientWidth,scrollWidth=document.documentElement.scrollWidth,overflow=scrollWidth>width+2;
          const clips=[...document.querySelectorAll('[data-appnotas-lens-clip]')];
          const outside=overflow?[...document.querySelectorAll('.shell *')].filter(n=>{
            const r=n.getBoundingClientRect();return r.width>0&&r.right>width+2&&!n.closest('.table-scroller,.room-scroll,.planner-timetable-scroll');
          }).slice(0,16).map(n=>({tag:n.tagName,id:n.id,classes:typeof n.className==='string'?n.className:'',right:Math.round(n.getBoundingClientRect().right)})):[];
          return {count:hosts.length,safe:hosts.every(x=>x.hasAttribute('data-appnotas-glass-optic')&&x.matches('button')&&!x.closest('table,.room-roster,.room-scroll,#modal,.header-tools-panel')&&!x.matches('#lock,#dropbox-sync,#undo-change,#redo-change')),lenses:document.querySelectorAll('[data-appnotas-lens]').length,clips:clips.length,clipped:clips.every(n=>n.inert&&n.getAttribute('aria-hidden')==='true'&&getComputedStyle(n).contain.includes('paint')&&getComputedStyle(n).pointerEvents==='none'),motions:document.querySelectorAll('[data-appnotas-motion]').length,width,scrollWidth,overflow,outside};
        });
        assert(result.count>=1&&result.count<=6&&result.safe&&result.lenses<=6&&result.lenses===result.clips&&result.clipped&&result.motions<=8&&!result.overflow,name+' '+JSON.stringify(result));
      };
      await verify();
      assert.match(await page.locator('.toolbar').first().evaluate(n=>getComputedStyle(n).boxShadow),/inset/);
      const academicYear=page.locator('#academic-course-select');
      const yearStyle=await academicYear.evaluate(n=>{
        const s=getComputedStyle(n),rgb=value=>value.match(/\d+(?:\.\d+)?/g).slice(0,3).map(Number);
        const luminance=values=>values.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
        const ink=luminance(rgb(s.color)),bg=luminance(rgb(s.backgroundColor));
        return {ratio:(Math.max(ink,bg)+.05)/(Math.min(ink,bg)+.05),appearance:s.appearance};
      });
      assert.ok(yearStyle.ratio>=4.5,name+' contraste '+JSON.stringify(yearStyle));
      assert.equal(yearStyle.appearance,'none');
      await page.waitForFunction(()=>document.querySelector('.course-buttons')?.hasAttribute('data-appnotas-lens')&&document.querySelector('.term-buttons')?.hasAttribute('data-appnotas-lens'));
      const periods=page.locator('.term-buttons button[data-period-choice]');
      const previousPeriod=await periods.evaluateAll(nodes=>nodes.findIndex(n=>n.getAttribute('aria-pressed')==='true'));
      assert.ok(previousPeriod>=0&&await periods.count()>1);
      const different=(previousPeriod+1)%await periods.count();
      await periods.nth(different).click();
      await page.waitForFunction(i=>document.querySelectorAll('.term-buttons button[data-period-choice]')[i]?.getAttribute('aria-pressed')==='true',different);
      await page.waitForFunction(()=>document.querySelector('.term-buttons')?.hasAttribute('data-appnotas-lens'));
      const lens=await page.locator('.term-buttons').evaluate(n=>{
        const b=n.querySelector('button.term-button[aria-pressed="true"]'),r=b.getBoundingClientRect(),s=getComputedStyle(n);
        return {width:parseFloat(s.getPropertyValue('--appnotas-lens-w')),actual:r.width,pointer:getComputedStyle(n.querySelector(':scope > [data-appnotas-lens-clip]'),'::after').pointerEvents};
      });
      assert.ok(Math.abs(lens.width-lens.actual)<1&&lens.pointer==='none',name+' '+JSON.stringify(lens));
      await periods.nth(previousPeriod).click();
      await page.waitForFunction(i=>document.querySelectorAll('.term-buttons button[data-period-choice]')[i]?.getAttribute('aria-pressed')==='true',previousPeriod);
      await verify();
      if(name==='chromium'){
        await page.waitForFunction(()=>document.documentElement.dataset.appnotasOptics==='webgl');
        await page.waitForFunction(()=>[...document.querySelectorAll('[data-schola-optics-canvas]')].some(c=>{if(c.width<2||c.height<2)return false;const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(let i=3;i<pixels.length;i+=4)if(pixels[i]>12)return true;return false;}));
      }
      await page.screenshot({path:'glass-screenshots/'+name+'-ipad-cuaderno.png',animations:'disabled'});
      await page.setViewportSize({width:390,height:844});await verify();
      await page.waitForFunction(()=>!document.querySelector('[data-appnotas-lens-moving]'));
      await verify();
      await page.screenshot({path:'glass-screenshots/'+name+'-iphone-context.png',animations:'disabled'});
      // Real navigation regenerates the shell. Existing click handlers still win.
      await page.locator('.nav-primary [data-tab="planificador"]').click();
      await page.waitForFunction(()=>document.querySelector('.nav-primary [data-tab="planificador"]')?.getAttribute('aria-current')==='page');
      await page.waitForFunction(()=>document.querySelector('.nav-primary [data-tab="planificador"][data-schola-glass-active]'));
      await verify();
      await page.setViewportSize({width:834,height:1194});
      const week=page.locator('[data-plan-mode="week"]'),month=page.locator('[data-plan-mode="month"]');
      await week.click();
      await page.waitForFunction(()=>document.querySelector('[data-plan-mode="week"]')?.getAttribute('aria-pressed')==='true');
      await month.click();
      await page.waitForFunction(()=>document.querySelector('[data-plan-mode="month"]')?.getAttribute('aria-pressed')==='true');
      await page.waitForFunction(()=>document.querySelector('.planner-view-tabs')?.hasAttribute('data-appnotas-lens'));
      assert.equal(await page.locator('.planner-view-tabs').evaluate(n=>getComputedStyle(n.querySelector(':scope > [data-appnotas-lens-clip]'),'::after').pointerEvents),'none');
      assert.ok(await page.locator('[data-appnotas-finish]').count()<=24);
      await page.locator('[data-plan-mode="schedule"]').click();
      const summer=page.locator('#plan-summer-toggle');
      await summer.waitFor();
      const oldSummer=await summer.isChecked();
      await summer.click();
      assert.equal(await summer.isChecked(),!oldSummer);
      assert.equal(await summer.getAttribute('role'),'switch');
      await page.screenshot({path:'glass-screenshots/'+name+'-ipad-interruptor.png',animations:'disabled'});
      await page.locator('#plan-prev').click();
      await page.setViewportSize({width:1194,height:834});
      await page.locator('.nav-primary [data-tab="extraescolares"]').click();
      const add=page.locator('#extracurricular-add');
      await add.waitFor();
      await verify();
      const canSplit=await add.evaluate(n=>{
        const r=n.getBoundingClientRect();
        return r.width>=r.height*2.7&&r.width+(n.hasAttribute('data-appnotas-action')?0:r.height*1.25)<=n.parentElement.clientWidth-4;
      });
      if(canSplit){
        await page.waitForFunction(()=>document.querySelector('#extracurricular-add')?.hasAttribute('data-appnotas-action'));
        assert.equal(await add.evaluate(n=>getComputedStyle(n,'::after').pointerEvents),'none');
        assert.equal(await add.evaluate(n=>getComputedStyle(n,'::before').pointerEvents),'none');
      }
      await page.screenshot({path:'glass-screenshots/'+name+'-action.png',animations:'disabled'});
      assert.equal(await add.isEnabled(),true);
      await add.click();
      await page.waitForFunction(()=>document.querySelector('#modal').open);
      await page.waitForFunction(()=>document.documentElement.dataset.appnotasOptics==='suspended'&&!document.querySelector('[data-schola-optics-canvas],[data-schola-glass-active]'));
      assert.equal(await root.getAttribute('data-appnotas-style'),'glass');
      assert.match(await page.locator('#modal').evaluate(n=>getComputedStyle(n).boxShadow),/inset/);
      await page.evaluate(()=>document.querySelector('#modal').close());
      await page.waitForFunction(()=>document.querySelector('[data-schola-glass-active]'));
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.waitForFunction(()=>document.documentElement.dataset.appnotasOptics==='fallback'&&!document.querySelector('[data-schola-optics-canvas],[data-appnotas-motion]'));
      assert.equal(await root.getAttribute('data-appnotas-style'),'glass');
      await settings.click();
      await page.locator('#appnotas-style').selectOption('auto');
      await page.waitForFunction(()=>document.documentElement.dataset.appnotasStyle==='classic');
      await page.locator('#appnotas-style').selectOption('classic');
      await settings.click();
      await page.waitForFunction(()=>document.documentElement.dataset.appnotasStyleChoice==='classic'&&!document.querySelector('[data-schola-glass-active],[data-schola-optics-canvas],[data-appnotas-lens],[data-appnotas-lens-clip],[data-appnotas-motion],[data-appnotas-gleam],[data-appnotas-action],[data-appnotas-finish],[data-appnotas-local-sweep]'));
      assert.deepEqual(errors,[]);
      await ctx.close();
      // Explicit failure of WebGL2; no reliance on a particular GPU driver.
      const fallback=await browser.newContext({viewport:{width:834,height:1194},deviceScaleFactor:1});
      await fallback.addInitScript(()=>{
        const original=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:original.call(this,type,...args);};
        try{localStorage.setItem('appnotas:appearance:glass-v1','glass');}catch{}
      });
      const plain=await fallback.newPage(),fallbackErrors=[];
      plain.on('pageerror',error=>fallbackErrors.push(error.message));
      await plain.goto(url);
      await plain.locator('#password').fill('Prueba ficticia de compatibilidad sin WebGL 2026');
      await plain.locator('#confirm-password').fill('Prueba ficticia de compatibilidad sin WebGL 2026');
      await plain.locator('[data-create-mode="demo"]').click();
      await plain.waitForFunction(()=>document.documentElement.dataset.appnotasOptics==='fallback'&&document.querySelector('[data-schola-glass-active]'));
      assert.equal(await plain.locator('[data-schola-optics-canvas]').count(),0);
      await plain.locator('.nav-primary [data-tab="planificador"]').click();
      await plain.locator('[data-plan-mode="week"]').click();
      await plain.waitForFunction(()=>document.querySelector('[data-plan-mode="week"]')?.getAttribute('aria-pressed')==='true'&&document.querySelector('.planner-view-tabs')?.hasAttribute('data-appnotas-lens'));
      await plain.locator('[data-plan-mode="month"]').click();
      await plain.waitForFunction(()=>document.querySelector('[data-plan-mode="month"]')?.getAttribute('aria-pressed')==='true');
      assert.ok(await plain.locator('[data-appnotas-finish]').count()<=24);
      await plain.screenshot({path:'glass-screenshots/'+name+'-fallback.png',animations:'disabled'});
      assert.deepEqual(fallbackErrors,[]);
      await fallback.close();
    }finally{await browser.close();}
  }
}finally{await new Promise(r=>server.close(r));}
