/* Visual-only opt-in for the private teacher PWA. No model or vault imports. */
import {createGlassSession} from './runtime.js';

export const STYLE_KEY='appnotas:appearance:glass-v1';
export const MODES=new Set(['classic','glass','auto']);
export function readStyle(storage){
  try{const value=storage?.getItem(STYLE_KEY);return MODES.has(value)?value:'classic';}
  catch{return 'classic';}
}
export function wantsGlass(choice,{reducedMotion=false,reducedTransparency=false,contrast=false,forcedColors=false}={}){
  return MODES.has(choice)&&choice!=='classic'&&!reducedTransparency&&!contrast&&!forcedColors&&(choice==='glass'||!reducedMotion);
}
// Capture roots are an explicit allowlist of navigation-only DOM. Never use
// document.body, the topbar, the workspace, a grade table or the student view.
export function safeSurfaces(shell){
  if(!shell||shell.classList.contains('student-focus'))return [];
  const surfaces=[];
  for(const [selector,buttonSelector] of [
    ['.tabs > .nav-primary','button.tab[aria-current="page"]'],
    ['.academic-quick-nav','button[data-academic-quick][aria-current="page"]']
  ]){
    const group=shell.querySelector(selector);
    if(!group||group.querySelector('input,select,textarea,img,video,canvas:not([data-schola-optics-canvas]),table,dialog,[contenteditable]'))continue;
    const buttons=group.querySelectorAll(buttonSelector);
    if(buttons.length===1&&buttons[0].parentElement===group){
      // A button is the optical host; its own fixed navigation group alone
      // supplies refraction/reflection. Geometry and native handlers stay intact.
      surfaces.push({host:buttons[0],captureRoot:group});
    }
  }
  return surfaces;
}

export function mountAppNotasGlass(doc=document){
  const root=doc.documentElement,app=doc.querySelector('#app'),modal=doc.querySelector('#modal');
  if(!app)return null;
  const controller=new AbortController(),signal=controller.signal;
  const motion=matchMedia('(prefers-reduced-motion: reduce)'),transparency=matchMedia('(prefers-reduced-transparency: reduce)'),contrast=matchMedia('(prefers-contrast: more)'),forced=matchMedia('(forced-colors: active)');
  let choice='classic';try{choice=readStyle(localStorage);}catch{}
  const palette={lightNeutral:'#f4f6fb',darkNeutral:'#222c3d',lightAccent:'#dbe7f8',darkAccent:'#324b6f',lightBorder:'#6a86a9',darkBorder:'#b1c9e8'};
  let session=null,queued=false,disposed=false;
  const records=new Map();
  function removeSurfaces(){
    session?.setEnabled(false);
    for(const release of records.values())release();
    records.clear();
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
      label.append(picker);
      panel.querySelector('#theme-select')?.closest('label')?.after(label);
    }
    picker.value=choice;
  }
  function apply(){
    if(disposed)return;
    const shell=app.querySelector(':scope > .shell');
    ensurePicker(shell);
    root.dataset.appnotasStyleChoice=choice;
    const blocked=!shell||shell.classList.contains('student-focus')||modal?.open||
      !!shell.querySelector('.header-tools[open],dialog[open]');
    const allowed=!blocked&&wantsGlass(choice,{reducedMotion:motion.matches,reducedTransparency:transparency.matches,contrast:contrast.matches,forcedColors:forced.matches});
    root.dataset.appnotasStyle=allowed?'glass':'classic';
    if(!allowed){removeSurfaces();root.dataset.appnotasOptics='classic';return;}
    const candidates=safeSurfaces(shell),next=new Set(candidates.map(x=>x.host));
    for(const [host,release] of records)if(!next.has(host)){release();records.delete(host);}
    if(!candidates.length){removeSurfaces();root.dataset.appnotasOptics='classic';return;}
    session??=createGlassSession({onStatus:status=>root.dataset.appnotasOptics=status});
    for(const {host,captureRoot} of candidates)if(!records.has(host)&&host.isConnected)
      records.set(host,session.register(host,'button',{captureRoot,palette,theme:()=>root.dataset.theme||'light'}));
    session.setEnabled(true);
  }
  function schedule(){if(!queued&&!disposed){queued=true;queueMicrotask(()=>{queued=false;apply();});}}
  const observer=new MutationObserver(schedule);
  observer.observe(app,{childList:true});
  if(modal)observer.observe(modal,{attributes:true,attributeFilter:['open']});
  // The app recreates the shell on navigation, so attach a single delegated
  // toggle listener; no observers over academic content or data bindings.
  doc.addEventListener('toggle',event=>{if(event.target.matches?.('.header-tools,dialog'))schedule();},{signal,capture:true});
  for(const query of [motion,transparency,contrast,forced])query.addEventListener('change',schedule,{signal});
  window.addEventListener('storage',event=>{if(event.key===STYLE_KEY){try{choice=readStyle(localStorage);}catch{choice='classic';}apply();}},{signal});
  doc.addEventListener('change',event=>{
    const picker=event.target;
    if(picker?.id!=='appnotas-style'||!app.contains(picker))return;
    if(MODES.has(picker.value)){choice=picker.value;try{localStorage.setItem(STYLE_KEY,choice);}catch{}}
    apply();
  },{signal});
  apply();
  return {dispose(){disposed=true;controller.abort();observer.disconnect();removeSurfaces();session?.dispose();delete root.dataset.appnotasStyle;delete root.dataset.appnotasStyleChoice;delete root.dataset.appnotasOptics;}};
}
if(typeof document!=='undefined')mountAppNotasGlass();
