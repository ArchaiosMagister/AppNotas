import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {readStyle,wantsGlass,STYLE_KEY,privateSnapshot,springFrames,slideCurve,selectionBox,LENS_MS,lensTransition,interpolateLensBox,recoverLensSample,glassSwapFrames,pwaLabelState,popoverRimFrames,isNativePopup,isNativeGlassField,fieldLightOffsets,isNativeGlassRim,rimLightOffsets,plannerLightOffsets,CSS_TOUCH_PULSE_MS,touchRimFrames,PLANNER_CONTOURS,EVALUATION_CONTOUR,DIRECTIONAL_CONTOURS,isPlannerContour,isDirectionalContour,plannerArrivalState,CARD_CONTOUR_MS,CARD_CONTOUR_STAGGER,cardContourFrames,SWITCH_SPRING,SWITCH_MS,switchCurve,switchResumeDelay,DIALOG_ARRIVE,dialogRimFrames,TOAST_ARRIVE,allowsOpticalPull,MAX_OPTICS,MAX_MOTIONS,MAX_LENSES} from '../src/glass/adapter.js';
test('preferencia visual separada, clásico de fábrica y accesibilidad',()=>{
  assert.equal(readStyle(null),'classic');
  assert.equal(readStyle({getItem:key=>{assert.equal(key,STYLE_KEY);return 'glass'}}),'glass');
  assert.equal(readStyle({getItem:()=>{throw Error('denied')}}),'classic');
  assert.equal(readStyle({getItem:()=> 'other'}),'classic');
  assert.equal(wantsGlass('classic'),false);
  assert.equal(wantsGlass('auto',{reducedMotion:true}),false);
  assert.equal(wantsGlass('glass',{reducedMotion:true}),true);
  for(const k of ['reducedTransparency','contrast','forcedColors'])assert.equal(wantsGlass('glass',{[k]:true}),false);
});
test('recursos ópticos locales exactos y precacheados; CSP sin relajación',async()=>{
  const base=new URL('../src/glass/',import.meta.url);
  const lock=JSON.parse(await readFile(new URL('provenance.json',base),'utf8'));
  const sw=await readFile(new URL('../sw.js',import.meta.url),'utf8');
  for(const row of lock.files){
    const bytes=await readFile(new URL(row.name,base));
    assert.equal(createHash('sha256').update(bytes).digest('hex'),row.sha256);
    assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),row.gitBlob);
    assert.ok(sw.includes("'./src/glass/"+row.name+"'"));
  }
  for(const row of lock.sources){
    const bytes=await readFile(new URL('../../vendor/liquid-glass/'+row.name,import.meta.url));
    assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),row.gitBlob);
  }
  const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
  assert.match(html,/script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'/);
  assert.doesNotMatch(html,/unsafe-inline|unsafe-eval/);
});

