const CACHE='appnotas-fq-static-v01311';
const ASSETS=['./','./index.html','./styles.css','./app.js','./manifest.webmanifest','./icons/icon.svg','./icons/icon-192.png','./icons/icon-512.png','./icons/icon-maskable-512.png','./icons/apple-touch-icon.png','./src/pwa-controls.js','./src/model.js','./src/cuaderno.js','./src/planner.js','./src/planner-ui.js','./src/evaluation-groups.js','./src/evaluation-ui.js','./src/evaluation-workspace.js','./src/notebook-evaluation-notice.js','./src/evaluation-closure.js','./src/evaluation-period-board.js','./src/evaluation-session-presentation.js','./src/student-link-ui.js','./src/extracurricular.js','./src/extracurricular-export.js','./src/extracurricular-ui.js','./src/timetable-export.js','./src/patio-rotation.js','./src/attitude-template.js','./src/rubric-xlsx.js','./vendor/jszip.min.js','./src/calculations.js','./src/statistics.js','./src/csv.js','./src/rubric-import.js','./src/rubric-ui.js','./src/history.js','./src/dropbox-conflict.js','./src/dropbox-config.js','./src/dropbox-onboarding.js','./src/dropbox-session.js','./src/period-preferences.js','./src/dropbox-controller.js','./src/dropbox-local.js','./src/dropbox-sync.js','./src/dropbox-oauth.js','./src/vault.js','./src/storage.js','./src/diagnostics.js','./src/curriculum-data.js','./src/official-competencies.js','./src/fq-navigation.js','./src/fq-parallel.js','./src/fq-parallel-ui.js','./src/fq-curriculum.js','./src/pdc-math-data.js','./data/curriculos/cg-2026.pdf','./data/curriculos/fisica-2026.pdf','./data/curriculos/fq1bach-2026.pdf','./data/curriculos/quimica-2026.pdf','./data/curriculos/fq-eso-2022.pdf','./data/curriculos/fq-eso-correccion.pdf','./data/curriculos/bio-2022.pdf','./data/curriculos/bio-2024.pdf','./data/curriculos/cg-2022.pdf','./data/curriculos/experimental-2022.pdf','./data/curriculos/fisica-2022.pdf','./data/curriculos/fq1bach-2022.pdf','./data/curriculos/matematicas-2022.pdf','./data/curriculos/matematicas-2024.pdf','./data/curriculos/pdc-2024.pdf','./data/curriculos/quimica-2022.pdf'];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)));
});
self.addEventListener('activate',event=>{
  event.waitUntil(Promise.all([caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('appnotas-fq-static-')&&k!==CACHE).map(k=>caches.delete(k)))),self.clients.claim()]));
});
/** Safari/WebKit rechaza respuestas de navegación con la marca redirect,
 * aunque Cloudflare haya seguido la redirección de /index.html a /.
 * Conservar exactamente el cuerpo, código y cabeceras, pero sin los metadatos
 * del redirect en la respuesta entregada por el service worker. */
function safeNavigationResponse(response,request){
  if(request.mode!=='navigate'||!response?.ok||!response.redirected)return response;
  const target=new URL(response.url);
  const scope=new URL(self.registration.scope);
  const home=new URL('./',scope);
  const index=new URL('index.html',scope);
  // Solo normalizar redirecciones del shell dentro del mismo origen y ámbito.
  if(target.origin!==scope.origin||![home.pathname,index.pathname].includes(target.pathname))return response;
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers:response.headers});
}
/** Cloudflare Pages canonicaliza /index.html a /. Una URL de inicio con
 * parámetros no debe impedir la reapertura del mismo shell sin conexión.
 * Solo se reutiliza el shell para las dos rutas exactas de la PWA. */
function isShellNavigation(req){
  if(req.mode!=='navigate')return false;
  const target=new URL(req.url),scope=new URL(self.registration.scope);
  return target.origin===scope.origin&&[new URL('./',scope).pathname,new URL('index.html',scope).pathname].includes(target.pathname);
}
/** Los visores PDF pueden pedir intervalos de bytes incluso sin red.
 * Responder a un rango simple a partir del PDF completo precargado; los
 * rangos múltiples, codificados o condicionales se sirven completos. */
async function cachedPdfResponse(response,req){
  const url=new URL(req.url),range=req.headers?.get('range');
  if(!range||!url.pathname.endsWith('.pdf')||response.status!==200||
    !/^application\/pdf(?:;|$)/i.test(response.headers.get('content-type')||'')||
    !['','identity'].includes((response.headers.get('content-encoding')||'').toLowerCase()))return response;
  const ifRange=req.headers.get('if-range');
  if(ifRange&&(/^W\//i.test(ifRange)||(ifRange!==response.headers.get('etag')&&ifRange!==response.headers.get('last-modified'))))return response;
  const match=/^bytes=(\d*)-(\d*)$/i.exec(range.trim());
  if(!match||(!match[1]&&!match[2]))return response;
  const startValue=match[1]===''?null:Number(match[1]),endValue=match[2]===''?null:Number(match[2]);
  if([startValue,endValue].some(v=>v!==null&&!Number.isSafeInteger(v)))return response;
  if(startValue!==null&&endValue!==null&&endValue<startValue)return response;
  const bytes=await response.arrayBuffer(),size=bytes.byteLength;
  const start=startValue===null?Math.max(0,size-endValue):startValue;
  const end=startValue===null||endValue===null?size-1:Math.min(size-1,endValue);
  const headers=new Headers(response.headers);
  headers.delete('content-encoding');headers.delete('content-range');headers.set('accept-ranges','bytes');
  if(start>=size||end<start){headers.set('content-range',`bytes */${size}`);headers.set('content-length','0');return new Response(null,{status:416,headers});}
  headers.set('content-range',`bytes ${start}-${end}/${size}`);headers.set('content-length',String(end-start+1));
  return new Response(bytes.slice(start,end+1),{status:206,headers});
}
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||new URL(req.url).origin!==self.location.origin)return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    const hit=await cache.match(req) || (isShellNavigation(req)?await cache.match('./'):null) ||
      (req.headers?.get('range')&&new URL(req.url).pathname.endsWith('.pdf')?await cache.match(req.url):null);
    if(hit)return cachedPdfResponse(safeNavigationResponse(hit,req),req);
    const response=await fetch(req);
    return safeNavigationResponse(response,req);
  })());
});

// No interrumpir una sesión de calificaciones: la activación exige decisión explícita.
self.addEventListener('message',event=>{
  if(event.data?.type==='SKIP_WAITING')self.skipWaiting();
});
