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
      // Reopen the real native settings disclosure after the engine has
      // loaded. Observe before clicking, so fast animations cannot be lost.
      await page.evaluate(()=>{
        window.__popupAudit=null;
        const details=document.querySelector('.header-tools'),panel=details.querySelector('.header-tools-panel');
        const read=()=>{
          const clip=panel.querySelector(':scope > [data-appnotas-popup-clip]'),ring=clip?.querySelector('[data-appnotas-popup-ring]');
          if(!clip||!ring||!ring.getAnimations().length)return;
          const style=getComputedStyle(panel),effect=ring.getAnimations()[0].effect;
          window.__popupAudit={inert:clip.inert,aria:clip.getAttribute('aria-hidden'),pointer:getComputedStyle(clip).pointerEvents,contained:getComputedStyle(clip).contain.includes('paint'),duration:effect.getTiming().duration,transform:style.transform,opacity:style.opacity,open:details.open};
        };
        const observer=new MutationObserver(read);observer.observe(panel,{childList:true,attributes:true,attributeFilter:['data-appnotas-motion']});
        window.__stopPopupAudit=()=>observer.disconnect();
      });
      await settings.click();
      await page.waitForFunction(()=>window.__popupAudit!==null);
      assert.deepEqual(await page.evaluate(()=>window.__popupAudit),{inert:true,aria:'true',pointer:'none',contained:true,duration:650,transform:'none',opacity:'1',open:true});
      await page.waitForFunction(()=>!document.querySelector('[data-appnotas-popup-clip]'));
      await page.evaluate(()=>{window.__stopPopupAudit();delete window.__popupAudit;delete window.__stopPopupAudit;});
      await settings.click();
      await page.waitForFunction(()=>!document.querySelector('.header-tools').open&&!document.querySelector('[data-appnotas-popup-clip]')&&document.querySelector('[data-schola-glass-active]'));
      // Observe all real native menus before interaction. Check the actual
      // decoration, not a timeout or a synthetic click on a pupil control.
      const auditMenu=async(detailsSelector,panelSelector)=>{
        const summary=page.locator(detailsSelector+' > summary');
        await summary.evaluate(n=>n.scrollIntoView({block:'center',inline:'nearest'}));
        await page.waitForFunction(()=>!document.querySelector('[data-appnotas-motion]'));
        await page.evaluate(({detailsSelector,panelSelector})=>{
          const details=document.querySelector(detailsSelector),panel=details.querySelector(panelSelector);
          window.__menuAudit=null;
          const observer=new MutationObserver(()=>{
            const clip=panel.querySelector(':scope > [data-appnotas-popup-clip]'),ring=clip?.querySelector('[data-appnotas-popup-ring]'),a=ring?.getAnimations()[0];
            if(!clip||!a)return;
            const r=panel.getBoundingClientRect(),s=getComputedStyle(panel);
            window.__menuAudit={inert:clip.inert,aria:clip.getAttribute('aria-hidden'),pointer:getComputedStyle(clip).pointerEvents,contained:getComputedStyle(clip).contain.includes('paint'),duration:a.effect.getTiming().duration,transform:s.transform,opacity:s.opacity,open:details.open,w:r.width,h:r.height,buttons:[...panel.querySelectorAll('button')].map(b=>[b.offsetWidth,b.offsetHeight,b.disabled])};
          });observer.observe(panel,{childList:true});
          window.__stopMenuAudit=()=>observer.disconnect();
        },{detailsSelector,panelSelector});
        await summary.click();
        await page.waitForFunction(()=>window.__menuAudit!==null&&document.documentElement.dataset.appnotasOptics==='suspended'&&!document.querySelector('[data-schola-optics-canvas]'));
        const audit=await page.evaluate(()=>window.__menuAudit),{w,h,buttons,...rest}=audit;
        assert.ok(w>0&&h>0&&buttons.length>0);
        assert.deepEqual(rest,{inert:true,aria:'true',pointer:'none',contained:true,duration:650,transform:'none',opacity:'1',open:true});
        await page.waitForFunction(()=>!document.querySelector('[data-appnotas-popup-clip],[data-appnotas-popup-static]'));
        assert.deepEqual(await page.locator(detailsSelector+' '+panelSelector).evaluate(n=>{const r=n.getBoundingClientRect();return [r.width,r.height,[...n.querySelectorAll('button')].map(b=>[b.offsetWidth,b.offsetHeight,b.disabled])];}),[w,h,buttons]);
        await summary.click();
        await page.waitForFunction(selector=>!document.querySelector(selector).open,detailsSelector);
        await page.evaluate(()=>{window.__stopMenuAudit();delete window.__stopMenuAudit;delete window.__menuAudit;});
      };
      await auditMenu('.group-actions-disclosure','.group-actions-panel');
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
 // Exercise the compiled surface's native pointer integration, including
 // cancellation, without clicking an academic command or moving its host.
 const pullAudit=await page.evaluate(async path=>{
  const {mountGlassSurface}=await import(path),api=await import(path.replace('surface.js','engine.js'));
  const button=document.createElement('button');button.textContent='Óptica';button.type='button';
  Object.assign(button.style,{position:'fixed',left:'60px',top:'60px',width:'44px',height:'44px',zIndex:'9999'});
  document.body.append(button);let view,wakes=0;
  const engine={resolveColor:()=>[245,245,245,1],add:v=>{view=v;},remove(){},wake(){wakes++;},light(){}};
  const painter={drawDom(){},drawAround(){}};
  const session=mountGlassSurface(button,'button',engine,api,painter,{opticalPull:true,captureRoot:button,theme:()=> 'light'});
  if(!session)throw Error('elastic button not mounted');
  const event=(type,id,x,y,buttons,pointerType='mouse')=>new PointerEvent(type,{bubbles:true,pointerType,pointerId:id,isPrimary:true,clientX:x,clientY:y,button:0,buttons});
  const run=()=>{for(let i=0;i<120;i++)view.step(1/60,false);};
  try{
   view.visible=true;
   // Let initial ResizeObserver measure settle before simulating a press.
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   const rect=button.getBoundingClientRect(),initial=view.lens(true);
   const beforeIdle=wakes;
   for(let i=0;i<30;i++)window.dispatchEvent(event('pointermove',1,rect.left+i,rect.top,0));
   window.dispatchEvent(event('pointerup',8,rect.left,rect.top,0));
   const idle=wakes===beforeIdle;
   button.dispatchEvent(event('pointerdown',1,rect.left+22,rect.top+22,1));
   window.dispatchEvent(event('pointermove',1,rect.right+50,rect.top+22,1));run();
   const moved=view.lens(true),after=button.getBoundingClientRect();
   const beforeOther=wakes;
   window.dispatchEvent(event('pointercancel',8,rect.right+50,rect.top+22,0));
   window.dispatchEvent(event('pointermove',1,rect.right+50,rect.top+22,1));
   const otherIdle=wakes===beforeOther;
   const fixed=rect.left===after.left&&rect.top===after.top&&rect.width===after.width&&rect.height===after.height&&!button.style.translate&&!button.style.scale;
   window.dispatchEvent(event('pointercancel',1,rect.right+50,rect.top+22,0));run();
   const rest=view.lens(true);
   button.dispatchEvent(event('pointerdown',2,rect.left+22,rect.top+22,1,'touch'));
   window.dispatchEvent(event('pointermove',2,rect.right+50,rect.top+22,1,'touch'));run();
   const touch=view.lens(true);window.dispatchEvent(event('pointerup',2,rect.right+50,rect.top+22,0,'touch'));run();
   const restTouch=view.lens(true);
   const cx=rect.left+22,cy=rect.top+22;
   let clicks=0;button.addEventListener('click',()=>clicks++);
   const startTouch=id=>button.dispatchEvent(event('pointerdown',id,cx,cy,1,'touch'));
   const endTouch=id=>button.dispatchEvent(event('pointerup',id,cx,cy,0,'touch'));
   const sizeAfter=()=>{for(let i=0;i<5;i++)view.step(1/60,false);return view.lens(true);};
   startTouch(3);endTouch(3);const echoed=sizeAfter();
   const pulse=echoed.hx>restTouch.hx+.1&&Math.abs(echoed.cx-restTouch.cx)<.01;
   run();const echoRest=view.lens(true);
   const pulseSettled=Math.abs(echoRest.hx-restTouch.hx)<.01;
   startTouch(4);window.dispatchEvent(event('pointercancel',4,cx,cy,0,'touch'));
   const cancelled=Math.abs(sizeAfter().hx-restTouch.hx)<.01;run();
   startTouch(5);button.dispatchEvent(event('pointermove',5,cx+15,cy,1,'touch'));endTouch(5);
   const dragged=Math.abs(sizeAfter().hx-restTouch.hx)<.01;run();
   startTouch(6);window.dispatchEvent(new Event('scroll'));endTouch(6);
   const scrolled=Math.abs(sizeAfter().hx-restTouch.hx)<.01;run();
   startTouch(7);endTouch(7);view.step(1/60,true);
   const still=Math.abs(view.lens(true).hx-restTouch.hx)<.01;run();
   startTouch(8);button.disabled=true;endTouch(8);
   const disabled=Math.abs(sizeAfter().hx-restTouch.hx)<.01;button.disabled=false;run();
   const endRect=button.getBoundingClientRect();
   return {idle,otherIdle,pulled:moved.cx>initial.cx+1,fixed,settled:Math.abs(rest.cx-initial.cx)<.01,touchFixed:Math.abs(touch.cx-initial.cx)<.01,pulse,pulseSettled,cancelled,dragged,scrolled,still,disabled,native:button.textContent==='Óptica'&&clicks===0&&endRect.width===rect.width&&endRect.height===rect.height};
  }finally{session.dispose();button.remove();}
 },url+'src/glass/surface.js');
 assert.deepEqual(pullAudit,{idle:true,otherIdle:true,pulled:true,fixed:true,settled:true,touchFixed:true,pulse:true,pulseSettled:true,cancelled:true,dragged:true,scrolled:true,still:true,disabled:true,native:true});

      const allow=await page.evaluate(async()=>{
        const {allowsOpticalPull}=await import('/src/glass/adapter.js');
        const b=document.createElement('button');b.id='plan-next';
        const planner=allowsOpticalPull(b,'button');b.id='lock';
        const lock=allowsOpticalPull(b,'button');b.id='extracurricular-add';
        return {planner,lock,action:allowsOpticalPull(b,'action')};
      });assert.deepEqual(allow,{planner:true,lock:false,action:false});
      const paletteGuard=await page.evaluate(()=>{
        const canvas=document.querySelector('[data-appnotas-optical-theme]>[data-schola-optics-canvas]');if(!canvas)return null;
        const root=document.documentElement,old=root.getAttribute('data-theme'),own=canvas.parentElement.dataset.appnotasOpticalTheme;
        try{return ['light','dark','oled'].filter(x=>x!==own).every(x=>{root.dataset.theme=x;return getComputedStyle(canvas).visibility==='hidden';});}
        finally{if(old===null)root.removeAttribute('data-theme');else root.dataset.theme=old;}
      });if(name==='chromium')assert.equal(paletteGuard,true);else if(paletteGuard!==null)assert.equal(paletteGuard,true);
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
      // Audit only geometry and native state of the fictitious course selector.
      await academicYear.focus();
      assert.ok(await academicYear.evaluate(n=>!getComputedStyle(n).transitionProperty.split(',').map(s=>s.trim()).some(s=>s==='all'||s==='box-shadow')),'El reflejo no debe heredar la transición de box-shadow');
      const beforeLight=await academicYear.evaluate(n=>({w:n.offsetWidth,h:n.offsetHeight,arrow:getComputedStyle(n).backgroundImage,shadow:getComputedStyle(n).boxShadow,value:n.value,focused:n===document.activeElement}));
      const fieldBox=await academicYear.boundingBox();assert.ok(fieldBox&&fieldBox.width>12&&fieldBox.height>8);
      const pointer=async(type,x,y,pointerType='mouse')=>academicYear.dispatchEvent(type,{pointerType,isPrimary:true,pointerId:7,button:0,clientX:x,clientY:y,bubbles:true});
      const fieldLeft=fieldBox.x+4,fieldRight=fieldBox.x+fieldBox.width-4,fieldY=fieldBox.y+fieldBox.height/2;
      await pointer('pointermove',fieldLeft,fieldY);
      await page.waitForFunction(()=>parseFloat(document.querySelector('#academic-course-select').style.getPropertyValue('--appnotas-field-light-x'))>2);
      const lit=await academicYear.evaluate(n=>({w:n.offsetWidth,h:n.offsetHeight,arrow:getComputedStyle(n).backgroundImage,shadow:getComputedStyle(n).boxShadow,value:n.value,focused:n===document.activeElement}));
      assert.notEqual(lit.shadow,beforeLight.shadow);assert.deepEqual({...lit,shadow:beforeLight.shadow},beforeLight);
      await pointer('pointermove',fieldRight,fieldY);
      await page.waitForFunction(()=>parseFloat(document.querySelector('#academic-course-select').style.getPropertyValue('--appnotas-field-light-x'))< -2);
      assert.notEqual(await academicYear.evaluate(n=>getComputedStyle(n).boxShadow),lit.shadow);
      await pointer('pointerout',fieldRight,fieldY);
      await page.waitForFunction(()=>!document.querySelector('[data-appnotas-field-glint]')&&!document.querySelector('#academic-course-select').style.getPropertyValue('--appnotas-field-light-x'));
      assert.deepEqual(await academicYear.evaluate(n=>({w:n.offsetWidth,h:n.offsetHeight,arrow:getComputedStyle(n).backgroundImage,shadow:getComputedStyle(n).boxShadow,value:n.value,focused:n===document.activeElement})),beforeLight);
      await pointer('pointerdown',fieldLeft,fieldY,'touch');
      await page.waitForFunction(()=>document.querySelector('#academic-course-select').hasAttribute('data-appnotas-field-glint'));
      await pointer('pointercancel',fieldLeft,fieldY,'touch');
      await page.waitForFunction(()=>!document.querySelector('[data-appnotas-field-glint]'));
      await pointer('pointermove',fieldRight,fieldY,'touch');
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      assert.equal(await page.locator('[data-appnotas-field-glint]').count(),0);
      await academicYear.blur();
      await page.waitForFunction(()=>document.querySelector('.course-buttons')?.hasAttribute('data-appnotas-lens')&&document.querySelector('.term-buttons')?.hasAttribute('data-appnotas-lens'));
      const periods=page.locator('.term-buttons button[data-period-choice]');
      const previousPeriod=await periods.evaluateAll(nodes=>nodes.findIndex(n=>n.getAttribute('aria-pressed')==='true'));
      assert.ok(previousPeriod>=0&&await periods.count()>1);
      const different=(previousPeriod+1)%await periods.count();
      // Real period changes rebuild the shell. Pause the first physical
      // contour at 110 ms and require the second to begin exactly there.
      await page.waitForFunction(()=>!document.querySelector('[data-appnotas-lens-moving]'));
      await page.evaluate(()=>{
        const seen=new WeakSet(),box=(group,node)=>{const a=group.getBoundingClientRect(),b=node.getBoundingClientRect();return [b.x-a.x,b.y-a.y,b.width,b.height];};
        const group=document.querySelector('.term-buttons');
        window.__lensAudit={initial:box(group,group.querySelector('[data-appnotas-lens-ring]')),samples:[]};
        const observer=new MutationObserver(()=>{
          const group=document.querySelector('.term-buttons'),ring=group?.querySelector('[data-appnotas-lens-ring]'),a=ring?.getAnimations()[0];
          if(!a||seen.has(a)||window.__lensAudit.samples.length>=2)return;
          const selected=group.querySelector('button.term-button[aria-pressed="true"]'),ordinal=[...group.querySelectorAll('button.term-button')].indexOf(selected);
          seen.add(a);
          // A same-selection rebuild may replay the in-flight spring.
          // It must resume the original phase, not count as another choice.
          if(window.__lensAudit.samples[0]?.ordinal===ordinal){
            const replay={actual:box(group,ring),time:a.currentTime,state:a.playState};
            (window.__lensAudit.replays??=[]).push(replay);return;
          }
          a.pause();a.currentTime=window.__lensAudit.samples.length===0?110:0;
          window.__lensAudit.samples.push({actual:box(group,ring),target:box(group,selected),duration:a.effect.getTiming().duration,ordinal,inert:ring.parentNode.inert,pointer:getComputedStyle(ring).pointerEvents});
        });
        observer.observe(document.querySelector('#app'),{childList:true,subtree:true,attributes:true,attributeFilter:['data-appnotas-lens-moving']});
        const click=e=>{
          const button=e.target.closest?.('.term-buttons button.term-button'),group=button?.closest('.term-buttons');
          if(!group||!window.__lensAudit.samples.length||button.getAttribute('aria-pressed')==='true')return;
          const ring=group.querySelector('[data-appnotas-lens-ring]'),a=ring?.getAnimations()[0];
          window.__lensAudit.beforeClick=ring?{actual:box(group,ring),time:a?.currentTime,state:a?.playState}:null;
        };
        window.addEventListener('click',click,{capture:true});
        window.__stopLensAudit=()=>{observer.disconnect();window.removeEventListener('click',click,true);};
      });
      await periods.nth(different).click();
      await page.waitForFunction(i=>document.querySelectorAll('.term-buttons button[data-period-choice]')[i]?.getAttribute('aria-pressed')==='true',different);
      await page.waitForFunction(()=>document.querySelector('.term-buttons')?.hasAttribute('data-appnotas-lens'));
      const lens=await page.locator('.term-buttons').evaluate(n=>{
        const b=n.querySelector('button.term-button[aria-pressed="true"]'),r=b.getBoundingClientRect(),s=getComputedStyle(n);
        return {width:parseFloat(s.getPropertyValue('--appnotas-lens-w')),actual:r.width,pointer:getComputedStyle(n.querySelector(':scope > [data-appnotas-lens-clip] > [data-appnotas-lens-ring]')).pointerEvents};
      });
      assert.ok(Math.abs(lens.width-lens.actual)<1&&lens.pointer==='none',name+' '+JSON.stringify(lens));
      await page.waitForFunction(()=>window.__lensAudit.samples.length===1);
      await periods.nth(previousPeriod).click();
      await page.waitForFunction(i=>document.querySelectorAll('.term-buttons button[data-period-choice]')[i]?.getAttribute('aria-pressed')==='true',previousPeriod);
      await page.waitForFunction(()=>window.__lensAudit.samples.length===2);
      const continuity=await page.evaluate(()=>window.__lensAudit),[first,second]=continuity.samples;
      assert.equal(first.ordinal,different);assert.equal(second.ordinal,previousPeriod);
      assert.equal(first.duration,440);assert.equal(second.duration,440);
      assert.ok(first.inert&&second.inert&&first.pointer==='none'&&second.pointer==='none');
      const difference=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])));
      assert.ok(difference(first.actual,continuity.initial)>1&&difference(first.actual,first.target)>1,JSON.stringify(continuity));
      assert.ok(continuity.beforeClick&&difference(first.actual,continuity.beforeClick.actual)<1.5,'Previous spring was lost before the next selection: '+JSON.stringify(continuity));
      assert.ok(difference(continuity.beforeClick.actual,second.actual)<1.5,'Selection rim jumped on rebuilt shell: '+JSON.stringify(continuity));
      for(const replay of continuity.replays??[])assert.ok(difference(first.actual,replay.actual)<1.5,'Same-selection rebuild lost the spring: '+JSON.stringify(continuity));
      await page.evaluate(()=>{window.__stopLensAudit();delete window.__lensAudit;delete window.__stopLensAudit;document.querySelector('.term-buttons [data-appnotas-lens-ring]').getAnimations()[0]?.play();});
      await page.waitForFunction(()=>!document.querySelector('[data-appnotas-lens-moving]'));
      await verify();
      if(name==='chromium'){
        await page.waitForFunction(()=>document.documentElement.dataset.appnotasOptics==='webgl');
        await page.waitForFunction(()=>[...document.querySelectorAll('[data-schola-optics-canvas]')].some(c=>{if(c.width<2||c.height<2)return false;const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(let i=3;i<pixels.length;i+=4)if(pixels[i]>12)return true;return false;}));
      }
      await auditMenu('.notebook-more-actions','.notebook-more-panel');
      await verify();
      await page.screenshot({path:'glass-screenshots/'+name+'-ipad-cuaderno.png',animations:'disabled'});
      await page.setViewportSize({width:390,height:844});await verify();
      await auditMenu('.notebook-more-actions','.notebook-more-panel');
      await verify();
      await auditMenu('.group-actions-disclosure','.group-actions-panel');
      await verify();
      await page.waitForFunction(()=>!document.querySelector('[data-appnotas-lens-moving]'));
      await verify();
      await page.screenshot({path:'glass-screenshots/'+name+'-iphone-context.png',animations:'disabled'});
      // Real navigation regenerates the shell. Existing click handlers still win.
      await page.locator('.nav-primary [data-tab="planificador"]').click();
      await page.waitForFunction(()=>document.querySelector('.nav-primary [data-tab="planificador"]')?.getAttribute('aria-current')==='page');
      await page.waitForFunction(()=>document.querySelector('.nav-primary [data-tab="planificador"][data-schola-glass-active]'));
      await verify();
      await page.setViewportSize({width:834,height:1194});
      await auditMenu('.planner-create-menu','.planner-create-options');
      await page.setViewportSize({width:390,height:844});
      await auditMenu('.planner-create-menu','.planner-create-options');
      await page.setViewportSize({width:834,height:1194});
      const week=page.locator('[data-plan-mode="week"]'),month=page.locator('[data-plan-mode="month"]');
      await week.click();
      await page.waitForFunction(()=>document.querySelector('[data-plan-mode="week"]')?.getAttribute('aria-pressed')==='true');
      await month.click();
      await page.waitForFunction(()=>document.querySelector('[data-plan-mode="month"]')?.getAttribute('aria-pressed')==='true');
      // A native reconstruction may leave the marker before its decoration
      // is reattached. Require the actual connected ring and its inertness.
      await page.waitForFunction(()=>{
        const n=document.querySelector('.planner-view-tabs[data-appnotas-lens] > [data-appnotas-lens-clip] > [data-appnotas-lens-ring]');
        return n instanceof HTMLElement&&n.isConnected&&getComputedStyle(n).pointerEvents==='none';
      });
      assert.ok(await page.locator('[data-appnotas-finish]').count()<=24);
      await page.locator('[data-plan-mode="schedule"]').click();
      const summer=page.locator('#plan-summer-toggle');
      await summer.waitFor();
      const oldSummer=await summer.isChecked();
      await summer.scrollIntoViewIfNeeded();
      const summerBefore=await summer.evaluate(n=>({w:n.offsetWidth,h:n.offsetHeight,duration:getComputedStyle(n,'::before').transitionDuration,transform:getComputedStyle(n,'::before').transform}));
      assert.match(summerBefore.duration,/0\.65s/);
      await page.evaluate(()=>{
        const original=document.querySelector('#plan-summer-toggle');
        const audit={started:null,replacedAt:null,resume:null};
        window.__summerMotionAudit=audit;
        const changed=event=>{if(event.target===original)audit.started=performance.now();};
        document.addEventListener('change',changed,{capture:true});
        const observer=new MutationObserver(()=>{
          const n=document.querySelector('#plan-summer-toggle');if(!n||n===original||audit.started===null)return;
          if(audit.replacedAt===null)audit.replacedAt=performance.now()-audit.started;
          if(n.hasAttribute('data-appnotas-switch-resume')){
            const s=getComputedStyle(n,'::before');
            audit.resume={mode:n.dataset.appnotasSwitchResume,delay:parseFloat(n.style.getPropertyValue('--an-switch-delay')),animation:s.animationName,duration:s.animationDuration,role:n.getAttribute('role'),checked:n.checked};
          }
        });observer.observe(document.querySelector('#app'),{subtree:true,childList:true,attributes:true,attributeFilter:['data-appnotas-switch-resume']});
        window.__stopSummerAudit=()=>{observer.disconnect();document.removeEventListener('change',changed,{capture:true});};
      });
      await summer.click();
      assert.equal(await summer.isChecked(),!oldSummer);
      await page.waitForFunction(()=>window.__summerMotionAudit.replacedAt!==null&&!document.querySelector('#plan-summer-toggle').disabled);
      await page.waitForFunction(()=>performance.now()-window.__summerMotionAudit.started>700&&!document.querySelector('[data-appnotas-switch-resume]'));
      const summerAudit=await page.evaluate(()=>window.__summerMotionAudit);
      assert.ok(summerAudit.started!==null&&summerAudit.replacedAt>=0);
      if(summerAudit.replacedAt<400)assert.ok(summerAudit.resume,'The replacement arrived within the active spring and must resume it: '+JSON.stringify(summerAudit));
      if(summerAudit.resume){
        assert.equal(summerAudit.resume.mode,oldSummer?'off':'on');assert.equal(summerAudit.resume.animation,oldSummer?'appnotas-switch-off':'appnotas-switch-on');
        assert.equal(summerAudit.resume.duration,'0.65s');assert.equal(summerAudit.resume.role,'switch');assert.equal(summerAudit.resume.checked,!oldSummer);
        assert.ok(summerAudit.resume.delay<=0&&summerAudit.resume.delay> -650);
      }
      assert.equal(await summer.getAttribute('role'),'switch');
      assert.deepEqual(await summer.evaluate(n=>[n.offsetWidth,n.offsetHeight,n.checked,n.disabled,n.style.getPropertyValue('--an-switch-delay')]),[summerBefore.w,summerBefore.h,!oldSummer,false,'']);
      assert.equal(await summer.evaluate(n=>getComputedStyle(n,'::before').transform),oldSummer?'none':'matrix(1, 0, 0, 1, 19, 0)');
      await page.evaluate(()=>{window.__stopSummerAudit();delete window.__stopSummerAudit;delete window.__summerMotionAudit;});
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
      await page.evaluate(()=>{
        const modal=document.querySelector('#modal');
        window.__modalAudit=null;
        const observer=new MutationObserver(()=>{
          const clip=modal.querySelector(':scope > [data-appnotas-popup-clip]'),ring=clip?.querySelector('[data-appnotas-popup-ring]'),a=ring?.getAnimations()[0];
          if(!clip||!a)return;
          const s=getComputedStyle(modal);
          window.__modalAudit={inert:clip.inert,pointer:getComputedStyle(clip).pointerEvents,duration:a.effect.getTiming().duration,transform:s.transform,opacity:s.opacity,open:modal.open,focused:modal.contains(document.activeElement)};
        });observer.observe(modal,{childList:true});
        window.__stopModalAudit=()=>observer.disconnect();
      });
      await add.click();
      await page.waitForFunction(()=>document.querySelector('#modal').open);
      await page.waitForFunction(()=>window.__modalAudit!==null);
      assert.deepEqual(await page.evaluate(()=>window.__modalAudit),{inert:true,pointer:'none',duration:600,transform:'none',opacity:'1',open:true,focused:true});
      await page.evaluate(()=>{window.__stopModalAudit();delete window.__stopModalAudit;delete window.__modalAudit;});
      await page.waitForFunction(()=>document.documentElement.dataset.appnotasOptics==='suspended'&&!document.querySelector('[data-schola-optics-canvas],[data-schola-glass-active]'));
      assert.equal(await root.getAttribute('data-appnotas-style'),'glass');
      assert.match(await page.locator('#modal').evaluate(n=>getComputedStyle(n).boxShadow),/inset/);
      await page.evaluate(()=>document.querySelector('#modal').close());
      await page.waitForFunction(()=>document.querySelector('[data-schola-glass-active]')&&!document.querySelector('[data-appnotas-popup-clip],[data-appnotas-popup-static]'));
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.waitForFunction(()=>document.documentElement.dataset.appnotasOptics==='fallback'&&!document.querySelector('[data-schola-optics-canvas],[data-appnotas-motion]'));
      assert.equal(await root.getAttribute('data-appnotas-style'),'glass');
      await settings.click();
      await page.locator('#appnotas-style').selectOption('auto');
      await page.waitForFunction(()=>document.documentElement.dataset.appnotasStyle==='classic');
      await page.locator('#appnotas-style').selectOption('classic');
      await settings.click();
      await page.waitForFunction(()=>document.documentElement.dataset.appnotasStyleChoice==='classic'&&!document.querySelector('[data-schola-glass-active],[data-schola-optics-canvas],[data-appnotas-lens],[data-appnotas-lens-clip],[data-appnotas-motion],[data-appnotas-gleam],[data-appnotas-action],[data-appnotas-finish],[data-appnotas-local-sweep],[data-appnotas-popup-clip],[data-appnotas-field-glint],[data-appnotas-rim-glint],[data-appnotas-switch-resume],[data-appnotas-planner-clip],[data-appnotas-planner-static],[data-appnotas-touch-clip],[data-appnotas-touch-static]'));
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
      await plain.bringToFront();
      // Each additional control stays a real native select. No production
      // value or option text is used by the decoration; the test uses demo data.
      const auditConsultationField=async(field,label)=>{
        await field.scrollIntoViewIfNeeded();
        await field.focus();
        const read=()=>field.evaluate(n=>{const r=n.getBoundingClientRect(),s=getComputedStyle(n);return {geometry:[r.x,r.y,r.width,r.height],ink:s.color,fill:s.backgroundColor,image:s.backgroundImage,appearance:s.appearance,value:n.value,focused:n===document.activeElement,shadow:s.boxShadow,outline:s.outline};});
        const pointer=(type,ratio,pointerType='mouse')=>field.evaluate((n,{type,ratio,pointerType})=>{
          const r=n.getBoundingClientRect();n.dispatchEvent(new PointerEvent(type,{bubbles:true,isPrimary:true,pointerType,pointerId:96,button:0,clientX:r.left+r.width*ratio,clientY:r.top+r.height/2}));
        },{type,ratio,pointerType});
        await pointer('pointerout',.5);
        await plain.waitForFunction(()=>!document.querySelector('[data-appnotas-field-glint],[data-appnotas-card-glint]'));
        await plain.waitForFunction(()=>document.documentElement.dataset.appnotasStyle==='glass'&&matchMedia('(prefers-reduced-motion:no-preference)').matches);
        const before=await read();assert.equal(before.focused,true);
        assert.equal(before.appearance,'none',name+' '+label+' appearance');
        assert.notEqual(before.shadow,'none',name+' '+label+' baseline shadow');
        assert.match(before.image,/linear-gradient/);
        const reserved=await field.evaluate(n=>{const s=getComputedStyle(n);return {end:parseFloat(s.paddingInlineEnd),native:n instanceof HTMLSelectElement,options:n.options.length,arrow:s.backgroundPosition};});
        assert.ok(reserved.native&&reserved.options>0&&reserved.end>=28,JSON.stringify(reserved));
        const id=await field.getAttribute('id');
        const waitLight=sign=>plain.waitForFunction(({id,sign})=>{
          const n=document.getElementById(id);
          return n?.hasAttribute('data-appnotas-field-glint')&&parseFloat(n.style.getPropertyValue('--appnotas-field-light-x'))*sign>2;
        },{id,sign});
        await pointer('pointermove',.08);await waitLight(1);
        const left=await read();assert.notEqual(left.shadow,before.shadow,name+' '+label+' painted left reflection');assert.deepEqual({...left,shadow:before.shadow},before);
        await pointer('pointermove',.92);await waitLight(-1);
        const right=await read();assert.notEqual(right.shadow,left.shadow,name+' '+label+' painted right reflection');assert.deepEqual({...right,shadow:before.shadow},before);
        assert.equal(await plain.locator('[data-appnotas-card-glint]').count(),0);
        await plain.screenshot({path:'glass-screenshots/'+name+'-'+label+'-field-light.png',animations:'disabled'});
        await pointer('pointerout',.92);
        await plain.waitForFunction(()=>!document.querySelector('[data-appnotas-field-glint]'));
        assert.deepEqual(await read(),before);
        await pointer('pointerdown',.08,'touch');await waitLight(1);
        await pointer('pointercancel',.08,'touch');
        await plain.waitForFunction(()=>!document.querySelector('[data-appnotas-field-glint]'));
        await pointer('pointermove',.92,'touch');
        await plain.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
        assert.equal(await plain.locator('[data-appnotas-field-glint]').count(),0);
        assert.equal(await field.inputValue(),before.value);
        await field.blur();
      };
      // Real planner visit; measure the native panels and controls in
      // the middle of a decorative arrival. No fixture data is changed.
      await plain.evaluate(()=>{
        const app=document.querySelector('#app'),seen=new WeakSet(),audit={samples:[]};window.__plannerContourAudit=audit;
        const geometry=n=>{const r=n.getBoundingClientRect(),s=getComputedStyle(n),control=n.querySelector('#plan-year,#plan-date');const q=control.getBoundingClientRect(),cs=getComputedStyle(control);return {w:r.width,h:r.height,control:[q.x-r.x,q.y-r.y,q.width,q.height],ink:cs.color,fill:cs.backgroundColor,transform:s.transform,scale:s.scale,opacity:s.opacity};};
        const read=()=>{
          for(const host of app.querySelectorAll('.planner-view > section.planner-intro,.planner-view > section.planner-controls')){
            const clip=host.querySelector(':scope > [data-appnotas-planner-clip]'),ring=clip?.firstElementChild,a=ring?.getAnimations()[0];
            if(!a||seen.has(a))continue;
            seen.add(a);const timing=a.effect.getTiming();a.pause();a.currentTime=timing.delay+180;
            const during=geometry(host);
            clip.style.display='none';const without=geometry(host);clip.style.removeProperty('display');
            audit.samples.push({intro:host.classList.contains('planner-intro'),duration:timing.duration,delay:timing.delay,during,without,inert:clip.inert,aria:clip.getAttribute('aria-hidden'),pointer:getComputedStyle(clip).pointerEvents,contained:getComputedStyle(clip).contain.includes('paint'),ringOpacity:Number(getComputedStyle(ring).opacity),ringTransform:getComputedStyle(ring).transform,hostAnimations:host.getAnimations().filter(x=>x.effect?.getKeyframes().some(k=>['transform','translate','scale','opacity'].some(p=>p in k))).length});
          }
        };
        const observer=new MutationObserver(read);observer.observe(app,{childList:true,subtree:true});window.__stopPlannerContourAudit=()=>observer.disconnect();
      });
      await plain.locator('.nav-primary [data-tab="planificador"]').click();
      await plain.waitForFunction(()=>window.__plannerContourAudit.samples.length>=1);
      const arrival=await plain.evaluate(()=>window.__plannerContourAudit.samples);
      assert.ok(arrival.length<=2,JSON.stringify(arrival));
      assert.deepEqual(arrival.map(x=>x.delay).sort((a,b)=>a-b),arrival.map((_,i)=>55*i));
      assert.ok(arrival.some(x=>x.intro),'The fixed planner introduction must receive a contour');
      for(const sample of arrival){
        assert.equal(sample.duration,520);assert.equal(sample.inert,true);assert.equal(sample.aria,'true');assert.equal(sample.pointer,'none');assert.equal(sample.contained,true);assert.ok(sample.ringOpacity>.1&&sample.ringTransform!=='none');assert.equal(sample.hostAnimations,0);
        assert.equal(sample.during.opacity,'1');assert.equal(sample.during.transform,'none');assert.deepEqual(sample.during,sample.without);
      }
      assert.equal(await plain.locator('.planner-content [data-appnotas-planner-clip],.planner-weekday [data-appnotas-planner-clip],.planner-bottom [data-appnotas-planner-clip]').count(),0);
      await plain.screenshot({path:'glass-screenshots/'+name+'-planner-arrival.png',animations:'allow'});
      await plain.evaluate(()=>{for(const ring of document.querySelectorAll('[data-appnotas-planner-ring]'))ring.getAnimations()[0]?.play();});
      await plain.waitForFunction(()=>!document.querySelector('[data-appnotas-planner-clip],[data-appnotas-planner-static]'));
      await plain.locator('[data-plan-mode="week"]').click();
      await plain.waitForFunction(()=>document.querySelector('[data-plan-mode="week"]')?.getAttribute('aria-pressed')==='true'&&document.querySelector('.planner-view-tabs')?.hasAttribute('data-appnotas-lens'));
      await plain.locator('[data-plan-mode="month"]').click();
      await plain.waitForFunction(()=>document.querySelector('[data-plan-mode="month"]')?.getAttribute('aria-pressed')==='true');
      await plain.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      assert.equal(await plain.evaluate(()=>window.__plannerContourAudit.samples.length),arrival.length,'Planner modes must not replay arrival');
      await plain.evaluate(()=>{window.__stopPlannerContourAudit();delete window.__stopPlannerContourAudit;delete window.__plannerContourAudit;});
      assert.equal(await plain.locator('[data-appnotas-planner-clip]').count(),0);
      assert.ok(await plain.locator('[data-appnotas-finish]').count()<=24);
      {
        // The same native control remains functional without WebGL. Audit a
        // fixed unselected command; use only the fictitious planner.
        const cmd=plain.locator('.planner-view-tabs>button[data-plan-mode="week"]');
        await plain.bringToFront();
        await cmd.waitFor({state:'visible'});
        await cmd.scrollIntoViewIfNeeded();
        await plain.waitForFunction(()=>!document.hidden&&document.documentElement.dataset.appnotasOptics==='fallback'&&!document.querySelector('[data-appnotas-motion]'));
        // A planner change rebuilds its buttons and may restore focus or
        // scroll. Require a stable live rectangle before the pointer audit.
        const stable=await cmd.evaluate(n=>new Promise(resolve=>{
          let previous='',count=0,frames=0;
          const tick=()=>{const r=n.getBoundingClientRect(),v=window.visualViewport;
            const key=[r.left,r.top,r.width,r.height,scrollX,scrollY,v?.offsetLeft,v?.offsetTop,v?.width,v?.height].map(x=>Number(x||0).toFixed(2)).join('/');
            count=key===previous?count+1:0;previous=key;
            if(count>=6||++frames>=120)resolve({stable:count>=6,w:r.width,h:r.height,visible:r.left<innerWidth&&r.right>0&&r.top<innerHeight&&r.bottom>0,connected:n.isConnected});
            else requestAnimationFrame(tick);
          };requestAnimationFrame(tick);
        }));
        assert.ok(stable.stable&&stable.visible&&stable.connected&&stable.w>12&&stable.h>12,JSON.stringify(stable));
        const readRim=()=>cmd.evaluate(n=>{const s=getComputedStyle(n),r=n.getBoundingClientRect();return {geometry:[r.x,r.y,r.width,r.height],fill:s.backgroundImage,background:s.backgroundColor,color:s.color,shadow:s.boxShadow,selected:n.getAttribute('aria-pressed')};});
        const rimPointer=(type,side,pointerType='mouse')=>cmd.evaluate((n,{type,side,pointerType})=>{
          const r=n.getBoundingClientRect(),ratio=side==='left'?.1:.9;
          n.dispatchEvent(new PointerEvent(type,{pointerType,isPrimary:true,pointerId:8,button:0,clientX:r.left+r.width*ratio,clientY:r.top+r.height*ratio,bubbles:true}));
        },{type,side,pointerType});
        await rimPointer('pointerout','left');
        await plain.waitForFunction(()=>!document.querySelector('[data-appnotas-rim-glint]')&&!document.querySelector('.planner-view-tabs>button[data-plan-mode="week"]').getAnimations().some(a=>a.transitionProperty==='box-shadow'));
        const original=await readRim();
        const waitRim=async sign=>{
          try{await plain.waitForFunction(sign=>{
            const n=document.querySelector('.planner-view-tabs>button[data-plan-mode="week"]');
            if(!n?.hasAttribute('data-appnotas-rim-glint'))return false;
            const x=parseFloat(n.style.getPropertyValue('--appnotas-rim-x'));
            const s=getComputedStyle(n).boxShadow;
            const offset=s.match(/(-?\d+(?:\.\d+)?)px\s+(-?\d+(?:\.\d+)?)px/);
            return x*sign>3&&offset&&Number(offset[1])*sign>2;
          },sign,{timeout:10000});}
          catch(error){
            const state=await cmd.evaluate(n=>{const r=n.getBoundingClientRect(),v=window.visualViewport,s=getComputedStyle(n);return {
              style:document.documentElement.dataset.appnotasStyle,optics:document.documentElement.dataset.appnotasOptics,visible:!document.hidden,active:document.hasFocus(),motion:matchMedia('(prefers-reduced-motion: reduce)').matches,dialog:!!document.querySelector('dialog[open]'),popup:!!document.querySelector('.header-tools[open],.group-actions-disclosure[open],.planner-create-menu[open],.notebook-more-actions[open]'),
              ancestorMotion:!!n.closest('[data-appnotas-motion]'),ready:n.hasAttribute('data-schola-optics-ready'),rect:[r.left,r.top,r.width,r.height],scroll:[scrollX,scrollY],visual:[v?.offsetLeft,v?.offsetTop,v?.width,v?.height],offset:n.style.getPropertyValue('--appnotas-rim-x'),glint:n.hasAttribute('data-appnotas-rim-glint'),shadow:s.boxShadow,transition:s.transitionProperty};});
            throw Error(name+' fallback command rim '+sign+': '+JSON.stringify(state),{cause:error});
          }
        };
        await rimPointer('pointermove','left');
        await waitRim(1);
        const lit=await readRim();assert.notEqual(lit.shadow,original.shadow);assert.deepEqual({...lit,shadow:original.shadow},original);
        await rimPointer('pointermove','right');
        await waitRim(-1);
        const opposite=await readRim();assert.notEqual(opposite.shadow,lit.shadow);assert.deepEqual({...opposite,shadow:original.shadow},original);
        await plain.screenshot({path:'glass-screenshots/'+name+'-command-rim.png',animations:'disabled'});
        await rimPointer('pointerout','right');
        await plain.waitForFunction(()=>!document.querySelector('[data-appnotas-rim-glint]')&&!document.querySelector('.planner-view-tabs>button[data-plan-mode="week"]').style.getPropertyValue('--appnotas-rim-base'));
        await rimPointer('pointerdown','left','touch');
        await plain.waitForFunction(()=>document.querySelector('.planner-view-tabs>button[data-plan-mode="week"]').hasAttribute('data-appnotas-rim-glint'));
        await rimPointer('pointercancel','left','touch');
        await plain.waitForFunction(()=>!document.querySelector('[data-appnotas-rim-glint]'));
        await rimPointer('pointermove','right','touch');
        await plain.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
        assert.equal(await plain.locator('[data-appnotas-rim-glint]').count(),0);
        // Both pointer events can occur in one frame. Inspect the actual
        // animation of the inert ring, without synthesizing a click.
        const tapAudit=await cmd.evaluate(n=>{
          const rect=n.getBoundingClientRect(),box=()=>{const r=n.getBoundingClientRect(),s=getComputedStyle(n);return {geometry:[r.x,r.y,r.width,r.height],fill:s.backgroundColor,ink:s.color,selected:n.getAttribute('aria-pressed'),transform:s.transform,opacity:s.opacity};};
          const before=box(),event=(type,id,x=rect.left+rect.width/2,y=rect.top+rect.height/2,primary=true)=>n.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'touch',pointerId:id,isPrimary:primary,button:0,clientX:x,clientY:y}));
          let clicks=0;const listener=()=>clicks++;n.addEventListener('click',listener);
          try{
            event('pointerdown',51);event('pointerup',51);
            const clip=n.querySelector(':scope>[data-appnotas-touch-clip]'),ring=clip?.firstElementChild,a=ring?.getAnimations()[0];
            if(!a)return {missing:true,before,style:document.documentElement.dataset.appnotasStyle,optics:document.documentElement.dataset.appnotasOptics,visible:!document.hidden,moving:!!n.closest('[data-appnotas-motion]'),focused:document.activeElement?.tagName};
            a.pause();a.currentTime=55;
            return {before,after:box(),duration:a.effect.getTiming().duration,opacity:Number(getComputedStyle(ring).opacity),ringTransform:getComputedStyle(ring).transform,inert:clip.inert,aria:clip.getAttribute('aria-hidden'),pointer:getComputedStyle(clip).pointerEvents,contained:getComputedStyle(clip).contain.includes('paint'),clicks,canvas:n.querySelectorAll('canvas').length,count:document.querySelectorAll('[data-appnotas-touch-clip]').length};
          }finally{n.removeEventListener('click',listener);}
        });
        assert.ok(!tapAudit.missing,JSON.stringify(tapAudit));
        assert.equal(tapAudit.duration,160);assert.ok(tapAudit.opacity>.2&&tapAudit.ringTransform!=='none');
        assert.equal(tapAudit.inert,true);assert.equal(tapAudit.aria,'true');assert.equal(tapAudit.pointer,'none');assert.equal(tapAudit.contained,true);assert.equal(tapAudit.clicks,0);assert.equal(tapAudit.canvas,0);assert.equal(tapAudit.count,1);
        assert.deepEqual(tapAudit.after,tapAudit.before);
        await plain.screenshot({path:'glass-screenshots/'+name+'-touch-echo.png',animations:'allow'});
        await cmd.evaluate(n=>n.querySelector('[data-appnotas-touch-ring]')?.getAnimations()[0]?.play());
        await plain.waitForFunction(()=>!document.querySelector('[data-appnotas-touch-clip],[data-appnotas-touch-static]'));
        // Drag then return, cancellation, a second finger, release
        // outside and scrolling must not create even a transient echo.
        const rejected=await cmd.evaluate(n=>{
          const r=n.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,events=[];
          const event=(type,id,dx=0,primary=true,target=n)=>target.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'touch',pointerId:id,isPrimary:primary,button:0,clientX:x+dx,clientY:y}));
          const check=()=>events.push(document.querySelectorAll('[data-appnotas-touch-clip]').length);
          event('pointerdown',61);event('pointermove',61,15);event('pointermove',61);event('pointerup',61);check();
          event('pointerdown',62);event('pointercancel',62);event('pointerup',62);check();
          // Release both synthetic pointers: the native application also
          // tracks active pointer IDs to defer rendering during interaction.
          event('pointerdown',63);event('pointerdown',64,0,false);event('pointerup',63);check();
          event('pointerup',64,0,false);check();
          event('pointerdown',65);event('pointerup',65,r.width,true,document.body);check();
          event('pointerdown',66);window.dispatchEvent(new Event('scroll'));event('pointerup',66);check();
          return events;
        });
        assert.deepEqual(rejected,[0,0,0,0,0,0]);
        await plain.emulateMedia({reducedMotion:'reduce'});
        await plain.waitForFunction(()=>matchMedia('(prefers-reduced-motion: reduce)').matches&&!document.querySelector('[data-appnotas-touch-clip]'));
        const reducedAudit=await cmd.evaluate(n=>{
          const r=n.getBoundingClientRect(),count=()=>document.querySelectorAll('[data-appnotas-touch-clip]').length;
          const before=count(),motion=matchMedia('(prefers-reduced-motion: reduce)').matches;
          for(const type of ['pointerdown','pointerup'])n.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'touch',pointerId:70,isPrimary:true,button:0,clientX:r.left+r.width/2,clientY:r.top+r.height/2}));
          return {before,motion,after:count(),style:document.documentElement.dataset.appnotasStyle,optics:document.documentElement.dataset.appnotasOptics};
        });
        assert.ok(reducedAudit.motion&&reducedAudit.before===0&&reducedAudit.after===0,name+' immediate reduced-motion touch: '+JSON.stringify(reducedAudit));
        assert.equal(await plain.locator('[data-appnotas-touch-clip]').count(),0);
        await plain.emulateMedia({reducedMotion:'no-preference'});
        await plain.waitForFunction(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches&&document.documentElement.dataset.appnotasOptics==='fallback');
        assert.equal(await cmd.getAttribute('aria-pressed'),'false');
        await cmd.click();
        await plain.waitForFunction(()=>document.querySelector('[data-plan-mode="week"]')?.getAttribute('aria-pressed')==='true');
        assert.equal(await plain.locator('[data-appnotas-rim-glint]').count(),0);
      }
      // Directional card light on the actual, non-interactive planner shell.
      {
        const card=plain.locator('.planner-view > section.planner-intro');
        await card.scrollIntoViewIfNeeded();
        await plain.waitForFunction(()=>!document.querySelector('[data-appnotas-motion],[data-appnotas-planner-clip]'));
        await plain.evaluate(()=>{if(document.activeElement instanceof HTMLElement)document.activeElement.blur();});
        const read=()=>card.evaluate(n=>{const r=n.getBoundingClientRect(),s=getComputedStyle(n),input=n.querySelector('#plan-year'),q=input.getBoundingClientRect();return {geometry:[r.x,r.y,r.width,r.height],control:[q.x-r.x,q.y-r.y,q.width,q.height],fill:s.backgroundImage,background:s.backgroundColor,opacity:s.opacity,transform:s.transform,shadow:s.boxShadow};});
        const pointer=(type,ratio,pointerType='mouse')=>card.evaluate((n,{type,ratio,pointerType})=>{
          const r=n.getBoundingClientRect();n.dispatchEvent(new PointerEvent(type,{bubbles:true,isPrimary:true,pointerType,pointerId:81,button:0,clientX:r.left+r.width*ratio,clientY:r.top+r.height*ratio}));
        },{type,ratio,pointerType});
        await pointer('pointerout',.1);
        const before=await read();
        const waitLight=sign=>plain.waitForFunction(sign=>{
          const n=document.querySelector('.planner-view > section.planner-intro');
          const offset=getComputedStyle(n).boxShadow.match(/(-?\d+(?:\.\d+)?)px\s+(-?\d+(?:\.\d+)?)px/);
          return n.hasAttribute('data-appnotas-card-glint')&&parseFloat(n.style.getPropertyValue('--appnotas-rim-x'))*sign>5&&offset&&Number(offset[1])*sign>4;
        },sign);
        await pointer('pointermove',.1);await waitLight(1);
        const first=await read();assert.notEqual(first.shadow,before.shadow);assert.deepEqual({...first,shadow:before.shadow},before);
        await pointer('pointermove',.9);await waitLight(-1);
        const second=await read();assert.notEqual(second.shadow,first.shadow);assert.deepEqual({...second,shadow:before.shadow},before);
        assert.equal(await plain.locator('[data-appnotas-card-glint]').count(),1);
        await plain.screenshot({path:'glass-screenshots/'+name+'-planner-directional-light.png',animations:'disabled'});
        await plain.evaluate(()=>window.dispatchEvent(new Event('scroll')));
        await plain.waitForFunction(()=>!document.querySelector('[data-appnotas-card-glint]')&&!document.querySelector('.planner-intro').style.getPropertyValue('--appnotas-rim-base'));
        await pointer('pointermove',.1,'touch');
        await plain.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
        assert.equal(await plain.locator('[data-appnotas-card-glint]').count(),0);
        await pointer('pointermove',.1);await waitLight(1);
        await plain.emulateMedia({reducedMotion:'reduce'});
        await plain.waitForFunction(()=>!document.querySelector('[data-appnotas-card-glint]'));
        await pointer('pointermove',.9);
        await plain.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
        assert.equal(await plain.locator('[data-appnotas-card-glint]').count(),0);
        await plain.emulateMedia({reducedMotion:'no-preference'});
      }
      await auditConsultationField(plain.locator('#plan-year'),'planner-year');
      await plain.screenshot({path:'glass-screenshots/'+name+'-fallback.png',animations:'disabled'});
      // The evaluation header is fixed presentation. Its selector, the
      // statistics and the evaluation records must retain native behavior.
      await plain.locator('.nav-primary [data-tab="evaluaciones"]').click();
      {
        const card=plain.locator('.evaluation-workspace > header.eval-workspace-header');
        const year=card.locator('#eval-workspace-year');
        await card.scrollIntoViewIfNeeded();
        await plain.waitForFunction(()=>document.documentElement.dataset.appnotasOptics==='fallback'&&!document.querySelector('[data-appnotas-motion],[data-appnotas-planner-clip]'));
        await plain.evaluate(()=>{if(document.activeElement instanceof HTMLElement)document.activeElement.blur();});
        await plain.mouse.move(1,1);
        await plain.waitForFunction(()=>!document.querySelector('[data-appnotas-card-glint]'));
        const read=()=>card.evaluate(n=>{
          const r=n.getBoundingClientRect(),s=getComputedStyle(n),input=n.querySelector('#eval-workspace-year'),q=input.getBoundingClientRect(),h=n.querySelector('h2').getBoundingClientRect();
          return {geometry:[r.x,r.y,r.width,r.height],control:[q.x-r.x,q.y-r.y,q.width,q.height],label:[h.x-r.x,h.y-r.y,h.width,h.height],value:input.value,fill:s.backgroundImage,background:s.backgroundColor,ink:s.color,opacity:s.opacity,transform:s.transform,shadow:s.boxShadow};
        });
        const pointer=(ratio,pointerType='mouse')=>card.evaluate((n,{ratio,pointerType})=>{
          const r=n.getBoundingClientRect();n.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,isPrimary:true,pointerType,pointerId:82,button:0,clientX:r.left+r.width*ratio,clientY:r.top+r.height*ratio}));
        },{ratio,pointerType});
        const waitLight=sign=>plain.waitForFunction(sign=>{
          const n=document.querySelector('.evaluation-workspace > header.eval-workspace-header');
          const offset=getComputedStyle(n).boxShadow.match(/(-?\d+(?:\.\d+)?)px\s+(-?\d+(?:\.\d+)?)px/);
          return n.hasAttribute('data-appnotas-card-glint')&&parseFloat(n.style.getPropertyValue('--appnotas-rim-x'))*sign>5&&offset&&Number(offset[1])*sign>4;
        },sign);
        const before=await read();
        await pointer(.1);await waitLight(1);
        const first=await read();assert.notEqual(first.shadow,before.shadow);assert.deepEqual({...first,shadow:before.shadow},before);
        await pointer(.9);await waitLight(-1);
        const second=await read();assert.notEqual(second.shadow,first.shadow);assert.deepEqual({...second,shadow:before.shadow},before);
        assert.equal(await plain.locator('[data-appnotas-card-glint]').count(),1);
        await plain.screenshot({path:'glass-screenshots/'+name+'-evaluation-directional-light.png',animations:'disabled'});
        // Moving onto the real year select, or the statistics panel,
        // removes the decoration rather than lighting the controls/data.
        for(const target of [year,plain.locator('.evaluation-workspace > .eval-workspace-stats')]){
          await pointer(.1);await waitLight(1);
          await target.evaluate(n=>{const r=n.getBoundingClientRect();n.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,isPrimary:true,pointerType:'mouse',pointerId:82,clientX:r.left+r.width/2,clientY:r.top+r.height/2}));});
          await plain.waitForFunction(()=>!document.querySelector('[data-appnotas-card-glint]'));
          assert.equal(await plain.locator('.eval-workspace-stats [data-appnotas-card-glint],.eval-workspace-body [data-appnotas-card-glint]').count(),0);
        }
        await year.focus();await pointer(.1);
        await plain.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
        assert.equal(await plain.locator('[data-appnotas-card-glint]').count(),0);
        assert.equal(await year.evaluate(n=>document.activeElement===n),true);
        assert.equal(await year.inputValue(),before.value);
        await year.blur();
        await pointer(.1);await waitLight(1);
        await plain.emulateMedia({reducedMotion:'reduce'});
        await plain.waitForFunction(()=>!document.querySelector('[data-appnotas-card-glint]'));
        await pointer(.9);
        await plain.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
        assert.equal(await plain.locator('[data-appnotas-card-glint]').count(),0);
        await plain.emulateMedia({reducedMotion:'no-preference'});
      }
      await auditConsultationField(plain.locator('#eval-workspace-year'),'evaluation-year');
      // Create one activity only in this isolated fictitious notebook.
      await plain.locator('.nav-primary [data-tab="extraescolares"]').click();
      await plain.locator('#extracurricular-add').click();
      const form=plain.locator('#modal form');
      await form.locator('input[name="name"]').fill('Actividad ficticia · prueba de interfaz');
      await form.locator('input[name="date"]').fill('2026-10-15');
      const courses=form.locator('input[name="course"]');
      assert.ok(await courses.count()>0);
      for(const course of await courses.all())await course.check();
      assert.equal(await form.evaluate(n=>n.checkValidity()),true);
      await form.locator('button[type="submit"]').click();
      // Report a native validation/save error rather than masking it as
      // a missing control. Do not bypass the encrypted mutation queue.
      await plain.waitForFunction(()=>!document.querySelector('#modal[open]')||Boolean(document.querySelector('#modal .modal-error')?.textContent.trim()));
      const saveError=await plain.locator('#modal').evaluate(n=>n.open?n.querySelector('.modal-error')?.textContent.trim()||'Modal abierto':'');
      assert.equal(saveError,'','Fallo al guardar la actividad ficticia');
      const language=plain.locator('#extracurricular-language');
      await language.waitFor();
      await auditConsultationField(language,'extra-language');
      // The adjacent participation input is never a presentation field.
      const participation=plain.locator('select[data-extra-answer]').first();
      await participation.waitFor();
      await participation.scrollIntoViewIfNeeded();
      const negative=await participation.evaluate(n=>{
        const r=n.getBoundingClientRect(),value=n.value;
        n.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,isPrimary:true,pointerType:'mouse',pointerId:96,clientX:r.left+r.width/2,clientY:r.top+r.height/2}));
        return value;
      });
      await plain.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      assert.equal(await plain.locator('[data-appnotas-field-glint],[data-appnotas-card-glint]').count(),0);
      assert.equal(await participation.inputValue(),negative);
      assert.deepEqual(fallbackErrors,[]);
      await fallback.close();
    }finally{await browser.close();}
  }
}finally{await new Promise(r=>server.close(r));}
