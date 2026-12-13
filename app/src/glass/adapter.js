/* Visual-only opt-in for AppNotas. Original Liquid Glass shader and springs,
   no model imports, no DOM snapshots of teaching data, no synthetic clicks. */
import {createGlassSession} from './runtime.js';
import {mountGlassSurface,createTouchTap,TOUCH_PULSE} from './surface.js';

export const STYLE_KEY='appnotas:appearance:glass-v1';
export const MODES=new Set(['classic','glass','auto']);
export const MAX_OPTICS=6,MAX_MOTIONS=8,MAX_LENSES=6;
const MAX_FINISHES=24;
const GROUPS=Object.freeze([
  ['primary','.nav-primary','button[data-tab]','tab'],
  ['academic','.academic-quick-nav','button[data-academic-quick]','academicQuick'],
  ['resources','.nav-academic-links','button[data-tab]','tab'],
  ['planner','.planner-view-tabs','button[data-plan-mode]','planMode'],
  ['evaluation','.eval-workspace-tabs','button[data-eval-workspace-tab]','evalWorkspaceTab']
]);
// Context selections have a contour only, not a WebGL surface. Track
// their visual ordinal rather than any course/group/period data identifier.
const LENS_GROUPS=Object.freeze([
  ...GROUPS,
  ['course','.course-buttons','button.course-choice[aria-pressed]',null],
  ['group','.group-buttons','button.group-choice[aria-pressed]',null],
  ['period','.term-buttons','button.term-button[aria-pressed]',null,true]
]);
const STATIC_BUTTONS='#toggle-navigation,#plan-prev,#plan-today,#plan-next,#notebook-zoom-in,#create-rubric,#extracurricular-add,#session-calendar-config,#new-category,#new-competency,#manage-subjects';
const ELASTIC_COMMANDS='#toggle-navigation,#plan-prev,#plan-next,#plan-today,#notebook-zoom-in,.nav-primary>button.tab,.planner-view-tabs>button.planner-view-btn';
export function allowsOpticalPull(host,kind){
  return kind!=='action'&&host.matches(ELASTIC_COMMANDS)&&!host.matches(':disabled,[aria-disabled="true"],'+SENSITIVE)&&!host.closest(EXCLUDE);
}
const EXCLUDE='[hidden],.hidden,[inert],dialog,.student-presentation,.room-projection,.table-scroller,.grade-table,.comp-table,.tracking-scroller,.tracking-table,.student-tracking,.room-scroll,.room-roster,.room-desk,.room-seat,.rubric-rating-row,.grade-entry,.grade-chip,.note-input,.final-period-cell,[contenteditable]';
const SENSITIVE='#lock,#undo-change,#redo-change,#dropbox-sync,#close-notebook,#reset-notebook,[id^="backup-"],[id^="dropbox-"],[id^="reset-"],.warn,.danger,[data-delete],[data-remove]';
const BUTTONS='.btn,.tab,.nav-collapse,.term-button,.term-edit,.term-add,.planner-view-btn,.eval-workspace-tab,.course-choice,.group-choice,.header-tools>summary,.academic-disclosure>summary,.group-actions-disclosure>summary,.planner-create-menu>summary,.notebook-more-actions>summary';
const MOTION_CARDS='.work-area .headrow,.work-area .panel-header,.work-area .panel-pad,.work-area .curr-card,.work-area .setting-box,.work-area .planner-weekday,.work-area .eval-workspace-header';
const INPUTS='input,select,textarea,button,a,summary,[contenteditable],table,[role="button"]';
const GLEAM=['--appnotas-gleam-x','--appnotas-gleam-y'];
const FIELD_GLEAM=['--appnotas-field-light-x','--appnotas-field-light-y'];
// Fixed navigation only; no course/group names, grades, or teacher records.
const RIM_GLEAM=['--appnotas-rim-x','--appnotas-rim-y','--appnotas-rim-base'];
const RIM_TARGETS='.nav-primary>button.tab,.nav-academic-links>button[data-tab],.academic-quick-nav>button[data-academic-quick],.planner-view-tabs>button.planner-view-btn,.eval-workspace-tabs>button[data-eval-workspace-tab],#toggle-navigation,#plan-prev,#plan-today,#plan-next,#notebook-zoom-in';
export function isNativeGlassRim(node){
 return Boolean(node?.matches?.(RIM_TARGETS)&&node.closest('.shell:not(.student-focus)')&&!node.closest(EXCLUDE)&&!node.matches(':disabled,[aria-disabled="true"],[data-schola-optics-ready],[data-appnotas-action],'+SENSITIVE));
}
// CSS echo of the upstream .16 s touch pulse. Only the clipped light
// changes; the native command and its text never participate in WAAPI.
export const CSS_TOUCH_PULSE_MS=Math.round(TOUCH_PULSE*1000);
export function touchRimFrames(){
 return [
  {offset:0,opacity:.72,transform:'scale(.985)'},
  {offset:.18,opacity:.85,transform:'scale(1.015)'},
  {offset:.50,opacity:.42,transform:'scale(1.005)'},
  {offset:1,opacity:0,transform:'none'}
 ];
}
export function rimLightOffsets(rect,x,y){
 const light=fieldLightOffsets(rect,x,y);
 return light?{x:light.x/3*5,y:light.y*2}:null;
}
// Only fixed shell configuration fields and the curriculum search.
// Transfer the tested geometry helper from Schola #213 (98c1680).
// Native consultation selectors: no student, grade, date or record fields.
const FIELD_TARGETS='.topbar>.academic-year-tools select#academic-course-select,.header-tools[open] .header-tools-panel select:is(#theme-select,#appnotas-style),input#curr-search[type="search"],.planner-view > section.planner-intro .planner-year-chooser select#plan-year,.evaluation-workspace > header.eval-workspace-header select#eval-workspace-year,.extracurricular > .extracurricular-tools select#extracurricular-language';
export function isNativeGlassField(node){
 return Boolean(node?.matches?.(FIELD_TARGETS)&&node.closest('.shell:not(.student-focus)')&&!node.closest(EXCLUDE)&&!node.matches(':disabled,[aria-disabled="true"]'));
}
export function fieldLightOffsets(rect,x,y){
  if(!rect||![rect.left,rect.top,rect.width,rect.height,x,y].every(Number.isFinite)||rect.width<2||rect.height<2||
    x<rect.left||x>rect.left+rect.width||y<rect.top||y>rect.top+rect.height)return null;
  return {x:3*(1-2*(x-rect.left)/rect.width),y:2*(1-2*(y-rect.top)/rect.height)};
}
const ACTION_VARS=['--glass-selected','--head-ink','--appnotas-action-gap'];
const LENS_VARS=['--appnotas-lens-x','--appnotas-lens-y','--appnotas-lens-w','--appnotas-lens-h','--appnotas-lens-radius'];
// The original Switch's position spring. Only a fixed native switch and
// its existing pseudo-element are allowed to use the replay below.
export const SWITCH_SPRING=Object.freeze({omega:15,zeta:.7});
export const SWITCH_MS=650;
export function switchCurve(step,count=33){
 const state={x:0,v:0},samples=[];
 for(let i=0;i<count;i++){
  samples.push(state.x.toFixed(5));step(state,1,SWITCH_SPRING,(SWITCH_MS/1000)/(count-1));
 }
 samples.push('1');return 'linear('+samples.join(',')+')';
}
export function switchResumeDelay(elapsed,expected,actual){
 return Number.isFinite(elapsed)&&elapsed>=0&&elapsed<SWITCH_MS&&typeof expected==='boolean'&&expected===actual?-elapsed:null;
}
const SUMMER_SWITCH='.planner-summer-switch input#plan-summer-toggle[type="checkbox"][role="switch"]';
const ACCORDION={omega:Math.sqrt(300),zeta:20/(2*Math.sqrt(300))};
// Exact native disclosure/panel pairs, not arbitrary content or data cells.
const POPUP_DETAILS='.header-tools,.group-actions-disclosure,.planner-create-menu,.notebook-more-actions';
const POPUP_OPEN='.header-tools[open],.group-actions-disclosure[open],.planner-create-menu[open],.notebook-more-actions[open]';
const POPUP_PANELS='.header-tools[open]>.header-tools-panel,.group-actions-disclosure[open]>.group-actions-panel,.planner-create-menu[open]>.planner-create-options,.notebook-more-actions[open]>.notebook-more-panel';
export function isNativePopup(node){return Boolean(node?.matches?.(POPUP_PANELS));}
// Original GlassDialog IN curve at upstream bd3f621, sampled only on a rim.
export const DIALOG_ARRIVE=Object.freeze([0,.094,.303,.54,.752,.914,1.02,1.076,1.094,1.089,1.07,1.048,1.027,1.011,1,.993,.991,.991,.993,.995,1]);
export function dialogRimFrames(){
  return DIALOG_ARRIVE.map((x,i)=>{
    const t=i/(DIALOG_ARRIVE.length-1);
    return {transform:'scale('+(.92+.08*x).toFixed(5)+')',opacity:Math.min(1,t*3)*Math.min(1,(1-t)*3)};
  });
}
// GlassToast ARRIVE, upstream mass 1, stiffness 256, damping 19.2.
export const TOAST_ARRIVE=Object.freeze({omega:16,zeta:.6});
// Only fixed application command labels, never a pupil, grade or message.
const PWA_LABELS='.header-tools-panel .pwa-controls :is(.pwa-install-label,.pwa-update-label)';
const PWA_LABEL_STATES=new Map([['Instalar aplicación','install'],['Ya instalada','installed'],['Buscar actualizaciones','check'],['Buscando…','checking'],['Actualización disponible','available']]);
export const pwaLabelState=value=>PWA_LABEL_STATES.get(value)||null;
// Native span, not a second accessible label. Adapt GlassSwap's .38s
// blur/4px rise to a modest whole-label transition that remains legible.
export function glassSwapFrames(){return [{opacity:.90,filter:'blur(1.6px)',transform:'translateY(3px)'},{opacity:1,filter:'none',transform:'none'}];}

