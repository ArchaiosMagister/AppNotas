// Conservative classification: only documentation and literal opaque CSS colours
// can bypass the real-browser audit. Any unknown change runs the complete audit.
import {execFileSync} from 'node:child_process';
import {appendFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const FULL={mode:'full',suite:'all',reason:'Cambio funcional, estructural o no clasificado'};
const DOC={mode:'fast',suite:'none',reason:'Solo documentación'};
const PALETTE={mode:'fast',suite:'none',reason:'Solo colores CSS opacos y metadatos de caché'};
const SAFE_DOC=/^(?:README\.md|(?:app\/)?docs\/[^/]+(?:\/[^/]+)*\.md)$/;
const MANIFEST='app/MANIFEST_SHA256.txt';
const CSS='app/styles.css';
const CACHE_FILES=['app/app.js','app/sw.js'];
const ALLOWED=new Set([MANIFEST,CSS,...CACHE_FILES]);
// Keep declaration boundaries, property, whitespace and !important unchanged.
// Do not match alpha colours, selectors, arbitrary values, or CSS custom properties.
const COLOR=/(?<=[{;])(\s*(?:color|background(?:-color)?|border(?:-(?:top|right|bottom|left))?-color|outline-color|text-decoration-color|fill|stroke)\s*:\s*)#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?=\s*(?:!important\s*)?[;}])/g;
const normalizeColors=s=>s.replace(COLOR,'$1#COLOR');
const CACHE=/cuaderno-docente-static-v(\d+)-dev/g;
const cacheInfo=s=>{
  const matches=[...s.matchAll(CACHE)];
  if(matches.length!==1)return null;
  const version=Number(matches[0][1]);
  if(!Number.isSafeInteger(version))return null;
  return {version,normalized:s.replace(CACHE,'cuaderno-docente-static-vVERSION-dev')};
};

export function classifyChanges(paths,before,after){
  try{
    if(!Array.isArray(paths)||!paths.length)return FULL;
    const relevant=[...new Set(paths)].filter(p=>!SAFE_DOC.test(p));
    if(!relevant.length)return DOC;
    if(relevant.some(p=>!ALLOWED.has(p)))return FULL;
    if(!relevant.includes(CSS)){
      // An app documentation edit can legitimately update its source manifest.
      return relevant.length===1&&relevant[0]===MANIFEST&&paths.some(p=>p.startsWith('app/docs/')&&SAFE_DOC.test(p))?DOC:FULL;
    }
    const a=before(CSS),b=after(CSS);
    if(typeof a!=='string'||typeof b!=='string'||a===b||normalizeColors(a)!==normalizeColors(b))return FULL;
    const cacheChanged=CACHE_FILES.filter(p=>relevant.includes(p));
    if(cacheChanged.length){
      if(cacheChanged.length!==CACHE_FILES.length)return FULL;
      const pairs=CACHE_FILES.map(p=>[cacheInfo(before(p)),cacheInfo(after(p))]);
      if(pairs.some(([old,next])=>!old||!next||old.normalized!==next.normalized||next.version<=old.version))return FULL;
      if(pairs[0][0].version!==pairs[1][0].version||pairs[0][1].version!==pairs[1][1].version)return FULL;
    }
    return PALETTE;
  }catch{return FULL;}
}
export function manualScope(suite){
  return {mode:'full',suite:['all','header','mobile','redesign','dropbox'].includes(suite)?suite:'all',reason:'Auditoría solicitada manualmente'};
}
export function scopeForGit(base,git=(args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024})){
  try{
    if(!/^[a-f0-9]{40}$/i.test(base??''))return FULL;
    git(['merge-base','--is-ancestor',base,'HEAD']);
    const paths=git(['diff','--name-only','--no-renames','-z',base,'HEAD','--']).split('\0').filter(Boolean);
    return classifyChanges(paths,p=>git(['show',base+':'+p]),p=>git(['show','HEAD:'+p]));
  }catch{return FULL;}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const result=process.env.EVENT_NAME==='workflow_dispatch'?manualScope(process.env.MANUAL_SUITE):scopeForGit(process.env.BASE_SHA);
  console.log(JSON.stringify(result));
  if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,Object.entries(result).map(([k,v])=>k+'='+v+'\n').join(''));
  if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,'## Alcance de la auditoría\n\n**'+result.mode+'** — '+result.reason+'\n\nSuite: '+result.suite+'\n');
}