import {stepSpring,SPRINGS,PULL,rubberBand} from '../src/glass/engine.js';
test('la textura privada solo pinta geometría y colores, nunca lee la raíz del DOM',()=>{
  const forbidden=new Proxy({}, {get(){throw Error('No se puede leer DOM privado')}});
  const operations=[];
  const ctx={createLinearGradient(...args){operations.push(args);return {addColorStop(...stop){operations.push(stop)}}},save(){},restore(){},fillRect(...args){operations.push(args)}};
  const paint=privateSnapshot(()=> 'light'),box={left:10,top:15,width:120,height:40};
  paint.drawDom(ctx,forbidden,{origin:box});paint.drawAround(ctx,forbidden,box,12);
  assert.ok(operations.some(x=>x.join(',')==='0,0,120,40'));
  assert.ok(operations.some(x=>x.join(',')==='-12,-12,144,64'));
  assert.equal(operations.length,12);
  assert.deepEqual([MAX_OPTICS,MAX_MOTIONS,MAX_LENSES],[6,8,6]);
});
test('animaciones acotadas con los resortes fijados y contorno en coordenadas locales',()=>{
  for(const kind of ['card','static','popover','toast']){
    const frames=springFrames(stepSpring,SPRINGS.press,kind);
    assert.ok(frames.every(frame=>frame.opacity>=.86&&frame.opacity<=1&&!JSON.stringify(frame).includes('NaN')));
    assert.equal(frames.at(-1).opacity,1);
    assert.equal(kind==='static'?frames[0].transform:frames.at(-1).transform,kind==='static'?undefined:'none');
  }
  assert.match(slideCurve(stepSpring,SPRINGS.slide),/^linear\(0\.00000,/);
  assert.deepEqual(selectionBox({left:20,top:30},{left:60,top:50,width:90,height:44},{clientLeft:1,scrollLeft:2}),{x:41,y:20,w:90,h:44});
  assert.equal(selectionBox({left:20,top:30},{left:60,top:50,width:0,height:44}),null);
});
test('la nueva capa no reintroduce captura del DOM, red ni blur de contenido privado',async()=>{
  const base=new URL('../src/glass/',import.meta.url),adapter=await readFile(new URL('adapter.js',base),'utf8'),css=await readFile(new URL('appnotas.css',base),'utf8');
  assert.match(adapter,/mountGlassSurface\(host,kind,gpu,api,snapshot,/);
  assert.doesNotMatch(adapter,/import .*dom-snapshot|fetch\(|localStorage\.setItem\((?!STYLE_KEY)|\.innerHTML\s*=/);
  assert.doesNotMatch(css,/backdrop-filter\s*:\s*(?!none)[a-z]/);
});

test('los efectos no alteran las acciones sensibles y el interruptor conserva un solo pomo',async()=>{
  const base=new URL('../src/glass/',import.meta.url),adapter=await readFile(new URL('adapter.js',base),'utf8'),css=await readFile(new URL('appnotas.css',base),'utf8');
  assert.match(adapter,/shell\.querySelector\('#extracurricular-add'\)/);
  assert.match(adapter,/action:kind==='action'/);
  assert.match(adapter,/MAX_FINISHES=24/);
  assert.doesNotMatch(css,/revert-layer/);
  assert.match(css,/planner-summer-switch input\[role="switch"\]::before/);
  assert.doesNotMatch(adapter,/startViewTransition|sweepPage|preventDefault\(|stopImmediatePropagation\(/);
});

test('las lentes de contexto usan solo ordinales visuales; el selector de cabecera conserva contraste',async()=>{
  const base=new URL('../src/glass/',import.meta.url),adapter=await readFile(new URL('adapter.js',base),'utf8'),css=await readFile(new URL('appnotas.css',base),'utf8');
  assert.match(adapter,/String\(\[\.\.\.group\.querySelectorAll\(buttons\)\]\.indexOf\(selected\)\)/);
  assert.match(adapter,/\['period','\.term-buttons','button\.term-button\[aria-pressed\]',null,true\]/);
  assert.match(css,/#academic-course-select\{[\s\S]{0,400}background-color:#293b4b!important;color:#fff!important/);
});

test('las lentes animadas tienen una capa de recorte propia, inerte y reversible',async()=>{
  const base=new URL('../src/glass/',import.meta.url),adapter=await readFile(new URL('adapter.js',base),'utf8'),css=await readFile(new URL('appnotas.css',base),'utf8');
  assert.match(adapter,/clip\.inert=true/);
  assert.match(adapter,/item\.clip\.remove\(\)/);
  assert.match(adapter,/if\(resized\)priorBoxes\.clear\(\)/);
  assert.match(css,/\[data-appnotas-lens\]>\[data-appnotas-lens-clip\]\{[\s\S]{0,300}contain:paint;pointer-events:none/);
  assert.doesNotMatch(css,/\[data-appnotas-lens\]\{[^}]*overflow:/);
});

test('GlassSwap se limita a estados fijos de instalación y actualización',()=>{
  assert.equal(pwaLabelState('Buscando…'),'checking');
  assert.equal(pwaLabelState('Actualización disponible'),'available');
  assert.equal(pwaLabelState('Ya instalada'),'installed');
  assert.equal(pwaLabelState('Nota, nombre o mensaje del cuaderno'),null);
  const frames=glassSwapFrames();
  assert.equal(frames[0].opacity,.90);
  assert.deepEqual(frames.at(-1),{opacity:1,filter:'none',transform:'none'});
  assert.deepEqual(TOAST_ARRIVE,{omega:16,zeta:.6});
  const toast=springFrames(stepSpring,TOAST_ARRIVE,'toast');
  assert.equal(toast[0].opacity,.86);assert.deepEqual(toast.at(-1),{opacity:1,transform:'none'});
});

test('Elasticidad óptica restringida a comandos fijos, sin cambiar el área pulsable',async()=>{
 const {createOpticalPull}=await import('../src/glass/surface.js');
 const gel=createOpticalPull({PULL,stepSpring,rubberBand});
 const settle=()=>{for(let i=0;i<120;i++)gel.step(1/60,false,44,44);};
 gel.begin(1,20,20,{left:0,top:0,width:44,height:44});
 assert.equal(gel.move(2,100,20),false);assert.equal(gel.move(1,100,20),true);
 settle();assert.ok(gel.shape(44,44).x>1&&gel.shape(44,44).sx>1);
 assert.equal(gel.release(2),false);assert.equal(gel.release(1),true);assert.equal(gel.release(1),false);settle();assert.deepEqual(gel.shape(44,44),{x:0,y:0,sx:1,sy:1});
 const host={matches:s=>s.startsWith('#toggle-navigation,'),closest:()=>null};
 assert.equal(allowsOpticalPull(host,'button'),true);assert.equal(allowsOpticalPull(host,'action'),false);
 assert.equal(allowsOpticalPull({...host,matches:()=>false},'button'),false);
 assert.equal(allowsOpticalPull({...host,closest:()=>({})},'button'),false);
});


test('Eco táctil breve del GlassLayer, con cancelación nativa',async()=>{
 const {createTouchTap,TOUCH_PULSE}=await import('../src/glass/surface.js');
assert.equal(TOUCH_PULSE,.16);
const tap=createTouchTap(),tapRect={left:0,top:0,right:44,bottom:44};
tap.begin(1,20,20,tapRect);tap.move(2,100,100);assert.equal(tap.finish(2,20,20,tapRect),false);assert.equal(tap.finish(1,21,21,tapRect),true);
assert.equal(tap.finish(1,21,21,tapRect),false);
tap.begin(1,20,20,tapRect);tap.move(1,20,40);assert.equal(tap.finish(1,20,20,tapRect),false);
tap.begin(1,20,20,tapRect);tap.cancel(1);assert.equal(tap.finish(1,20,20,tapRect),false);
tap.begin(1,43,20,tapRect);assert.equal(tap.finish(1,45,20,tapRect),false);
tap.begin(1,20,20,tapRect);tap.cancel();assert.equal(tap.finish(1,20,20,tapRect),false);
});

test('GlassPopover MORPH anima solo un contorno acotado y conserva los resortes originales',async()=>{
 const {MORPH,stepSpring}=await import('../src/glass/engine.js');
 assert.equal(MORPH.openSpeed,30);assert.equal(MORPH.crossSpeed,16);assert.equal(MORPH.crossDamping,.58);assert.equal(MORPH.calmSpeed,12);assert.equal(MORPH.openDelay,.1);
 const panel={width:300,height:500},anchor={width:80,height:42};
 const frames=popoverRimFrames(stepSpring,MORPH,panel,anchor);
 assert.equal(frames.length,41);assert.equal(frames[0].transform,'scale(0.26667,0.08400)');assert.equal(frames[0].opacity,0);
 assert.ok(frames.some(f=>f.opacity>.1));assert.deepEqual(frames.at(-1),{transform:'scale(1,1)',opacity:0});
 for(const f of frames){const xy=f.transform.match(/scale\(([^,]+),([^\)]+)\)/).slice(1).map(Number);assert.ok(xy.every(v=>Number.isFinite(v)&&v>0&&v<=1));assert.ok(f.opacity>=0&&f.opacity<=.8);}
 assert.deepEqual(popoverRimFrames(stepSpring,MORPH,{width:0,height:500},anchor),[]);
 assert.deepEqual(popoverRimFrames(stepSpring,null,panel,anchor),[]);
});

test('Los cuatro popovers nativos y el GlassDialog original animan solo decoraciones',()=>{
 const accepted='.header-tools[open]>.header-tools-panel,.group-actions-disclosure[open]>.group-actions-panel,.planner-create-menu[open]>.planner-create-options,.notebook-more-actions[open]>.notebook-more-panel';
 assert.equal(isNativePopup({matches:s=>s===accepted}),true);
 assert.equal(isNativePopup({matches:()=>false}),false);assert.equal(isNativePopup(null),false);
 assert.deepEqual(DIALOG_ARRIVE,[0,.094,.303,.54,.752,.914,1.02,1.076,1.094,1.089,1.07,1.048,1.027,1.011,1,.993,.991,.991,.993,.995,1]);
 const frames=dialogRimFrames();assert.equal(frames.length,21);assert.deepEqual(frames[0],{transform:'scale(0.92000)',opacity:0});
 assert.deepEqual(frames.at(-1),{transform:'scale(1.00000)',opacity:0});
 assert.ok(frames.some(f=>f.transform==='scale(1.00752)'));assert.ok(frames.every(f=>f.opacity>=0&&f.opacity<=1));
});

test('GlassInput directional reflection: only allowlisted configuration fields, bounded offsets',()=>{
 const accepted='.topbar>.academic-year-tools select#academic-course-select,.header-tools[open] .header-tools-panel select:is(#theme-select,#appnotas-style),input#curr-search[type="search"],.planner-view > section.planner-intro .planner-year-chooser select#plan-year,.evaluation-workspace > header.eval-workspace-header select#eval-workspace-year,.extracurricular > .extracurricular-tools select#extracurricular-language';
 const native={matches:s=>s===accepted,closest:s=>s==='.shell:not(.student-focus)'?{}:null};
 assert.equal(isNativeGlassField(native),true);
 assert.equal(isNativeGlassField({...native,matches:()=>false}),false);
 assert.equal(isNativeGlassField({...native,closest:()=>({})}),false);
 assert.equal(isNativeGlassField({...native,closest:()=>null}),false);assert.equal(isNativeGlassField(null),false);
 const r={left:10,top:20,width:200,height:40};
 assert.deepEqual(fieldLightOffsets(r,10,20),{x:3,y:2});assert.deepEqual(fieldLightOffsets(r,210,60),{x:-3,y:-2});assert.deepEqual(fieldLightOffsets(r,110,40),{x:0,y:0});
 for(const [x,y] of [[9,40],[211,40],[110,19],[110,61],[NaN,40],[110,Infinity]])assert.equal(fieldLightOffsets(r,x,y),null);
 assert.equal(fieldLightOffsets({...r,width:0},10,40),null);assert.equal(fieldLightOffsets(null,10,20),null);
});

test('GlassSwitch: exact native position spring, no replay after settlement or mismatched state',async()=>{
 assert.deepEqual(SWITCH_SPRING,{omega:15,zeta:.7});assert.equal(SWITCH_MS,650);
 const samples=switchCurve(stepSpring).slice(7,-1).split(',').map(Number);
 assert.equal(samples.length,34);assert.equal(samples[0],0);assert.equal(samples.at(-1),1);assert.ok(Math.max(...samples)>1.04&&Math.max(...samples)<1.05);
 assert.equal(switchResumeDelay(100,true,true),-100);assert.equal(switchResumeDelay(300,false,false),-300);
 assert.equal(switchResumeDelay(650,true,true),null);assert.equal(switchResumeDelay(90,true,false),null);assert.equal(switchResumeDelay(90,1,1),null);
 for(const elapsed of [-1,NaN,Infinity,700])assert.equal(switchResumeDelay(elapsed,true,true),null);
 const css=await readFile(new URL('../src/glass/appnotas.css',import.meta.url),'utf8');
 assert.ok(css.includes('--an-switch-curve:'+switchCurve(stepSpring)));
 assert.match(css,/appnotas-switch-on 650ms var\(--an-switch-curve\) var\(--an-switch-delay,0ms\)/);
});

test('El menú Acciones de la tabla es un popover permitido; los registros de seguimiento se excluyen',async()=>{
 const panel={matches:s=>s.includes('.notebook-more-actions[open]>.notebook-more-panel')};
 assert.equal(isNativePopup(panel),true);
 assert.equal(isNativePopup({matches:s=>s.includes('.tracking-panel')}),false);
 const base=new URL('../src/glass/',import.meta.url),adapter=await readFile(new URL('adapter.js',base),'utf8'),css=await readFile(new URL('appnotas.css',base),'utf8');
 assert.match(adapter,/POPUP_OPEN=.*\.notebook-more-actions\[open\]/);
 assert.match(adapter,/const EXCLUDE=.*\.tracking-scroller,\.tracking-table,\.student-tracking/);
 assert.match(adapter,/node\.closest\('[^']*\.tracking-panel,\.student-tracking'\)/);
 assert.match(css,/\.notebook-more-panel,#modal\[open\]\)>\[data-appnotas-popup-clip\]/);
 assert.match(css,/\.grade-colored,\.tracking-table \*\)/);
});

test('GlassTabs: continuidad desde la geometría pintada incluso tras reconstruir el cuaderno',()=>{
 const before={id:'1',theme:'light'},box={x:22,y:3,w:78,h:44},to={x:100,y:3,w:90,h:44};
 assert.equal(LENS_MS,440);
 assert.equal(lensTransition(box,to),'translate(-78px,0px) scale('+78/90+',1)');
 assert.equal(lensTransition({...box,w:0},to),null);
 assert.equal(lensTransition({...box,x:Infinity},to),null);
 assert.equal(lensTransition(null,to),null);
 assert.deepEqual(interpolateLensBox(box,to,.5),{x:61,y:3,w:84,h:44});
 assert.deepEqual(interpolateLensBox(box,to,1),to);
 assert.equal(interpolateLensBox(box,to,NaN),null);
 assert.equal(interpolateLensBox(null,to,.5),null);
 const sample={...before,at:100,box};
 assert.deepEqual(recoverLensSample(sample,before,210),box);
 for(const wrong of [{...before,id:'2'},{...before,theme:'dark'},null])assert.equal(recoverLensSample(sample,wrong,210),null);
 assert.equal(recoverLensSample(sample,before,540),null);assert.equal(recoverLensSample(sample,before,99),null);
});

test('GlassCard command rim: bounded reflection, fixed allowlist and no second optical layer',async()=>{
 const accepted='.nav-primary>button.tab,.nav-academic-links>button[data-tab],.academic-quick-nav>button[data-academic-quick],.planner-view-tabs>button.planner-view-btn,.eval-workspace-tabs>button[data-eval-workspace-tab],#toggle-navigation,#plan-prev,#plan-today,#plan-next,#notebook-zoom-in';
 const native={matches:s=>s===accepted,closest:s=>s==='.shell:not(.student-focus)'?{}:null};
 assert.equal(isNativeGlassRim(native),true);
 assert.equal(isNativeGlassRim({...native,matches:()=>false}),false);
 assert.equal(isNativeGlassRim({...native,matches:s=>s===accepted||s.includes('[data-schola-optics-ready]')}),false);
 assert.equal(isNativeGlassRim({...native,closest:()=>({})}),false);
 assert.equal(isNativeGlassRim({...native,closest:()=>null}),false);
 assert.equal(isNativeGlassRim(null),false);
 const r={left:10,top:20,width:200,height:40};
 assert.deepEqual(rimLightOffsets(r,10,20),{x:5,y:4});
 assert.deepEqual(rimLightOffsets(r,210,60),{x:-5,y:-4});
 assert.deepEqual(rimLightOffsets(r,110,40),{x:0,y:0});
 for(const [x,y] of [[9,40],[211,40],[110,19],[110,61],[NaN,40],[110,Infinity]])assert.equal(rimLightOffsets(r,x,y),null);
 assert.equal(rimLightOffsets({...r,width:0},10,40),null);
 const css=await readFile(new URL('../src/glass/appnotas.css',import.meta.url),'utf8');
 assert.match(css,/\[data-appnotas-rim-glint\]:not\(\[data-schola-optics-ready\],\[data-appnotas-action\]\)/);
 assert.match(css,/var\(--appnotas-rim-base,0 0 0 0 transparent\)/);
});

test('Planner GlassCard: only the two fixed shell panels and one arrival per visit',async()=>{
 assert.equal(PLANNER_CONTOURS,'.planner-view > section.planner-intro,.planner-view > section.planner-controls');
 const panel={matches:s=>s===PLANNER_CONTOURS,closest:()=>null,querySelector:()=>null};
 assert.equal(isPlannerContour(panel),true);assert.equal(isPlannerContour(null),false);
 assert.equal(isPlannerContour({...panel,matches:()=>false}),false);assert.equal(isPlannerContour({...panel,closest:()=>({})}),false);assert.equal(isPlannerContour({...panel,querySelector:()=>({})}),false);
 const initial={shown:false,pending:false},armed={shown:true,pending:true},consumed={shown:true,pending:false};
 assert.deepEqual(plannerArrivalState(initial,true,{active:true}),armed);
 assert.deepEqual(plannerArrivalState(armed,true,{active:true}),armed);
 assert.deepEqual(plannerArrivalState(consumed,true,{active:true}),consumed);
 for(const options of [{active:false},{active:true,blocked:true}]){
   assert.deepEqual(plannerArrivalState(armed,true,options),consumed);
   assert.deepEqual(plannerArrivalState(plannerArrivalState(armed,true,options),true,{active:true}),consumed);
 }
 assert.deepEqual(plannerArrivalState(consumed,false,{active:true}),initial);
 assert.deepEqual(plannerArrivalState(initial,true,{active:true,blocked:true}),consumed);
 assert.deepEqual([CARD_CONTOUR_MS,CARD_CONTOUR_STAGGER],[520,55]);
 const spring={omega:16,zeta:.6},calls=[];
 const frames=cardContourFrames((state,target,profile,dt)=>{assert.equal(target,1);assert.equal(profile,spring);calls.push(dt);state.x+=(1-state.x)*.22;},spring);
 assert.equal(frames.length,34);assert.ok(calls.every(dt=>Math.abs(dt-.52/32)<1e-8));assert.deepEqual(frames[0],{transform:'scale(0.95500)',opacity:0});assert.deepEqual(frames.at(-1),{transform:'none',opacity:0});
 assert.ok(frames.every(f=>f.opacity>=0&&f.opacity<=.85));assert.ok(frames.some(f=>f.opacity>.7));
 const css=await readFile(new URL('../src/glass/appnotas.css',import.meta.url),'utf8');
 assert.match(css,/\[data-appnotas-planner-clip\]\{[^}]*contain:paint;pointer-events:none/);
 assert.match(css,/\[data-appnotas-planner-ring\]\{[^}]*opacity:0;pointer-events:none/);
});

test('CSS fallback: short touch echo uses the upstream pulse duration and bounded inert contour',async()=>{
 const {TOUCH_PULSE,createTouchTap}=await import('../src/glass/surface.js');
 assert.equal(CSS_TOUCH_PULSE_MS,160);assert.equal(CSS_TOUCH_PULSE_MS,TOUCH_PULSE*1000);
 const frames=touchRimFrames();
 assert.deepEqual(frames.map(f=>f.offset),[0,.18,.50,1]);
 assert.ok(frames.every(f=>f.opacity>=0&&f.opacity<=.85));
 assert.deepEqual(frames.at(-1),{offset:1,opacity:0,transform:'none'});
 const tap=createTouchTap(),r={left:0,top:0,right:100,bottom:44};
 tap.begin(1,20,20,r);assert.equal(tap.finish(1,21,21,r),true);
 tap.begin(2,20,20,r);tap.move(2,32,20);tap.move(2,20,20);assert.equal(tap.finish(2,20,20,r),false);
 tap.begin(3,20,20,r);tap.cancel(3);assert.equal(tap.finish(3,20,20,r),false);
 tap.begin(4,20,20,r);assert.equal(tap.finish(9,20,20,r),false);assert.equal(tap.finish(4,20,20,r),true);
 tap.begin(5,2,20,r);assert.equal(tap.finish(5,-1,20,r),false);
 const css=await readFile(new URL('../src/glass/appnotas.css',import.meta.url),'utf8');
 assert.match(css,/\[data-appnotas-touch-clip\]\{[^}]*contain:paint;pointer-events:none/);
 assert.match(css,/\[data-appnotas-touch-ring\]\{[^}]*opacity:0;pointer-events:none/);
});

test('Planner directional card light: bounded offsets, no paint outside native rectangle',async()=>{
 const r={left:10,top:20,width:200,height:100};
 assert.deepEqual(plannerLightOffsets(r,10,20),{x:8,y:6});
 assert.deepEqual(plannerLightOffsets(r,210,120),{x:-8,y:-6});
 assert.deepEqual(plannerLightOffsets(r,110,70),{x:0,y:0});
 for(const [x,y] of [[9,70],[211,70],[110,19],[110,121],[NaN,70],[110,Infinity]])assert.equal(plannerLightOffsets(r,x,y),null);
 assert.equal(plannerLightOffsets({...r,width:0},10,20),null);
 const css=await readFile(new URL('../src/glass/appnotas.css',import.meta.url),'utf8');
 assert.match(css,/section:is\(\.planner-intro,\.planner-controls\)\[data-appnotas-card-glint\]/);
 assert.match(css,/\[data-appnotas-card-glint\]\{[^}]*box-shadow:inset[^}]*var\(--appnotas-rim-base/);
});

test('Evaluation directional light stays on the fixed header, not academic data',async()=>{
 assert.equal(EVALUATION_CONTOUR,'.evaluation-workspace > header.eval-workspace-header');
 assert.equal(DIRECTIONAL_CONTOURS,PLANNER_CONTOURS+','+EVALUATION_CONTOUR);
 const header={matches:s=>s===EVALUATION_CONTOUR,closest:()=>null,querySelector:()=>null};
 assert.equal(isDirectionalContour(header),true);
 assert.equal(isPlannerContour(header),false);
 assert.equal(isDirectionalContour({matches:s=>s===PLANNER_CONTOURS,closest:()=>null,querySelector:()=>null}),true);
 assert.equal(isDirectionalContour(null),false);
 assert.equal(isDirectionalContour({...header,matches:s=>s==='.eval-workspace-stats'}),false);
 assert.equal(isDirectionalContour({...header,matches:s=>s==='.eval-workspace-body'}),false);
 for(const blocker of ['dialog','.student-focus','.grade-table','.eval-workspace-body','.eval-workspace-stats']){
   assert.equal(isDirectionalContour({...header,closest:s=>s.includes(blocker)?{}:null}),false);
 }
 for(const nested of ['table','textarea','.student-tracking','.eval-workspace-body','.eval-workspace-stats']){
   assert.equal(isDirectionalContour({...header,querySelector:s=>s.includes(nested)?{}:null}),false);
 }
 const css=await readFile(new URL('../src/glass/appnotas.css',import.meta.url),'utf8');
 assert.match(css,/\.evaluation-workspace > header\.eval-workspace-header\[data-appnotas-card-glint\]\{[^}]*box-shadow:inset[^}]*var\(--appnotas-rim-base/);
 assert.equal(css.split('.evaluation-workspace > header.eval-workspace-header[data-appnotas-card-glint]').length,3);
});


test('GlassInput consultation scope: only the three additional native selects, no participation or grades',async()=>{
 const selectors='.planner-view > section.planner-intro .planner-year-chooser select#plan-year,.evaluation-workspace > header.eval-workspace-header select#eval-workspace-year,.extracurricular > .extracurricular-tools select#extracurricular-language';
 const css=await readFile(new URL('../src/glass/appnotas.css',import.meta.url),'utf8');
 for(const selector of selectors.split(','))assert.equal(css.split(selector).length,5);
 assert.ok(css.includes(':is('+selectors+'){\n   -webkit-appearance:none;appearance:none;'));
 assert.ok(css.includes('padding-inline-end:28px;box-sizing:border-box;'));
 assert.ok(css.includes('background-position:right 15px center,right 11px center;'));
 assert.ok(css.includes('-webkit-appearance:auto;appearance:auto;background-image:none;'));
 const node={matches:s=>s.endsWith(selectors),closest:s=>s==='.shell:not(.student-focus)'?{}:null};
 assert.equal(isNativeGlassField(node),true);
 assert.equal(isNativeGlassField({...node,matches:s=>s.endsWith(selectors)||s.includes('aria-disabled')}),false);
 assert.equal(isNativeGlassField({...node,closest:s=>s==='.shell:not(.student-focus)'||s.includes('.table-scroller')?{}:null}),false);
 for(const id of ['#plan-date','[data-extra-answer]','.grade-entry','.note-input','input[name="name"]'])assert.equal(isNativeGlassField({...node,matches:s=>s.includes(id)}),false);
});