export function readStyle(storage){
  try{const value=storage?.getItem(STYLE_KEY);return MODES.has(value)?value:'classic';}
  catch{return 'classic';}
}
export function wantsGlass(choice,{reducedMotion=false,reducedTransparency=false,contrast=false,forcedColors=false}={}){
  return MODES.has(choice)&&choice!=='classic'&&!reducedTransparency&&!contrast&&!forcedColors&&(choice==='glass'||!reducedMotion);
}
// The shared surface adapter calls these painters instead of dom-snapshot.
// They ignore the root argument entirely; only mathematical geometry and
// theme determine pixels. No text, inputs, images or private DOM can enter
// an optical texture. The real, unmodified shader refracts this material.
export function privateSnapshot(theme){
  function paint(ctx,box,reach=0){
    const w=box?.width,h=box?.height;
    if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)return;
    const dark=theme()!=='light',g=ctx.createLinearGradient(-reach,-reach,w+reach,h+reach);
    g.addColorStop(0,dark?'rgba(181,205,238,.15)':'rgba(255,255,255,.62)');
    g.addColorStop(.42,dark?'rgba(111,143,184,.07)':'rgba(220,233,251,.12)');
    g.addColorStop(.76,dark?'rgba(22,31,45,.03)':'rgba(162,185,215,.12)');
    g.addColorStop(1,dark?'rgba(189,211,240,.12)':'rgba(255,255,255,.38)');
    ctx.save();ctx.fillStyle=g;ctx.fillRect(-reach,-reach,w+2*reach,h+2*reach);ctx.restore();
  }
  return Object.freeze({
    drawDom(ctx,_root,{origin}){paint(ctx,origin);},
    drawAround(ctx,_root,box,reach){paint(ctx,box,Math.max(0,Number.isFinite(reach)?reach:0));}
  });
}
function rect(node){
  if(!node?.isConnected||node.closest(EXCLUDE))return null;
  const r=node.getBoundingClientRect(),s=getComputedStyle(node);
  return r.width>2&&r.height>2&&r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth&&s.visibility!=='hidden'&&s.display!=='none'?r:null;
}
function selection(group,selector,nested=false){
  const buttons=[...group.querySelectorAll(selector)].filter(b=>(nested||b.parentElement===group)&&!b.hidden);
  const selected=buttons.filter(b=>b.matches('[aria-current="page"],[aria-pressed="true"]'));
  return selected.length===1?selected[0]:null;
}
// Actual WebGL is restricted to fixed navigation and command controls;
// all backgrounds are procedural, even in the allowlisted navigation.
export function safeSurfaces(shell){
  if(!shell||shell.classList.contains('student-focus'))return [];
  const found=new Map(),add=(host,kind)=>{
    if(!host||found.has(host)||host.matches(':disabled,[aria-disabled="true"],'+SENSITIVE)||kind!=='action'&&host.matches('.primary')||host.querySelector('input,select,textarea,table,canvas:not([data-schola-optics-canvas])'))return;
    const r=rect(host);
    if(r&&r.height<=100&&r.width<=440&&r.width*r.height<=35000)found.set(host,{host,kind});
  };
  for(const [,selector,buttons] of GROUPS){
    const group=shell.querySelector(selector);
    if(group)add(selection(group,buttons),'navigation');
  }
  // This action only opens the native activity form; never attach a
  // separated droplet to a save, deletion, grade, lock or sync operation.
  const action=shell.querySelector('#extracurricular-add'),a=rect(action);
  if(a&&innerWidth>=600&&a.width>=a.height*2.7&&
    a.width+(action.hasAttribute('data-appnotas-action')?0:a.height*1.25)<=action.parentElement.clientWidth-4&&
    (action.hasAttribute('data-appnotas-action')||(['none','normal'].includes(getComputedStyle(action,'::before').content)&&
    ['none','normal'].includes(getComputedStyle(action,'::after').content))))add(action,'action');
  for(const host of shell.querySelectorAll(STATIC_BUTTONS))add(host,'button');
  for(const host of shell.querySelectorAll('.nav-primary>button.tab,.planner-view-tabs>button.planner-view-btn'))add(host,'button');
  return [...found.values()].slice(0,MAX_OPTICS);
}
export const PLANNER_CONTOURS='.planner-view > section.planner-intro,.planner-view > section.planner-controls';
// Only the fixed evaluation header, not its statistics, body or records.
export const EVALUATION_CONTOUR='.evaluation-workspace > header.eval-workspace-header';
export const DIRECTIONAL_CONTOURS=PLANNER_CONTOURS+','+EVALUATION_CONTOUR;
// Directional GlassCard light: one decorative shadow, no second renderer.
export function plannerLightOffsets(r,x,y){
 const light=fieldLightOffsets(r,x,y);
 return light?{x:light.x/3*8,y:light.y*3}:null;
}
export const CARD_CONTOUR_MS=520,CARD_CONTOUR_STAGGER=55;
export function isPlannerContour(node){
 return Boolean(node?.matches?.(PLANNER_CONTOURS)&&!node.closest(EXCLUDE+',.student-focus')&&!node.querySelector('table,iframe,canvas:not([data-schola-optics-canvas]),textarea,[contenteditable],.student-tracking'));
}
export function isDirectionalContour(node){
 return isPlannerContour(node)||Boolean(node?.matches?.(EVALUATION_CONTOUR)&&
   !node.closest(EXCLUDE+',.student-focus,.eval-workspace-stats,.eval-workspace-body')&&
   !node.querySelector('table,iframe,canvas:not([data-schola-optics-canvas]),textarea,[contenteditable],.student-tracking,.eval-workspace-stats,.eval-workspace-body'));
}
// Same decorative contour as the public cards in ScholaClassica.
// The only state retained is whether the native planner is displayed.
export function plannerArrivalState(previous,shown,{active,blocked=false}={}){
 return {shown:Boolean(shown),pending:Boolean(active&&!blocked&&shown&&(!previous.shown||previous.pending))};
}
export function cardContourFrames(step,spring,count=33){
 const state={x:0,v:0},frames=[];
 for(let i=0;i<count;i++){
  const t=i/(count-1),x=Math.max(0,Math.min(1.12,state.x));
  const opacity=Math.min(.85,.85*Math.sin(Math.PI*t)*Math.min(1,t*5));
  frames.push({transform:'scale('+(.955+.045*x).toFixed(5)+')',opacity:Math.max(0,opacity)});
  step(state,1,spring,(CARD_CONTOUR_MS/1000)/(count-1));
 }
 frames.push({transform:'none',opacity:0});return frames;
}
export function springFrames(step,spring,kind='card',count=28){
  const state={x:0,v:0},frames=[],seconds=kind==='toast'?.48:.40;
  for(let i=0;i<count;i++){
    const x=state.x,tail=1-x,opacity=Math.min(1,.86+Math.max(0,x)*.14);
    if(kind==='static')frames.push({opacity});
    else if(kind==='toast')frames.push({opacity,transform:'translateY('+(tail*9).toFixed(3)+'px) scale('+(.94+.06*x).toFixed(5)+')'});
    else frames.push({opacity,transform:'translateY('+(tail*(kind==='popover'?6:8)).toFixed(3)+'px) scale('+(.98+.02*x).toFixed(5)+')'});
    step(state,1,spring,seconds/(count-1));
  }
  frames.push(kind==='static'?{opacity:1}:{opacity:1,transform:'none'});
  return frames;
}
// The original GlassPopover MORPH has two independent growth springs and a
// critically damped calm follow. Use them only for a clipped decorative rim;
// the real scrollable settings panel never scales, moves or blurs.
export function popoverRimFrames(step,morph,panel,anchor,count=40){
  const valid=[panel?.width,panel?.height,anchor?.width,anchor?.height].every(n=>Number.isFinite(n)&&n>0);
  if(!valid||!morph||![morph.openSpeed,morph.openDamping,morph.crossSpeed,morph.crossDamping,morph.calmSpeed,morph.openDelay].every(Number.isFinite)||count<2)return [];
  const tall=panel.height>=panel.width;
  const seedX=Math.min(1,anchor.width/panel.width),seedY=Math.min(1,anchor.height/panel.height);
  const lead={x:0,v:0},cross={x:0,v:0},calm={x:0,v:0},frames=[],seconds=.65,dt=seconds/(count-1);
  const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
  for(let i=0;i<count;i++){
    const t=i*dt;
    const x=Math.min(1,Math.max(0,tall?cross.x:lead.x)),y=Math.min(1,Math.max(0,tall?lead.x:cross.x));
    const a=seedX+(1-seedX)*x,b=seedY+(1-seedY)*y;
    frames.push({transform:'scale('+a.toFixed(5)+','+b.toFixed(5)+')',opacity:Math.max(0,Math.min(1,.8*smooth(lead.x)*(1-smooth(calm.x))))});
    if(t>=morph.openDelay){
      step(lead,1,{omega:morph.openSpeed,zeta:morph.openDamping},dt);
      step(cross,1,{omega:morph.crossSpeed,zeta:morph.crossDamping},dt);
      step(calm,1,{omega:morph.calmSpeed,zeta:1},dt);
    }
  }
  frames.push({transform:'scale(1,1)',opacity:0});return frames;
}
export function slideCurve(step,spring,count=26){
  const s={x:0,v:0},samples=[];
  for(let i=0;i<count;i++){samples.push(s.x.toFixed(5));step(s,1,spring,.44/(count-1));}
  samples.push('1');return 'linear('+samples.join(',')+')';
}
export function selectionBox(group,button,{clientLeft=0,clientTop=0,scrollLeft=0,scrollTop=0}={}){
  const b={x:button.left-group.left-clientLeft+scrollLeft,y:button.top-group.top-clientTop+scrollTop,w:button.width,h:button.height};
  return Object.values(b).every(Number.isFinite)&&b.w>2&&b.h>2?b:null;
}

export const LENS_MS=440;
export function lensTransition(from,to){
  if(![from,to].every(b=>b&&[b.x,b.y,b.w,b.h].every(Number.isFinite)&&b.w>2&&b.h>2))return null;
  const x=from.x-to.x,y=from.y-to.y,sx=from.w/to.w,sy=from.h/to.h;
  return [x,y,sx,sy].every(Number.isFinite)?'translate('+x+'px,'+y+'px) scale('+sx+','+sy+')':null;
}
export function interpolateLensBox(from,to,progress){
  if(!lensTransition(from,to)||!Number.isFinite(progress)||Math.abs(progress)>2)return null;
  const box=Object.fromEntries(['x','y','w','h'].map(k=>[k,from[k]+(to[k]-from[k])*progress]));
  return lensTransition(box,to)?box:null;
}
export function recoverLensSample(sample,before,now){
  // The pending sample is just an ordinal/enum, palette and geometry.
  return sample&&before&&sample.id===before.id&&sample.theme===before.theme&&
    Number.isFinite(now)&&Number.isFinite(sample.at)&&now>=sample.at&&now-sample.at<LENS_MS
    ?sample.box:null;
}
export function mountAppNotasGlass(doc=document){
  const root=doc.documentElement,app=doc.querySelector('#app'),modal=doc.querySelector('#modal');
  if(!app)return null;
  const controller=new AbortController(),signal=controller.signal;
  const motion=matchMedia('(prefers-reduced-motion: reduce)'),transparency=matchMedia('(prefers-reduced-transparency: reduce)'),contrast=matchMedia('(prefers-contrast: more)'),forced=matchMedia('(forced-colors: active)');
  let choice='classic';try{choice=readStyle(localStorage);}catch{}
  const theme=()=>root.dataset.theme||'light';
  const palette={lightNeutral:'#f4f6fb',darkNeutral:'#222c3d',lightAccent:'#dbe7f8',darkAccent:'#324b6f',lightBorder:'#6a86a9',darkBorder:'#b1c9e8'};
  const snapshot=privateSnapshot(theme);
  let session=null,frame=0,disposed=false,active=false,suspended=false,engine=null,enginePromise=null,lastView='',lastTheme='',dateIntent=false,modalWasOpen=false;
  let observedToast=null,toastWasVisible=false,gleam=null,gleamFrame=0,point=null;
  let summerMotion=null,summerTimer=0;
  const touchTap=createTouchTap();let pendingRimTap=null,touchRim=null;
  const records=new Map(),motions=new Map(),lensRecords=new Map(),priorBoxes=new Map(),pendingLensSamples=new Map(),requestedDetails=new WeakSet(),finishes=new Set(),popupClips=new Map(),plannerContours=new Map();
  let plannerVisit={shown:false,pending:false};
  let finishShell=null,finishTheme='',sweep=null,sweepTimer=0,visualTheme='',lensViewport='';
  const labelStates=new WeakMap();let labelNodes=[];
  const labelObserver=new MutationObserver(()=>refreshLabels());
  const allowedMotion=()=>active&&!motion.matches&&!doc.hidden;
  function vars(node,names){return names.map(name=>[name,node.style.getPropertyValue(name),node.style.getPropertyPriority(name)]);}
  function restore(node,items){for(const [name,value,priority] of items){if(value)node.style.setProperty(name,value,priority);else node.style.removeProperty(name);}}
  function clearSummerDecoration(item){
    const decoration=item?.decoration;if(!decoration)return;
    delete decoration.node.dataset.appnotasSwitchResume;
    restore(decoration.node,decoration.vars);item.decoration=null;
  }
  function clearSummerMotion(){
    if(summerTimer)clearTimeout(summerTimer);summerTimer=0;
    clearSummerDecoration(summerMotion);summerMotion=null;
  }
  function summerEligible(shell){
    return allowedMotion()&&!modal?.open&&shell&&!shell.classList.contains('student-focus')&&
      !!shell.querySelector('.planner-view-tabs [data-plan-mode="schedule"][aria-pressed="true"]')&&!shell.querySelector(POPUP_OPEN+',dialog[open]');
  }
  function captureSummer(event){
    const node=event.target,shell=node?.closest?.('.shell');
    if(!event.isTrusted||!node?.matches?.(SUMMER_SWITCH)||node.disabled||!summerEligible(shell)||!rect(node))return;
    clearSummerMotion();
    summerMotion={node,target:node.checked,started:performance.now(),theme:theme(),decoration:null};
    summerTimer=setTimeout(clearSummerMotion,SWITCH_MS+30);
    schedule();
  }
  function resumeSummer(shell){
    const item=summerMotion;if(!item)return;
    const node=shell?.querySelector(SUMMER_SWITCH);
    if(!summerEligible(shell)||item.theme!==theme()||!node||!rect(node)||node.checked!==item.target){clearSummerMotion();return;}
    // The original input becomes disabled while the native commit is
    // pending. Its own CSS transition runs, with no second animation.
    if(node===item.node||item.decoration?.node===node)return;
    const delay=switchResumeDelay(performance.now()-item.started,item.target,node.checked);
    if(delay===null){clearSummerMotion();return;}
    // A replacement may be disabled during the same commit. Its single
    // knob can finish its visual trajectory without enabling the control
    // or issuing an extra action; checked and disabled remain native.
    clearSummerDecoration(item);
    item.decoration={node,vars:vars(node,['--an-switch-delay'])};
    node.style.setProperty('--an-switch-delay',delay.toFixed(2)+'ms');
    node.dataset.appnotasSwitchResume=item.target?'on':'off';
  }
  function release(host){
    const item=records.get(host);if(!item)return;
    item.action?.();item.stop();delete host.dataset.appnotasGlassOptic;delete host.dataset.appnotasAction;delete host.dataset.appnotasOpticalTheme;restore(host,item.vars);records.delete(host);
  }
  function removeSurfaces(){
    if(records.size){session?.setEnabled(false);for(const host of [...records.keys()])release(host);}
  }
  function clearPopup(node){
    const clip=popupClips.get(node);
    if(clip){popupClips.delete(node);clip.remove();}
    delete node.dataset.appnotasPopupStatic;
  }
  function clearPlannerContour(host){
    const item=plannerContours.get(host);if(!item)return;
    plannerContours.delete(host);cancel(item.ring);item.clip.remove();delete host.dataset.appnotasPlannerStatic;
  }
  function clearPlannerContours(){for(const host of [...plannerContours.keys()])clearPlannerContour(host);}
  function plannerEffects(shell){
    return allowedMotion()&&shell&&!shell.classList.contains('student-focus')&&!modal?.open&&!shell.querySelector(POPUP_OPEN+',dialog[open]')&&
      !doc.activeElement?.matches('input:not([type="checkbox"]):not([type="radio"]),textarea,select,[contenteditable]');
  }
  function startPlannerContour(host,order){
    if(!engine||!isPlannerContour(host)||plannerContours.size>=2||motions.size+(touchRim?1:0)>=MAX_MOTIONS||host.contains(doc.activeElement)||
      [...motions.keys()].some(n=>n===host||n.contains(host)||host.contains(n)))return false;
    const r=rect(host),css=getComputedStyle(host);
    if(!r||r.width>1200||r.height>500||r.width*r.height>350000||css.display==='contents'||css.display==='inline')return false;
    // Temporarily establish a containing block only when no authored
    // absolute descendant would move. Compare the native box as well.
    if(css.position==='static'){
      if([...host.querySelectorAll('*')].some(n=>!n.closest('[data-appnotas-lens-clip],[data-schola-optics-canvas]')&&['absolute','fixed','sticky'].includes(getComputedStyle(n).position)))return false;
      host.dataset.appnotasPlannerStatic='';
      const after=host.getBoundingClientRect();
      if(['left','top','width','height'].some(k=>Math.abs(r[k]-after[k])>.5)){delete host.dataset.appnotasPlannerStatic;return false;}
    }
    if(gleam?.node&&host.contains(gleam.node))removeGleam();
    if(pendingRimTap&&host.contains(pendingRimTap.node)||touchRim&&host.contains(touchRim.node))clearTouchFeedback();
    const clip=doc.createElement('span'),ring=doc.createElement('span');
    clip.dataset.appnotasPlannerClip='';ring.dataset.appnotasPlannerRing='';
    clip.inert=true;clip.setAttribute('aria-hidden','true');clip.setAttribute('data-glass-skip','');
    clip.append(ring);host.append(clip);const item={clip,ring};plannerContours.set(host,item);
    try{
      const animation=ring.animate(cardContourFrames(engine.stepSpring,engine.SPRINGS.press),{duration:CARD_CONTOUR_MS,delay:Math.min(1,order)*CARD_CONTOUR_STAGGER,easing:'linear',fill:'none'});
      motions.set(ring,animation);ring.dataset.appnotasMotion='planner-contour';
      animation.finished.catch(()=>{}).finally(()=>{if(plannerContours.get(host)===item)clearPlannerContour(host);schedule();});
      return true;
    }catch{clearPlannerContour(host);return false;}
  }
  function cancel(node){
    const animation=motions.get(node);if(!animation){clearPopup(node);return;}
    motions.delete(node);delete node.dataset.appnotasMotion;animation.cancel();clearPopup(node);
  }
  function cancelPopups(){for(const node of [...popupClips.keys()])cancel(node);}
  function mountRim(node,frames,kind,duration,origin,p){
    if(!frames.length||!node.isConnected)return false;
    cancel(node);
    // Mobile group menus are in normal flow. Position just this panel
    // relatively during the decoration, with no change in dimensions.
    if(getComputedStyle(node).position==='static'){
      if(!node.matches('.group-actions-panel,.notebook-more-panel'))return false;
      node.dataset.appnotasPopupStatic='';
      const next=node.getBoundingClientRect();
      if(['left','top','width','height'].some(k=>Math.abs(p[k]-next[k])>.5)){
        delete node.dataset.appnotasPopupStatic;return false;
      }
    }
    const clip=doc.createElement('span'),ring=doc.createElement('span');
    clip.dataset.appnotasPopupClip='';ring.dataset.appnotasPopupRing='';
    clip.inert=true;clip.setAttribute('aria-hidden','true');
    ring.style.transformOrigin=origin;
    clip.append(ring);node.append(clip);popupClips.set(node,clip);
    try{
      const animation=ring.animate(frames,{duration,easing:'linear',fill:'none'});
      motions.set(node,animation);node.dataset.appnotasMotion=kind;
      animation.finished.catch(()=>{}).finally(()=>{if(motions.get(node)===animation){motions.delete(node);delete node.dataset.appnotasMotion;clearPopup(node);}});
      return true;
    }catch{clearPopup(node);return false;}
  }
  function animateNativePopup(node){
    if(!allowedMotion()||!engine||!node?.isConnected||!isNativePopup(node)||node.closest(EXCLUDE+',.student-focus')||motions.size+(touchRim?1:0)>=MAX_MOTIONS||node.contains(doc.activeElement)||node.scrollTop!==0)return false;
    const anchor=node.parentElement.querySelector(':scope > summary'),p=rect(node),a=rect(anchor);
    if(!p||!a||p.width>440||p.height>720||p.width*p.height>250000)return false;
    if([...motions.keys()].some(target=>target!==node&&(target.contains(node)||node.contains(target))))return false;
    const x=Math.max(0,Math.min(p.width,a.left+a.width/2-p.left));
    return mountRim(node,popoverRimFrames(engine.stepSpring,engine.MORPH,p,a),'popup-rim',650,x.toFixed(1)+'px 0px',p);
  }
  function animateNativeDialog(node){
    if(!allowedMotion()||node!==modal||!node?.open||!node.isConnected||motions.size+(touchRim?1:0)>=MAX_MOTIONS||node.scrollTop!==0||app.querySelector('.student-focus'))return false;
    const p=node.getBoundingClientRect();
    if(p.width<2||p.height<2||p.width>1100||p.height>900||p.width*p.height>800000)return false;
    return mountRim(node,dialogRimFrames(),'dialog-rim',600,'center',p);
  }
  function cancelMotions(){clearTouchFeedback();clearPlannerContours();for(const node of [...motions.keys()])cancel(node);}
  function animate(node,kind='card',spring=engine?.SPRINGS.press){
    if(kind==='popover')return node===modal?animateNativeDialog(node):animateNativePopup(node);
    if(!allowedMotion()||!engine||!node?.isConnected||!node.animate||motions.size+(touchRim?1:0)>=MAX_MOTIONS||node.closest('[hidden],.hidden,[inert],.student-presentation,.room-projection,.tracking-panel,.student-tracking')||node.querySelector('.tracking-table,.student-tracking'))return false;
    const focused=node.contains(doc.activeElement);
    const safeKind=kind==='static'||focused||node.querySelector(INPUTS)?'static':kind;
    if([...motions.keys()].some(target=>target!==node&&(target.contains(node)||node.contains(target))))return false;
    cancel(node);
    try{
      const animation=node.animate(springFrames(engine.stepSpring,spring,safeKind),{duration:kind==='toast'?500:420,easing:'linear',fill:'none'});
      motions.set(node,animation);node.dataset.appnotasMotion=kind;
      animation.finished.catch(()=>{}).finally(()=>{if(motions.get(node)===animation){motions.delete(node);delete node.dataset.appnotasMotion;}});
      return true;
    }catch{return false;}
  }

  function stopLabelWatch(){
    labelObserver.disconnect();
    for(const node of labelNodes){if(node.dataset.appnotasMotion==='swap')cancel(node);labelStates.delete(node);}
    labelNodes=[];
  }
  function refreshLabels(){
    for(const node of labelNodes){
      // Only a finite UI state is retained; no other text is recorded.
      const state=pwaLabelState(node.textContent.trim()),before=labelStates.get(node);
      labelStates.set(node,state);
      if(!state||!before||state===before)continue;
      if(node.dataset.appnotasMotion==='swap')cancel(node);
      if(!allowedMotion()||!rect(node)||!node.closest('.header-tools[open]')||!node.animate||motions.size+(touchRim?1:0)>=MAX_MOTIONS||
        [...motions.keys()].some(target=>target.contains(node)||node.contains(target)))continue;
      try{
        const animation=node.animate(glassSwapFrames(),{duration:380,easing:'cubic-bezier(.2,.8,.2,1)',fill:'none'});
        motions.set(node,animation);node.dataset.appnotasMotion='swap';
        animation.finished.catch(()=>{}).finally(()=>{if(motions.get(node)===animation){motions.delete(node);delete node.dataset.appnotasMotion;}});
      }catch{}
    }
  }
  function watchLabels(shell){
    if(!allowedMotion()||!shell||shell.classList.contains('student-focus')||!shell.querySelector('.header-tools[open]')){stopLabelWatch();return;}
    const next=[...shell.querySelectorAll(PWA_LABELS)];
    if(next.length===labelNodes.length&&next.every((node,i)=>node===labelNodes[i]))return;
    stopLabelWatch();labelNodes=next;
    for(const node of labelNodes){
      labelStates.set(node,pwaLabelState(node.textContent.trim()));
      labelObserver.observe(node,{childList:true,subtree:true,characterData:true});
    }
  }
  function removeGleam(){
    if(gleamFrame)cancelAnimationFrame(gleamFrame);gleamFrame=0;point=null;
    if(!gleam)return;restore(gleam.node,gleam.vars);delete gleam.node.dataset.appnotasGleam;delete gleam.node.dataset.appnotasFieldGlint;delete gleam.node.dataset.appnotasRimGlint;delete gleam.node.dataset.appnotasCardGlint;gleam=null;
  }
  function rimEligible(node){
    const shell=node?.closest?.('.shell:not(.student-focus)');
    return isNativeGlassRim(node)&&!modal?.open&&!node.closest('[data-appnotas-motion]')&&![...plannerContours.keys()].some(host=>host.contains(node))&&!shell.querySelector(POPUP_OPEN+',dialog[open]');
  }
  function cardEligible(node){
    const shell=node?.closest?.('.shell:not(.student-focus)');
    return !!shell&&isDirectionalContour(node)&&plannerEffects(shell)&&
      ![motion,transparency,contrast,forced].some(q=>q.matches||matchMedia(q.media).matches)&&
      !plannerContours.has(node)&&!node.closest('[data-appnotas-motion]')&&
      !node.querySelector('[data-appnotas-motion],[data-appnotas-touch-clip]')&&
      !node.matches('[data-schola-optics-host]')&&choice!=='classic';
  }
  function cancelRimTap(){pendingRimTap=null;touchTap.cancel();}
  function clearTouchRim(){
    const item=touchRim;touchRim=null;if(!item)return;
    item.animation?.cancel();item.clip.remove();delete item.node.dataset.appnotasTouchStatic;
  }
  function clearTouchFeedback(){cancelRimTap();clearTouchRim();}
  function touchEligible(node){
    // Query the live media preferences at gesture boundaries as well as
    // using the observed values: a media change and its notification can
    // arrive in different frames (notably during WebKit emulation).
    if(!allowedMotion()||choice==='classic'||root.dataset.appnotasOptics!=='fallback'||!rimEligible(node))return false;
    if([motion,transparency,contrast,forced].some(query=>query.matches||matchMedia(query.media).matches))return false;
    return !node.closest('[data-schola-optics-ready]')&&!doc.activeElement?.matches('input:not([type="checkbox"]),textarea,[contenteditable]');
  }
  function animateTouchRim(node){
    if(!touchEligible(node)||!node.isConnected||!node.animate||motions.size>=MAX_MOTIONS)return false;
    const r=rect(node),style=getComputedStyle(node);
    if(!r||r.width>420||r.height>100||r.width*r.height>42000||style.display==='contents'||style.display==='inline'||
      node.querySelector('input,textarea,select,button,a[href],iframe,[contenteditable],canvas'))return false;
    if(style.position==='static'&&[...node.querySelectorAll('*')].some(n=>['absolute','fixed','sticky'].includes(getComputedStyle(n).position)))return false;
    clearTouchRim();
    if(style.position==='static'){
      node.dataset.appnotasTouchStatic='';
      const after=node.getBoundingClientRect();
      if(['left','top','width','height'].some(k=>Math.abs(r[k]-after[k])>.5)){delete node.dataset.appnotasTouchStatic;return false;}
    }
    const clip=doc.createElement('span'),ring=doc.createElement('span');
    clip.dataset.appnotasTouchClip='';ring.dataset.appnotasTouchRing='';
    clip.inert=true;clip.setAttribute('aria-hidden','true');clip.setAttribute('data-glass-skip','');
    clip.append(ring);node.append(clip);
    const item={node,clip,animation:null,theme:theme()};touchRim=item;
    try{
      const a=ring.animate(touchRimFrames(),{duration:CSS_TOUCH_PULSE_MS,easing:'linear',fill:'none'});
      item.animation=a;a.finished.catch(()=>{}).finally(()=>{if(touchRim===item)clearTouchRim();});
      return true;
    }catch{clearTouchRim();return false;}
  }
  function startRimTap(event,node){
    if(event.pointerType!=='touch'||event.type!=='pointerdown'||event.button!==0||!touchEligible(node))return;
    const r=rect(node);if(!r)return;
    touchTap.begin(event.pointerId,event.clientX,event.clientY,r);
    pendingRimTap={node,id:event.pointerId};
  }
  function finishRimTap(event){
    const item=pendingRimTap;
    if(!item||item.id!==event.pointerId)return;
    const {node}=item;pendingRimTap=null;
    const r=rect(node);
    const complete=event.type==='pointerup'&&event.pointerType==='touch'&&event.isPrimary&&r&&
      node.contains(event.target)&&touchEligible(node)&&touchTap.finish(item.id,event.clientX,event.clientY,r);
    touchTap.cancel();
    if(complete)animateTouchRim(node);
  }
  function paintGleam(){
    gleamFrame=0;if(!gleam||!point||!allowedMotion()){removeGleam();return;}
    const r=rect(gleam.node);
    if(!r||gleam.node.dataset.scholaOpticsReady){removeGleam();return;}
    if(gleam.field){
      if(modal?.open||!isNativeGlassField(gleam.node)){removeGleam();return;}
      const light=fieldLightOffsets(r,point.x,point.y);
      if(!light){removeGleam();return;}
      gleam.node.style.setProperty(FIELD_GLEAM[0],light.x.toFixed(2)+'px');
      gleam.node.style.setProperty(FIELD_GLEAM[1],light.y.toFixed(2)+'px');
      gleam.node.dataset.appnotasFieldGlint='';
      return;
    }
    if(gleam.rim){
      if(!(gleam.card?cardEligible(gleam.node):rimEligible(gleam.node))){removeGleam();return;}
      const light=(gleam.card?plannerLightOffsets:rimLightOffsets)(r,point.x,point.y);
      if(!light){removeGleam();return;}
      gleam.node.style.setProperty(RIM_GLEAM[0],light.x.toFixed(2)+'px');
      gleam.node.style.setProperty(RIM_GLEAM[1],light.y.toFixed(2)+'px');
      if(gleam.card)gleam.node.dataset.appnotasCardGlint='';else gleam.node.dataset.appnotasRimGlint='';
      return;
    }
    const clamp=n=>Math.min(100,Math.max(0,n)).toFixed(1)+'%';
    gleam.node.style.setProperty(GLEAM[0],clamp((point.x-r.left)*100/r.width));
    gleam.node.style.setProperty(GLEAM[1],clamp((point.y-r.top)*100/r.height));
    gleam.node.dataset.appnotasGleam='';
  }
  function followGleam(event){
    if(event.type==='pointerdown')clearTouchFeedback();
    if(!allowedMotion()||!event.isPrimary)return;
    if(event.pointerType==='touch'&&event.type==='pointermove'){
      if(pendingRimTap?.id===event.pointerId)touchTap.move(event.pointerId,event.clientX,event.clientY);
      return;
    }
    if(event.type==='pointerover'&&event.pointerType==='touch')return;
    const field=event.target?.closest?.(FIELD_TARGETS),rim=!field&&event.target?.closest?.(RIM_TARGETS),button=!field&&!rim&&event.target?.closest?.(BUTTONS);
    // Hover only on fixed planner/evaluation headers, never through an
    // interactive descendant, a touch, or a protected data surface.
    const card=!field&&!rim&&!button&&['mouse','pen'].includes(event.pointerType)&&event.type!=='pointerdown'&&
      !event.target?.closest?.(INPUTS+',label,'+EXCLUDE+','+SENSITIVE)&&event.target?.closest?.(DIRECTIONAL_CONTOURS);
    const node=field||rim||button||card;
    if(!node||!node.closest('.shell')||node.closest(EXCLUDE)||node.matches(':disabled,[aria-disabled="true"],'+SENSITIVE)||node.dataset.scholaOpticsReady||field&&(modal?.open||!isNativeGlassField(field))||rim&&!rimEligible(rim)||card&&!cardEligible(card)){removeGleam();return;}
    if(event.type==='pointerdown'&&event.button!==0)return;
    if(gleam?.node!==node||gleam?.field!==Boolean(field)||gleam?.rim!==Boolean(rim||card)||gleam?.card!==Boolean(card)){
      removeGleam();
      // The fixed command rim preserves the actual native background and
      // existing shadow; it never replaces the radial material or WebGL.
      if(!field&&!rim&&!card&&!finishes.has(node)&&getComputedStyle(node).backgroundImage!=='none')return;
      gleam={node,field:Boolean(field),rim:Boolean(rim||card),card:Boolean(card),vars:vars(node,field?FIELD_GLEAM:rim||card?RIM_GLEAM:GLEAM)};
      if(rim||card){
        const shadow=getComputedStyle(node).boxShadow;
        node.style.setProperty(RIM_GLEAM[2],shadow==='none'?'0 0 0 0 transparent':shadow);
      }
    }
    if(rim)startRimTap(event,node);
    point={x:event.clientX,y:event.clientY};
    if(!gleamFrame)gleamFrame=requestAnimationFrame(paintGleam);
  }
  function leaveGleam(event){
    if(event.type==='pointerout'&&event.relatedTarget instanceof Node&&(gleam?.node.contains(event.relatedTarget)||pendingRimTap?.node.contains(event.relatedTarget)))return;
    if(event.type==='pointerup'&&event.pointerType==='mouse')return;
    if(pendingRimTap&&pendingRimTap.id!==event.pointerId)return;
    removeGleam();
    if(event.type==='pointerup'||event.type==='pointercancel')finishRimTap(event);
    else if(pendingRimTap?.id===event.pointerId)cancelRimTap();
  }
  function removeFinish(node){if(gleam?.node===node)removeGleam();delete node.dataset.appnotasFinish;finishes.delete(node);}
  function clearFinishes(){for(const node of [...finishes])removeFinish(node);finishShell=null;finishTheme='';}
  function refreshFinishes(shell){
    // Visible controls only. Never traverse/paint a grade or a pupil's cell.
    if(shell!==finishShell||theme()!==finishTheme){if(gleam?.field||gleam?.rim)removeGleam();clearFinishes();}
    finishShell=shell;finishTheme=theme();
    const keep=new Set();
    for(const node of shell.querySelectorAll(BUTTONS)){
      if(keep.size>=MAX_FINISHES)break;
      if(node.matches(':disabled,[aria-disabled="true"],'+SENSITIVE)||!rect(node))continue;
      if(!finishes.has(node)&&getComputedStyle(node).backgroundImage!=='none')continue;
      keep.add(node);
    }
    for(const node of [...finishes])if(!keep.has(node))removeFinish(node);
    for(const node of keep)if(!finishes.has(node)){node.dataset.appnotasFinish='';finishes.add(node);}
    if(gleam&&(!gleam.node.isConnected||gleam.field&&(modal?.open||!isNativeGlassField(gleam.node)||!rect(gleam.node))||gleam.rim&&(!(gleam.card?cardEligible(gleam.node):rimEligible(gleam.node))||!rect(gleam.node))))removeGleam();
  }
  function stopSweep(){
    if(sweepTimer)clearTimeout(sweepTimer);sweepTimer=0;
    if(sweep){delete sweep.dataset.appnotasLocalSweep;sweep=null;}
  }
  function localSweep(shell){
    stopSweep();if(!allowedMotion())return;
    // Local light band over static branding, not a screenshot/view-transition
    // of the app. A theme change remains immediate and entirely native.
    const brand=shell.querySelector('.brand-copy');
    if(!brand||!rect(brand)||!['none','normal'].includes(getComputedStyle(brand,'::after').content))return;
    sweep=brand;brand.dataset.appnotasLocalSweep='';
    sweepTimer=setTimeout(stopSweep,760);
  }
  function bindAction(host){
    const ac=new AbortController(),s=ac.signal,original=host.getAttribute('data-update-state');
    const reset=()=>{if(original===null)host.removeAttribute('data-update-state');else host.setAttribute('data-update-state',original);};
    const press=()=>{if(!host.disabled)host.dataset.updateState='busy';};
    host.addEventListener('pointerdown',event=>{if(event.isPrimary&&event.button===0)press();},{signal:s,passive:true});
    host.addEventListener('keydown',event=>{if(event.key===' '||event.key==='Enter')press();},{signal:s});
    host.addEventListener('keyup',reset,{signal:s});
    for(const type of ['pointerup','pointercancel','blur'])window.addEventListener(type,reset,{signal:s,passive:true});
    return ()=>{ac.abort();reset();};
  }
  function cancelLens(node,item){
    item.animation?.cancel();item.animation=null;item.source=null;delete node.dataset.appnotasLensMoving;
  }
  function stopLensMotion(){
    pendingLensSamples.clear();
    for(const [node,item] of lensRecords)cancelLens(node,item);
  }
  function removeLens(node){
    const item=lensRecords.get(node);if(!item)return;
    cancelLens(node,item);item.clip.remove();restore(node,item.vars);delete node.dataset.appnotasLens;delete node.dataset.appnotasLensStatic;
    lensRecords.delete(node);
  }
  function clearLenses(){for(const node of [...lensRecords.keys()])removeLens(node);priorBoxes.clear();pendingLensSamples.clear();lensViewport='';}
  function lensMotionAllowed(shell){
    return allowedMotion()&&engine&&shell&&!shell.classList.contains('student-focus')&&!modal?.open&&!shell.querySelector(POPUP_OPEN+',dialog[open]');
  }
  function paintedLens(group,item){
    if(!group.isConnected||item.clip.parentNode!==group||item.ring.parentNode!==item.clip)return null;
    return selectionBox(group.getBoundingClientRect(),item.ring.getBoundingClientRect(),group);
  }
  function captureLensSelection(event){
    // Native click (including keyboard activation) precedes the app's
    // synchronous shell replacement. Save geometry only for a real
    // change of selection, never labels, grades or data identifiers.
    const shell=event.target?.closest?.('.shell');
    if(!lensMotionAllowed(shell)||event.button>0||event.defaultPrevented)return;
    for(const [key,selector,buttons,field,nested] of LENS_GROUPS){
      const group=event.target?.closest?.(selector),button=event.target?.closest?.(buttons),item=lensRecords.get(group),before=priorBoxes.get(key);
      if(!group||!button||!group.contains(button)||!item||!before||button.matches(':disabled,[aria-disabled="true"],[aria-pressed="true"],[aria-current="page"]')||(!nested&&button.parentElement!==group)||item.id!==before.id||item.theme!==before.theme)continue;
      const box=paintedLens(group,item);
      if(box)pendingLensSamples.set(key,{id:before.id,theme:before.theme,at:performance.now(),box});
      // If an intermediate shell replacement has already removed the
      // decoration, the previous trajectory remains available in applyLenses.
    }
  }
  function applyLenses(shell){
    const next=new Set(),boxes=new Map(),viewport=innerWidth+'x'+innerHeight;
    const resized=lensViewport!==viewport;
    if(resized)priorBoxes.clear();
    if(resized||!lensMotionAllowed(shell))stopLensMotion();
    lensViewport=viewport;
    for(const [key,selector,buttons,field,nested] of LENS_GROUPS){
      if(next.size>=MAX_LENSES)break;
      const group=shell.querySelector(selector),selected=group&&selection(group,buttons,nested),g=rect(group);
      if(!group||!selected||!g||!rect(selected))continue;
      // Scrollable strips retain native selection: an absolute overlay would
      // otherwise move with their scrolled content instead of the viewport.
      if(group.scrollWidth>group.clientWidth+2||group.scrollHeight>group.clientHeight+2)continue;
      if(!lensRecords.has(group)){
        const css=getComputedStyle(group);
        if(css.display==='contents'||!['none','normal'].includes(getComputedStyle(group,'::after').content))continue;
        // The contour is a real inert span, so its painted bounds can
        // be sampled in both Chromium and WebKit before interruption.
        const clip=doc.createElement('span'),ring=doc.createElement('span');
        clip.dataset.appnotasLensClip='';clip.setAttribute('aria-hidden','true');clip.setAttribute('data-glass-skip','');clip.inert=true;
        ring.dataset.appnotasLensRing='';clip.append(ring);
        lensRecords.set(group,{vars:vars(group,LENS_VARS),clip,ring,animation:null});
        if(css.position==='static')group.dataset.appnotasLensStatic='';
        group.dataset.appnotasLens='';group.append(clip);
      }
      const box=selectionBox(g,selected.getBoundingClientRect(),group);
      if(!box){removeLens(group);continue;}
      next.add(group);
      const id=field?selected.dataset[field]||'':String([...group.querySelectorAll(buttons)].indexOf(selected)),before=priorBoxes.get(key);
      const radius=getComputedStyle(selected).borderTopLeftRadius;
      const item=lensRecords.get(group);
      if(item.clip.parentElement!==group){cancelLens(group,item);group.append(item.clip);}
      const compatible=!resized&&lensMotionAllowed(shell)&&before&&before.theme===theme()&&Math.abs(before.groupWidth-g.width)<2&&Math.abs(before.groupHeight-g.height)<2;
      const moving=compatible&&before.id!==id;
      // The old ring may already be detached when render() replaces the
      // shell. Its animation still supplies the timing of the decoration;
      // never measure a detached node or infer a position from student data.
      const prior=compatible&&before.animation,phase=prior?.effect?.getComputedTiming().progress;
      const replayTime=prior?.currentTime;
      const ongoing=prior&&['running','paused','pending'].includes(prior.playState)&&Number.isFinite(replayTime)&&replayTime>=0&&replayTime<LENS_MS;
      const priorPainted=ongoing?interpolateLensBox(before.source,before,phase):null;
      const replay=compatible&&before.id===id&&!item.box&&ongoing&&priorPainted&&['x','y','w','h'].every(k=>Math.abs(before[k]-box[k])<.75);
      const geometryChanged=!item.box||Object.keys(box).some(key=>Math.abs(box[key]-item.box[key])>.75);
      const needsUpdate=resized||geometryChanged||item.id!==id||item.theme!==theme()||item.motion!==motion.matches||item.radius!==radius;
      if(needsUpdate){
        let from=null;
        if(moving){
          const sample=pendingLensSamples.get(key);
          from=item.animation&&item.id===before.id?paintedLens(group,item):recoverLensSample(sample,before,performance.now());
          from??=priorPainted??before;
        }else if(replay)from=before.source;
        // A same-selection layout pass must not consume the click sample
        // intended for the next native destination.
        if(!compatible||before.id!==id)pendingLensSamples.delete(key);
        const start=lensTransition(from,box);
        cancelLens(group,item);
        for(const [i,k] of ['x','y','w','h'].entries())group.style.setProperty(LENS_VARS[i],box[k]+'px');
        group.style.setProperty(LENS_VARS[4],radius);
        item.box=box;item.id=id;item.theme=theme();item.motion=motion.matches;item.radius=radius;
        if(start&&item.ring.animate){
          try{
            const animation=item.ring.animate([{transform:start},{transform:'none'}],{duration:LENS_MS,easing:slideCurve(engine.stepSpring,engine.SPRINGS.slide)});
            item.animation=animation;item.source=from;group.dataset.appnotasLensMoving='';
            if(replay){
              if(prior.playState==='paused')animation.pause();
              animation.currentTime=replayTime;
            }
            animation.finished.catch(()=>{}).finally(()=>{if(item.animation===animation){item.animation=null;item.source=null;delete group.dataset.appnotasLensMoving;}});
          }catch{}
        }
      }
      group.dataset.appnotasLens='';
      boxes.set(key,{...box,id,theme:theme(),groupWidth:g.width,groupHeight:g.height,animation:item.animation,source:item.source});
    }
    for(const node of [...lensRecords.keys()])if(!next.has(node))removeLens(node);
    priorBoxes.clear();for(const [key,box] of boxes)priorBoxes.set(key,box);
    for(const [key,sample] of pendingLensSamples)if(!boxes.has(key)||performance.now()-sample.at>=LENS_MS)pendingLensSamples.delete(key);
  }
  function ensurePicker(shell){
    const panel=shell?.querySelector('.topbar > .header-tools > .header-tools-panel');
    if(!panel)return;
    let picker=panel.querySelector('#appnotas-style');
    if(!picker){
      const label=doc.createElement('label');
      label.className='theme-picker appnotas-style-picker';
      label.append(doc.createTextNode('Estilo '));
      picker=doc.createElement('select');picker.id='appnotas-style';
      picker.setAttribute('aria-label','Estilo de la interfaz');
      for(const [value,title] of [['classic','Clásico'],['glass','Cristal'],['auto','Automático']]){
        const option=doc.createElement('option');option.value=value;option.textContent=title;picker.append(option);
      }
      label.append(picker);panel.querySelector('#theme-select')?.closest('label')?.after(label);
    }
    picker.value=choice;
  }
  function loadEngine(){
    if(!enginePromise)enginePromise=import('./engine.js').then(api=>{engine=api;schedule();return api;},()=>null);
    return enginePromise;
  }
  function viewKey(shell){
    const primary=shell.querySelector('.nav-primary>button[aria-current="page"],.nav-academic-links>button[aria-current="page"]')?.dataset.tab||'';
    const academic=shell.querySelector('.academic-quick-nav>button[aria-current="page"]')?.dataset.academicQuick||'';
    const plan=shell.querySelector('.planner-view-tabs>button[aria-pressed="true"]')?.dataset.planMode||'';
    const evaluation=shell.querySelector('.eval-workspace-tabs>button[aria-pressed="true"]')?.dataset.evalWorkspaceTab||'';
    return [primary,academic,plan,evaluation].join('|');
  }
  function animateView(shell){
    const key=viewKey(shell),changed=key!==lastView;
    if(plannerVisit.pending&&engine){
      plannerVisit={...plannerVisit,pending:false};
      let order=0;
      for(const host of shell.querySelectorAll(PLANNER_CONTOURS))if(startPlannerContour(host,order))order++;
    }
    lastView=key;
    if(!allowedMotion()||!engine||shell.classList.contains('student-focus')){dateIntent=false;return;}
    if(changed){
      localSweep(shell);
      let count=0;
      for(const card of shell.querySelectorAll(MOTION_CARDS)){
        if(count>=4)break;
        if(card.matches(PLANNER_CONTOURS)||!rect(card)||card.closest(EXCLUDE)||card.querySelector('table,.grade-table,.room-scroll,.room-roster')||card.contains(doc.activeElement))continue;
        if(animate(card,'card'))count++;
      }
    }
    if(dateIntent){dateIntent=false;animate(shell.querySelector('#plan-date'),'static');}
  }
  function updateToast(){
    const node=doc.querySelector('#toast');
    if(node!==observedToast){
      toastObserver.disconnect();observedToast=node;toastWasVisible=false;
      if(node)toastObserver.observe(node,{attributes:true,attributeFilter:['class','hidden']});
    }
    const visible=!!node&&!node.hidden&&!node.classList.contains('hidden');
    if(visible&&!toastWasVisible&&active)animate(node,'toast',TOAST_ARRIVE);
    if(!visible&&node)cancel(node);
    toastWasVisible=visible;
  }
  function apply(){
    frame=0;if(disposed)return;
    const shell=app.querySelector(':scope > .shell');
    ensurePicker(shell);
    root.dataset.appnotasStyleChoice=choice;
    // The style remains visible in native settings and modal windows.
    // GPU effects, however, are suspended for dialogs and individual pupils.
    active=!!shell&&wantsGlass(choice,{reducedMotion:motion.matches,reducedTransparency:transparency.matches,contrast:contrast.matches,forcedColors:forced.matches});
    root.dataset.appnotasStyle=active?'glass':'classic';
    const plannerShown=Boolean(shell?.querySelector('.planner-view'));
    plannerVisit=plannerArrivalState(plannerVisit,plannerShown,{active,blocked:!plannerEffects(shell)});
    for(const [host,item] of plannerContours)if(!plannerEffects(shell)||!isPlannerContour(host)||!rect(host)||item.clip.parentNode!==host||!host.isConnected||visualTheme&&visualTheme!==theme())clearPlannerContour(host);
    for(const node of [...motions.keys()])if(!node.isConnected)cancel(node);
    for(const node of [...popupClips.keys()])if(node===modal?!modal.open:!isNativePopup(node))cancel(node);
    if(!active||doc.hidden){
      clearSummerMotion();stopLabelWatch();removeSurfaces();cancelMotions();clearLenses();clearFinishes();removeGleam();stopSweep();
      lastView='';visualTheme='';dateIntent=false;modalWasOpen=!!modal?.open;
      root.dataset.appnotasOptics='classic';return;
    }
    watchLabels(shell);
    if(!motion.matches)void loadEngine();
    if(motion.matches){clearSummerMotion();cancelMotions();removeGleam();stopSweep();}
    if(visualTheme&&visualTheme!==theme()){clearTouchFeedback();clearPlannerContours();if(gleam?.card)removeGleam();cancelPopups();localSweep(shell);}
    visualTheme=theme();
    if(pendingRimTap&&(!pendingRimTap.node.isConnected||!touchEligible(pendingRimTap.node)))cancelRimTap();
    if(touchRim&&(!touchRim.node.isConnected||!touchEligible(touchRim.node)||!rect(touchRim.node)||touchRim.theme!==theme()||touchRim.clip.parentNode!==touchRim.node))clearTouchRim();
    resumeSummer(shell);refreshFinishes(shell);applyLenses(shell);animateView(shell);updateToast();

    if(modal?.open&&!modalWasOpen){cancelPopups();removeSurfaces();animate(modal,'popover');}
    modalWasOpen=!!modal?.open;
    suspended=motion.matches||shell.classList.contains('student-focus')||modal?.open||!!shell.querySelector(POPUP_OPEN+',dialog[open]');
    if(suspended){removeSurfaces();root.dataset.appnotasOptics=motion.matches?'fallback':'suspended';return;}
    const candidates=safeSurfaces(shell),next=new Set(candidates.map(x=>x.host));
    if(lastTheme!==theme()){removeSurfaces();lastTheme=theme();}
    for(const [host,item] of [...records])if(!next.has(host)||candidates.find(x=>x.host===host)?.kind!==host.dataset.appnotasGlassOptic||host.hasAttribute('data-schola-optics-host')&&!host.querySelector(':scope > [data-schola-optics-canvas]'))release(host);
    if(!candidates.length){removeSurfaces();root.dataset.appnotasOptics='fallback';return;}
    session??=createGlassSession({
      onStatus:status=>root.dataset.appnotasOptics=status,
      mount:(host,kind,gpu,api,_snapshot,options)=>mountGlassSurface(host,kind,gpu,api,snapshot,{...options,captureRoot:host})
    });
    let changed=false;
    for(const {host,kind} of candidates)if(!records.has(host)&&host.isConnected){
      const inline=vars(host,kind==='action'?ACTION_VARS:['--glass-selected']);
      // The selected controls retain their original ink and fill.
      host.dataset.appnotasGlassOptic=kind;
      host.style.setProperty('--glass-selected',kind==='action'?'var(--accent)':kind==='navigation'?'var(--accent-soft,#dbe7f8)':'var(--surface,#f4f6fb)');
      let action=null;
      if(kind==='action'){
        const h=host.getBoundingClientRect().height;
        host.style.setProperty('--head-ink','var(--accent)');
        host.style.setProperty('--appnotas-action-gap',(h*1.25).toFixed(1)+'px');
        host.dataset.appnotasAction='';
        action=bindAction(host);
      }
      try{
        const stop=session.register(host,'button',{captureRoot:host,palette,theme,action:kind==='action',opticalPull:allowsOpticalPull(host,kind)});
        host.dataset.appnotasOpticalTheme=theme();
        records.set(host,{stop,vars:inline,action});changed=true;
      }catch{action?.();delete host.dataset.appnotasGlassOptic;delete host.dataset.appnotasAction;restore(host,inline);}
    }
    if(records.size&&(changed||session.getStatus()==='classic'))session.setEnabled(true);
    if(!records.size)root.dataset.appnotasOptics='fallback';
  }
  function schedule(){if(!frame&&!disposed)frame=requestAnimationFrame(apply);}
  const observer=new MutationObserver(changes=>{
    // A native schedule commit replaces the entire shell. Resume the
    // knob in this mutation microtask, before waiting for a potentially
    // busy rendering frame. Only its allowlisted checkbox is inspected.
    if(summerMotion&&changes.some(change=>change.target===app&&change.type==='childList')){
      resumeSummer(app.querySelector(':scope > .shell'));
    }
    if(gleam?.card&&(changes.some(change=>change.target===root||change.target===modal)||!gleam.node.isConnected))removeGleam();
    if(changes.some(change=>change.target===root||change.target===modal)||
      pendingRimTap&&!pendingRimTap.node.isConnected||touchRim&&!touchRim.node.isConnected)clearTouchFeedback();
    schedule();
  }),toastObserver=new MutationObserver(schedule);

  observer.observe(app,{childList:true});
  // Only top-level shell replacements, theme, dialog state, and toast
  // visibility are observed. No observer of grade or student text/values.
  observer.observe(root,{attributes:true,attributeFilter:['data-theme']});
  observer.observe(doc.body,{childList:true});
  if(modal)observer.observe(modal,{attributes:true,attributeFilter:['open']});
  // Window capture runs before any document or shell click handler can
  // reconstruct the selected group. Only the geometry is kept.
  window.addEventListener('click',captureLensSelection,{signal,capture:true,passive:true});
  doc.addEventListener('click',event=>{
    if(!active)return;
    if(gleam?.rim)removeGleam();
    if(touchRim&&!touchRim.node.contains(event.target))clearTouchRim();
    if(event.target?.closest?.(PLANNER_CONTOURS))clearPlannerContours();
    const summary=event.target?.closest?.('summary'),details=summary?.parentElement;
    if(details?.matches('details')&&details.closest('.shell,#modal'))requestedDetails.add(details);
    if(event.target?.closest?.('#plan-prev,#plan-next,#plan-today'))dateIntent=true;
    schedule();
  },{signal,capture:true,passive:true});
  doc.addEventListener('toggle',event=>{
    const details=event.target;
    if(details.matches?.('details')&&requestedDetails.has(details)){
      requestedDetails.delete(details);
      if(details.open&&allowedMotion()&&engine){
        const target=[...details.children].find(node=>!node.matches('summary'));
        if(target){
          const popup=details.matches(POPUP_DETAILS);
          if(popup)removeSurfaces();
          animate(target,popup?'popover':'static',ACCORDION);
        }
      }
    }
    if(details.matches?.(POPUP_DETAILS)&&!details.open){
      for(const node of [...popupClips.keys()])if(node.parentElement===details)cancel(node);
    }
    if(details.matches?.(POPUP_DETAILS+',dialog')){if(gleam?.card)removeGleam();schedule();}
  },{signal,capture:true});
  function interrupt(event){for(const host of [...plannerContours.keys()])if(host.contains(event.target)||!plannerEffects(app.querySelector(':scope > .shell')))clearPlannerContour(host);for(const node of [...motions.keys()])if(node.contains(event.target))cancel(node);}
  doc.addEventListener('pointerdown',interrupt,{signal,capture:true,passive:true});
  doc.addEventListener('focusin',interrupt,{signal,capture:true});
  for(const type of ['focusin','focusout'])doc.addEventListener(type,event=>{
    if(gleam?.rim)removeGleam();
    const target=type==='focusin'?event.target:event.relatedTarget;
    if(pendingRimTap&&!pendingRimTap.node.contains(target)||touchRim&&!touchRim.node.contains(target))clearTouchFeedback();
  },{signal,capture:true});
  for(const type of ['pointerover','pointermove','pointerdown'])doc.addEventListener(type,followGleam,{signal,capture:true,passive:true});
  for(const type of ['pointerout','pointerup','pointercancel'])doc.addEventListener(type,leaveGleam,{signal,capture:true,passive:true});
  for(const query of [motion,transparency,contrast,forced])query.addEventListener('change',()=>{clearTouchFeedback();clearPlannerContours();if(gleam?.card)removeGleam();schedule();},{signal});
  window.addEventListener('storage',event=>{if(event.key===STYLE_KEY){clearTouchFeedback();if(gleam?.card)removeGleam();try{choice=readStyle(localStorage);}catch{choice='classic';}schedule();}},{signal});
  window.addEventListener('resize',()=>{clearTouchFeedback();clearPlannerContours();clearSummerMotion();if(gleam?.field||gleam?.rim)removeGleam();for(const node of popupClips.keys())cancel(node);stopLensMotion();schedule();},{signal,passive:true});
  window.addEventListener('scroll',()=>{clearTouchFeedback();clearPlannerContours();if(gleam?.field||gleam?.rim)removeGleam();cancelPopups();schedule();},{signal,passive:true});
  doc.addEventListener('scroll',event=>{clearTouchFeedback();clearPlannerContours();if(gleam?.field||gleam?.rim)removeGleam();for(const node of popupClips.keys())if(event.target===node||node.contains(event.target))cancel(node);},{signal,capture:true,passive:true});
  window.addEventListener('blur',()=>{clearTouchFeedback();clearPlannerContours();stopLensMotion();clearSummerMotion();cancelPopups();removeGleam();},{signal});
  for(const type of ['wheel','touchmove'])doc.addEventListener(type,()=>{clearTouchFeedback();clearPlannerContours();if(gleam?.card)removeGleam();},{signal,capture:true,passive:true});
  window.addEventListener('pagehide',()=>{clearSummerMotion();stopLabelWatch();removeSurfaces();cancelMotions();clearLenses();clearFinishes();removeGleam();stopSweep();},{signal});
  window.addEventListener('pageshow',schedule,{signal});
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden){clearTouchFeedback();if(gleam?.card)removeGleam();}schedule();},{signal});
  doc.addEventListener('change',captureSummer,{signal,capture:true});
  doc.addEventListener('change',event=>{
    const picker=event.target;
    if(gleam?.field&&gleam.node===picker)removeGleam();
    if(picker?.id==='appnotas-style'&&app.contains(picker)&&MODES.has(picker.value)){
      clearTouchFeedback();if(gleam?.card)removeGleam();choice=picker.value;try{localStorage.setItem(STYLE_KEY,choice);}catch{}
    }
    if(active||picker?.id==='appnotas-style')schedule();
  },{signal});
  apply();
  return {dispose(){disposed=true;controller.abort();observer.disconnect();toastObserver.disconnect();stopLabelWatch();if(frame)cancelAnimationFrame(frame);clearSummerMotion();removeSurfaces();cancelMotions();clearLenses();clearFinishes();removeGleam();stopSweep();session?.dispose();delete root.dataset.appnotasStyle;delete root.dataset.appnotasStyleChoice;delete root.dataset.appnotasOptics;}};
}
if(typeof document!=='undefined')mountAppNotasGlass();
