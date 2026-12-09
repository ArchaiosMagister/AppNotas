import {SEAT_ZONES,seatRules,assertSeatRules,setSeatPairRule,removeSeatPairRule,setSeatZoneRule,setAvoidRepeat,forgetSeatRuleStudent,seatAllocationFingerprint,proposeSeatAllocation,applySeatAllocation} from './seat-allocation.js';
// Plano de aula: datos opcionales del cuaderno cifrado, nunca notas.
export const SKINS=Object.freeze({
 romano:'Romano',griego:'Griego',egipcio:'Egipcio',espartano:'Espartano',medieval:'Medieval',
 vikingo:'Vikingo',renacentista:'Renacentista',futurista:'Futurista',contemporaneo:'Contemporáneo',neutro:'Neutro',
 pirata:'Pirata',mago:'Mago',robot:'Robot',mitologico:'Mitológico'
});
export const FURNITURE=Object.freeze({
 individual:['Pupitre individual',112,100,1],pareja:['Pareja',224,100,2],
 trio:['Trío',336,100,3],grupo:['Grupo de cuatro',224,200,4],
 puerta:['Puerta',96,32,0],ventana:['Ventana',128,32,0],
 pizarra:['Pizarra',224,32,0],mesa:['Mesa docente',160,72,0]
});
const HAIR=['corto','largo','rizado','recogido','trenzado','sin pelo'];
const CLOTHES=['neutra','masculina','femenina'];
const ACCESSORIES=['propio','ninguno','laurel','diadema','casco','gafas'];
const TONES=['#f0d7bd','#d2af8c','#bb8b63','#936344','#69432f'];
const HAIR_COLORS=['#292725','#594537','#a78045','#b36139','#b7b7b7'];
const BACKGROUNDS=['#e8e9eb','#ddebdc','#dce9f5','#f2e7d2','#e8dff0','#f1dcda'];
const WIDTH=960, HEIGHT=720, STEP=16;
const GARMENTS=['auto','#69854f','#577fa6','#ad4e3e','#81668f','#c99b45','#525961','#e1dac6'];
const dimensions=l=>[l.width??WIDTH,l.height??HEIGHT];
const validDimensions=(w,h)=>Number.isInteger(w)&&w>=480&&w<=1920&&w%STEP===0&&Number.isInteger(h)&&h>=480&&h<=1440&&h%STEP===0;
const owns=(o,k)=>Object.hasOwn(o,k);
const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const uid=()=>globalThis.crypto.randomUUID();
const check=(condition,message)=>{if(!condition)throw Error(message);};
const layoutFor=g=>g.classroom?.layouts.find(l=>l.id===g.classroom.activeId);
const groupFor=(doc,id)=>{const g=doc.groups.find(g=>g.id===id);check(g,'Grupo inexistente.');return g;};
export function defaultAvatar(subject){
 return {skin:/^Lat[ií]n/i.test(subject??'')?'romano':/^Griego/i.test(subject??'')?'griego':'neutro',hair:'corto',clothing:'neutra',accessory:'propio',tone:TONES[1],hairColor:HAIR_COLORS[1],background:BACKGROUNDS[0],garment:'auto'};
}
export function assertAvatar(a){
 check(a&&owns(SKINS,a.skin)&&HAIR.includes(a.hair)&&CLOTHES.includes(a.clothing)&&ACCESSORIES.includes(a.accessory)&&TONES.includes(a.tone)&&HAIR_COLORS.includes(a.hairColor)&&BACKGROUNDS.includes(a.background)&&GARMENTS.includes(a.garment??'auto'),'Avatar de aula inválido.');
}
const size=i=>{const [,w,h]=FURNITURE[i.type];return i.rotation%180?[h,w]:[w,h];};
const inRoom=(i,l)=>{const [w,h]=size(i),[width,height]=dimensions(l);return i.x>=0&&i.y>=0&&i.x+w<=width&&i.y+h<=height;};
const overlaps=(a,b)=>{const [aw,ah]=size(a),[bw,bh]=size(b);return a.x<b.x+bw&&a.x+aw>b.x&&a.y<b.y+bh&&a.y+ah>b.y;};
export function assertClassrooms(doc){
 if(doc.classroomTemplates!==undefined){
  const templates=doc.classroomTemplates;
  check(Array.isArray(templates)&&templates.length<=100&&new Set(templates.map(t=>t?.id)).size===templates.length,'Biblioteca de aulas inválida.');
  for(const t of templates){
   check(t&&Object.keys(t).length===5&&typeof t.id==='string'&&t.id&&typeof t.name==='string'&&t.name.trim()===t.name&&t.name.length>0&&t.name.length<=60&&validDimensions(t.width,t.height)&&Array.isArray(t.items)&&t.items.length<=100,'Plantilla de aula inválida.');
   for(const i of t.items)check(i&&Object.keys(i).length===4&&owns(FURNITURE,i.type)&&Number.isInteger(i.x)&&Number.isInteger(i.y)&&[0,90,180,270].includes(i.rotation)&&inRoom(i,t),'Mobiliario de plantilla inválido.');
   for(let a=0;a<t.items.length;a++)for(let b=a+1;b<t.items.length;b++)check(!overlaps(t.items[a],t.items[b]),'Mobiliario de plantilla solapado.');
  }
 }
 for(const s of doc.students){if(s.classroomAvatar!==undefined)assertAvatar(s.classroomAvatar);check(s.classroomAvatarLocked===undefined||typeof s.classroomAvatarLocked==='boolean','Bloqueo de avatar inválido.');}
 for(const g of doc.groups){
  assertSeatRules(doc,g);
  if(g.classroom===undefined)continue;
  const c=g.classroom;
  check(c&&Array.isArray(c.layouts)&&c.layouts.length>=1&&c.layouts.length<=25&&new Set(c.layouts.map(l=>l?.id)).size===c.layouts.length&&c.layouts.some(l=>l?.id===c.activeId),'Distribuciones de aula inválidas.');
  const members=new Set(doc.students.filter(s=>s.groupId===g.id).map(s=>s.id));
  for(const l of c.layouts){
   check(l&&typeof l.id==='string'&&l.id&&typeof l.name==='string'&&l.name.trim()===l.name&&l.name.length>0&&l.name.length<=60&&Array.isArray(l.items)&&l.items.length<=100,'Plano de aula inválido.');
   check(validDimensions(...dimensions(l)),'Dimensiones de aula inválidas.');
   const seen=new Set(),ids=new Set();
   for(const i of l.items){
    check(i&&typeof i.id==='string'&&i.id&&!ids.has(i.id)&&owns(FURNITURE,i.type)&&Number.isInteger(i.x)&&Number.isInteger(i.y)&&[0,90,180,270].includes(i.rotation)&&inRoom(i,l),'Elemento de aula inválido.');
    ids.add(i.id);
    const n=FURNITURE[i.type][3];
    check(Array.isArray(i.occupants)&&Array.isArray(i.locks)&&i.occupants.length===n&&i.locks.length===n&&i.locks.every(b=>typeof b==='boolean'),'Asientos inválidos.');
    i.occupants.forEach((s,k)=>{check(s===null&&!i.locks[k]||members.has(s)&&!seen.has(s),'Alumno duplicado o ajeno al grupo.');if(s!==null)seen.add(s);});
   }
   for(let a=0;a<l.items.length;a++)for(let b=a+1;b<l.items.length;b++)check(!overlaps(l.items[a],l.items[b]),'El mobiliario no puede solaparse.');
  }
 }
}
export function createClassroomLayout(doc,groupId,name='Habitual',copy=false){
 const g=groupFor(doc,groupId),label=String(name).trim();
 check(label.length>0&&label.length<=60,'Nombre de distribución inválido.');
 const old=layoutFor(g);
 const [width,height]=copy&&old?dimensions(old):[WIDTH,HEIGHT];
 const l={id:uid(),name:label,width,height,items:copy&&old?structuredClone(old.items):[]};
 if(!g.classroom)g.classroom={activeId:l.id,layouts:[l]};
 else {check(g.classroom.layouts.length<25,'Máximo de 25 distribuciones.');g.classroom.layouts.push(l);g.classroom.activeId=l.id;}
 return l;
}
export function chooseClassroomLayout(doc,gid,id){
 const g=groupFor(doc,gid);check(g.classroom?.layouts.some(l=>l.id===id),'Distribución inexistente.');g.classroom.activeId=id;
}
function currentLayout(doc,gid){const l=layoutFor(groupFor(doc,gid));check(l,'Crea una distribución primero.');return l;}
export function renameClassroomLayout(doc,gid,name){
 const l=currentLayout(doc,gid),label=String(name).trim();check(label&&label.length<=60,'Nombre de distribución inválido.');l.name=label;
}
export function deleteClassroomLayout(doc,gid){
 const g=groupFor(doc,gid),l=currentLayout(doc,gid);
 check(!l.items.some(i=>i.locks.some(Boolean)),'Desbloquea sus asientos antes de borrar la distribución.');
 g.classroom.layouts=g.classroom.layouts.filter(x=>x.id!==l.id);
 if(!g.classroom.layouts.length)delete g.classroom;else g.classroom.activeId=g.classroom.layouts[0].id;
}
/** Reuse only geometry: NEVER copy another group's pupils or locks. */
export function copyClassroomTemplate(doc,gid,sourceGroupId,sourceLayoutId,name){
 const source=groupFor(doc,sourceGroupId).classroom?.layouts.find(l=>l.id===sourceLayoutId);
 check(source,'Plantilla inexistente.');
 const target=createClassroomLayout(doc,gid,name);
 [target.width,target.height]=dimensions(source);
 target.items=source.items.map(i=>({...i,id:uid(),occupants:i.occupants.map(()=>null),locks:i.locks.map(()=>false)}));
 return target;
}
/** Biblioteca común: instantáneas de geometría, sin alumnado ni reglas. */
export function saveReusableClassroom(doc,gid,name){
 const l=currentLayout(doc,gid),label=String(name).trim(),templates=doc.classroomTemplates??[];
 check(label&&label.length<=60,'Nombre de aula inválido.');
 check(templates.length<100,'Máximo de 100 aulas reutilizables.');
 check(!templates.some(t=>t.name.toLocaleLowerCase('es')===label.toLocaleLowerCase('es')),'Ya existe un aula con ese nombre.');
 const [width,height]=dimensions(l),template={id:uid(),name:label,width,height,items:l.items.map(({type,x,y,rotation})=>({type,x,y,rotation}))};
 (doc.classroomTemplates??=[]).push(template);return template;
}
export function useReusableClassroom(doc,gid,id,name){
 const t=doc.classroomTemplates?.find(t=>t.id===id);check(t,'Aula reutilizable inexistente.');
 const l=createClassroomLayout(doc,gid,name);
 l.width=t.width;l.height=t.height;l.items=t.items.map(i=>({...i,id:uid(),occupants:Array(FURNITURE[i.type][3]).fill(null),locks:Array(FURNITURE[i.type][3]).fill(false)}));
 return l;
}
export function deleteReusableClassroom(doc,id){
 check(doc.classroomTemplates?.some(t=>t.id===id),'Aula reutilizable inexistente.');
 doc.classroomTemplates=doc.classroomTemplates.filter(t=>t.id!==id);
}
export function resizeClassroom(doc,gid,w,h){
 const l=currentLayout(doc,gid),width=Number(w),height=Number(h);check(validDimensions(width,height),'Dimensiones fuera del intervalo o de la cuadrícula.');
 check(l.items.every(i=>inRoom(i,{width,height})),'El mobiliario no cabe en las nuevas dimensiones.');
 Object.assign(l,{width,height});
}
function insertFurniture(l,i){
 const [width,height]=dimensions(l);
 check(l.items.length<100,'Máximo de 100 elementos.');
 for(let y=0;y<height;y+=STEP)for(let x=0;x<width;x+=STEP){
  i.x=x;i.y=y;
  if(inRoom(i,l)&&!l.items.some(o=>overlaps(o,i))){l.items.push(i);return i;}
 }
 throw Error('No hay espacio libre para ese elemento.');
}
export function duplicateFurniture(doc,gid,id){
 const l=currentLayout(doc,gid),i=l.items.find(x=>x.id===id);check(i,'Elemento inexistente.');
 return insertFurniture(l,{...i,id:uid(),occupants:i.occupants.map(()=>null),locks:i.locks.map(()=>false)});
}
export function addFurniture(doc,gid,type){
 check(owns(FURNITURE,type),'Mobiliario desconocido.');
 const l=currentLayout(doc,gid),n=FURNITURE[type][3];
 return insertFurniture(l,{id:uid(),type,x:0,y:0,rotation:0,occupants:Array(n).fill(null),locks:Array(n).fill(false)});
}
export function moveFurniture(doc,gid,id,x,y,rotate=false){
 const l=currentLayout(doc,gid),i=l.items.find(o=>o.id===id);check(i,'Elemento inexistente.');
 const next={...i,x:Math.round(x/STEP)*STEP,y:Math.round(y/STEP)*STEP,rotation:rotate?(i.rotation+90)%360:i.rotation};
 check(inRoom(next,l)&&!l.items.some(o=>o.id!==id&&overlaps(o,next)),'No cabe en esa posición.');
 Object.assign(i,next);
}
export function removeFurniture(doc,gid,id){
 const l=currentLayout(doc,gid),i=l.items.find(o=>o.id===id);
 check(i&&!i.locks.some(Boolean),'Desbloquea sus asientos antes de eliminar el elemento.');
 l.items=l.items.filter(o=>o.id!==id);
}
export function forgetClassroomStudent(doc,id){
 forgetSeatRuleStudent(doc,id);
 for(const g of doc.groups)for(const l of g.classroom?.layouts??[])for(const i of l.items)i.occupants.forEach((s,k)=>{if(s===id){i.occupants[k]=null;i.locks[k]=false;}});
}
function getSeat(l,id,index){
 const i=l.items.find(o=>o.id===id);
 check(i&&Number.isInteger(index)&&index>=0&&index<i.occupants.length,'Asiento inexistente.');
 return i;
}
export function assignSeat(doc,gid,id,index,studentId){
 const l=currentLayout(doc,gid),target=getSeat(l,id,index),old=target.occupants[index];
 check(!target.locks[index],'Asiento bloqueado.');
 check(studentId===null||doc.students.some(s=>s.id===studentId&&s.groupId===gid),'Alumno ajeno al grupo.');
 if(old===studentId)return;
 if(studentId!==null)for(const i of l.items){
  const k=i.occupants.indexOf(studentId);
  if(k>=0){check(!i.locks[k],'El alumno tiene un asiento bloqueado.');i.occupants[k]=old;target.occupants[index]=studentId;return;}
 }
 target.occupants[index]=studentId;
}
export function toggleSeatLock(doc,gid,id,index){
 const i=getSeat(currentLayout(doc,gid),id,index);check(i.occupants[index]!==null,'Solo se puede bloquear un asiento ocupado.');i.locks[index]=!i.locks[index];
}
export function randomizeSeats(doc,gid,random=Math.random){
 const proposal=proposeSeatAllocation(doc,gid,random);
 applySeatAllocation(doc,gid,proposal);return proposal;
}
export function avatarForStudent(doc,g,s){
 const linked=s?.personId?doc.students.find(other=>other.personId===s.personId&&other.classroomAvatar):null;
 return s?.classroomAvatar??linked?.classroomAvatar??defaultAvatar(g.subject);
}
export function isAvatarLocked(doc,s){return Boolean(s&&(s.classroomAvatarLocked||s.personId&&doc.students.some(o=>o.personId===s.personId&&o.classroomAvatarLocked)));}
export function setAvatarLock(doc,gid,studentId,locked){
 const s=doc.students.find(s=>s.id===studentId&&s.groupId===gid);check(s,'Alumno inexistente.');
 for(const o of doc.students)if(o.id===s.id||(s.personId&&o.personId===s.personId))o.classroomAvatarLocked=Boolean(locked);
}
export function setGroupAvatarSkin(doc,gid,skin){
 check(owns(SKINS,skin),'Estilo desconocido.');
 const group=groupFor(doc,gid);
 for(const s of doc.students.filter(s=>s.groupId===gid&&!isAvatarLocked(doc,s)))setClassroomAvatar(doc,gid,s.id,{...avatarForStudent(doc,group,s),skin});
}
export function randomizeGroupAvatars(doc,gid,random=Math.random){
 const skins=Object.keys(SKINS).filter(s=>s!=='neutro');
 const group=groupFor(doc,gid);
 for(const s of doc.students.filter(s=>s.groupId===gid&&!isAvatarLocked(doc,s)))setClassroomAvatar(doc,gid,s.id,{...avatarForStudent(doc,group,s),skin:skins[Math.floor(random()*skins.length)],accessory:'propio'});
}
export function setClassroomAvatar(doc,gid,studentId,avatar){
 assertAvatar(avatar);
 const s=doc.students.find(s=>s.id===studentId&&s.groupId===gid);
 check(s,'Alumno inexistente.');
 for(const other of doc.students)if(other.id===s.id||(s.personId&&other.personId===s.personId))other.classroomAvatar={...avatar};
}
const COLORS={romano:'#69854f',griego:'#577fa6',egipcio:'#c99b45',espartano:'#ad4e3e',medieval:'#81668f',vikingo:'#796958',renacentista:'#824b55',futurista:'#6c94b2',contemporaneo:'#6c7781',neutro:'#8e969c',pirata:'#713f4a',mago:'#625b97',robot:'#72969c',mitologico:'#be995d'};
export function avatarSvg(avatar){
 const a=avatar;assertAvatar(a);
 const c=a.garment&&a.garment!=='auto'?a.garment:COLORS[a.skin],h=a.hairColor,t=a.tone;
 if(a.skin==='neutro')return '<svg viewBox="0 0 72 72" width="72" height="72" aria-hidden="true"><circle cx="36" cy="36" r="34" fill="'+a.background+'"/><circle cx="36" cy="25" r="13" fill="#8e969c"/><path d="M9 65Q9 43 36 43Q63 43 63 65Z" fill="#8e969c"/></svg>';
 const back=a.hair==='largo'||a.hair==='trenzado'?'<path d="M20 30Q15 6 36 7Q57 6 52 30L55 52H17Z" fill="'+h+'"/>':a.hair==='recogido'?'<circle cx="49" cy="12" r="8" fill="'+h+'"/>':'';
 const hair=a.hair==='sin pelo'?'':a.hair==='rizado'?[-10,-5,0,5,10].map(d=>'<circle cx="'+(36+d)+'" cy="'+(15+Math.abs(d)*.24)+'" r="5.6" fill="'+h+'"/>').join(''):'<path d="M23 27Q18 7 36 8Q54 7 49 27Q41 17 35 18Q29 23 23 27" fill="'+h+'"/>';
 const braids=a.hair==='trenzado'?[23,49].map(x=>[30,35,40,45].map(y=>'<ellipse cx="'+x+'" cy="'+y+'" rx="3" ry="3.6" fill="'+h+'"/>').join('')).join(''):'';
 const clothing=a.clothing==='femenina'?'<path d="M13 51L28 43L36 54L44 43L59 51L62 66H10Z" fill="'+c+'"/>':a.clothing==='masculina'?'<path d="M17 49L29 43L53 66H40Z" fill="'+c+'"/>':'<path d="M23 47L36 54L49 47L56 66H16Z" fill="'+c+'"/>';
 const historic={egipcio:'<path d="M18 18Q36 3 54 18L59 41H48L49 24H23L24 41H13Z" fill="#c99b45" stroke="#386c92" stroke-width="2"/><path d="M19 48Q36 64 53 48" fill="none" stroke="#386c92" stroke-width="5"/>',medieval:'<path d="M17 27Q12 10 36 3Q60 10 55 27L50 40L46 19Q36 11 26 19L22 40Z" fill="#81668f"/>',vikingo:'<path d="M12 52L24 43L36 50L48 43L60 52L51 58L36 54L21 58Z" fill="#796958"/>',renacentista:'<ellipse cx="36" cy="12" rx="19" ry="7" fill="#824b55"/><path d="M45 10Q58 0 55 2L47 14Z" fill="#d4bd85"/>',futurista:'<rect x="18" y="5" width="36" height="38" rx="14" fill="#cddbe6" stroke="#6c94b2" stroke-width="2"/><rect x="23" y="12" width="26" height="24" rx="9" fill="#517a98"/>',griego:'<circle cx="19" cy="48" r="2.8" fill="#bb9d50"/><path d="M15 50L47 66H55L25 44Z" fill="#577fa6"/>',romano:'<path d="M16 50L45 66H55L27 44Z" fill="#69854f"/>',espartano:'<path d="M10 55L24 44L36 66H8Z" fill="#ad4e3e"/>',contemporaneo:'',neutro:'',
 pirata:'<path d="M12 19L23 5L36 12L49 5L60 19Q36 27 12 19Z" fill="#53424b" stroke="#ad8b58" stroke-width="1.5"/><path d="M23 31L49 22" stroke="#53424b" stroke-width="1.7"/><rect x="37" y="23" width="13" height="9" rx="4" fill="#53424b"/>',
 mago:'<path d="M13 21L29 16L42 0L47 18L60 21Q36 29 13 21Z" fill="#625b97" stroke="#d3bc79" stroke-width="1.5"/><path d="M27 16L46 19" stroke="#d3bc79" stroke-width="2"/>',
 robot:'<rect x="17" y="8" width="38" height="37" rx="10" fill="#c6d6d6" stroke="#72969c" stroke-width="2"/><path d="M36 8V3" stroke="#72969c" stroke-width="3"/><circle cx="36" cy="3" r="3" fill="#ad8b58"/><rect x="22" y="21" width="28" height="12" rx="4" fill="#455b61"/><circle cx="30" cy="27" r="2" fill="#d0e8e8"/><circle cx="42" cy="27" r="2" fill="#d0e8e8"/>',
 mitologico:'<path d="M22 18Q13 11 8 3Q10 19 23 25M50 18Q59 11 64 3Q62 19 49 25" fill="#e0d1ad" stroke="#a88a53" stroke-width="1.5"/><path d="M22 21Q36 11 50 21" fill="none" stroke="#be995d" stroke-width="3"/>'};
 const extra=a.accessory==='propio'?({romano:'laurel',griego:'diadema',espartano:'casco'}[a.skin]??'ninguno'):a.accessory;
 const accessory=extra==='laurel'?[-1,1].map(s=>[0,1,2].map(j=>'<ellipse cx="'+(36+s*(15-j*4))+'" cy="'+(23-j*5)+'" rx="2.5" ry="4.3" transform="rotate('+(s*(35+j*8))+' '+(36+s*(15-j*4))+' '+(23-j*5)+')" fill="#68894c"/>').join('')).join(''):extra==='diadema'?'<path d="M22 22Q36 12 50 22" fill="none" stroke="#b19a61" stroke-width="2.5"/>':extra==='casco'?'<path d="M18 25V16Q18 3 36 3Q54 3 54 16V25L45 22L40 39H32L27 22Z" fill="#b28b4d" stroke="#87642d"/><path d="M28 5Q28 -2 41 0L45 7Z" fill="#ad4e3e"/>':extra==='gafas'?'<g stroke="#424242" stroke-width="1.5" fill="none"><rect x="23" y="25" width="10" height="7" rx="2"/><rect x="39" y="25" width="10" height="7" rx="2"/><path d="M33 28H39"/></g>':'';
 return '<svg viewBox="0 0 72 72" width="72" height="72" aria-hidden="true"><circle cx="36" cy="36" r="34" fill="'+a.background+'"/>'+back+'<path d="M8 66Q9 48 28 43H44Q63 48 64 66Z" fill="#e1dac6"/>'+clothing+'<rect x="31" y="35" width="10" height="11" rx="3" fill="'+t+'"/><ellipse cx="36" cy="27" rx="13" ry="16" fill="'+t+'"/>'+hair+braids+historic[a.skin]+accessory+'</svg>';
}
const options=(values,current)=>values.map(([k,v])=>'<option value="'+esc(k)+'"'+(k===current?' selected':'')+'>'+esc(v)+'</option>').join('');
const button=(action,label,more='')=>'<button type="button" class="btn small" data-room-action="'+action+'" '+more+'>'+esc(label)+'</button>';
function uiState(state){
 if(!state.classroomUI||state.classroomUI.book!==state.doc.id||state.classroomUI.group!==state.groupId)state.classroomUI={book:state.doc.id,group:state.groupId,mode:'view',student:null,item:null,seat:null,intent:null,layoutId:null,seatMessage:'',assigning:false,display:'avatars',projecting:false,avatarOpen:false,zoom:100,rulesOpen:false,seatProposal:null};
 return state.classroomUI;
}
// Keep furniture selection separate from a pending seat assignment.
function resetSeatSelection(u){u.student=null;u.item=null;u.seat=null;u.intent=null;u.seatMessage='';}
function selectedSeat(l,u){
 const item=l?.items.find(i=>i.id===u.item);
 return item&&Number.isInteger(u.seat)&&u.seat>=0&&u.seat<item.occupants.length?{id:item.id,k:u.seat,sid:item.occupants[u.seat]}:null;
}
export function classroomSeatGesture(u,layout,gesture){
 if(u.assigning)return null;
 const target=selectedSeat(layout,u);
 if(gesture.kind==='pupil'){
  const sid=gesture.sid;
  // A pupil selection enters the seating mode from any teacher mode.
  if((u.mode==='seats'&&u.intent==='seat'||u.mode==='edit')&&target)return {student:sid,id:target.id,k:target.k};
  if(u.mode==='seats'&&u.intent==='student'&&u.student===sid){resetSeatSelection(u);return null;}
  u.mode='seats';resetSeatSelection(u);u.student=sid;u.intent='student';return null;
 }
 if(gesture.kind!=='seat')return null;
 const {id,k}=gesture,item=layout?.items.find(i=>i.id===id);
 if(!item||!Number.isInteger(k)||k<0||k>=item.occupants.length)return null;
 const sid=item.occupants[k];
 if(u.mode==='edit'){u.item=id;u.seat=k;u.intent=null;return null;}
 if(u.mode==='view'&&sid)return {profile:sid};
 u.mode='seats';
 if(u.intent==='student'&&u.student)return {student:u.student,id,k};
 if(u.intent==='seat'&&target?.sid&&(target.id!==id||target.k!==k))return {student:target.sid,id,k};
 if(u.intent==='seat'&&target?.id===id&&target.k===k){resetSeatSelection(u);return null;}
 resetSeatSelection(u);u.item=id;u.seat=k;u.intent='seat';u.student=sid;return null;
}
export function isClassroomProjection(state){return state.tab==='aula'&&state.classroomUI?.projecting===true;}
function rulesMarkup(g,students,u){
 const rules=seatRules(g),names=new Map(students.map(s=>[s.id,s.name])),pupils=[['','Seleccionar alumno'],...students.map(s=>[s.id,s.name])];
 const count=rules.pairs.length+rules.zones.length+(rules.avoidRepeat?1:0);
 const pairs=rules.pairs.map(p=>'<li><span><strong>'+esc(names.get(p.a))+' · '+esc(names.get(p.b))+'</strong><small>'+(p.kind==='together'?'Juntos':'Separados')+'</small></span>'+button('remove-pair','Quitar','data-room-pair="'+esc(JSON.stringify([p.a,p.b]))+'" aria-label="Quitar regla de '+esc(names.get(p.a))+' y '+esc(names.get(p.b))+'"')+'</li>').join('');
 const zones=rules.zones.map(z=>'<li><span><strong>'+esc(names.get(z.studentId))+'</strong><small>'+esc(SEAT_ZONES[z.zone])+'</small></span>'+button('remove-zone','Quitar','data-room-zone-student="'+esc(z.studentId)+'"')+'</li>').join('');
 return '<details class="room-rules"'+(u.rulesOpen?' open':'')+'><summary>Reglas del reparto'+(count?' · '+count:'')+'</summary><div class="room-rules-body"><h3>Parejas y grupos</h3><div class="room-rule-controls"><label>Alumno 1<select data-room-pair-a>'+options(pupils,'')+'</select></label><label>Alumno 2<select data-room-pair-b>'+options(pupils,'')+'</select></label><label>Regla<select data-room-pair-kind>'+options([['together','Deben ir juntos'],['apart','No pueden ir juntos']],'apart')+'</select></label>'+button('add-pair','Añadir regla',students.length<2?'disabled':'')+'</div><small>Juntos: mismo pupitre, pareja, trío o grupo de cuatro. Separados: mobiliario distinto. Las uniones encadenadas forman un grupo.</small>'+(pairs?'<ul class="room-rule-list">'+pairs+'</ul>':'')+'<h3>Ubicación</h3><div class="room-rule-controls"><label>Alumno<select data-room-zone-student>'+options(pupils,'')+'</select></label><label>Zona<select data-room-zone>'+options(Object.entries(SEAT_ZONES),'front')+'</select></label>'+button('set-zone','Añadir / cambiar',students.length?'':'disabled')+'</div><small>Primer o último tercio de pupitres según la distancia a la pizarra; sin pizarra, respecto al borde superior.</small>'+(zones?'<ul class="room-rule-list">'+zones+'</ul>':'')+'<label class="room-rule-repeat"><input type="checkbox" data-room-avoid-repeat'+(rules.avoidRepeat?' checked':'')+'/> Intentar no repetir compañeros del reparto actual</label><small>Asientos fijos, parejas y ubicación son reglas obligatorias. Evitar repeticiones es una preferencia.</small></div></details>';
}
function seatLabel(name){
 const words=String(name).trim().split(/\s+/),lines=[''];
 for(const word of words){const k=lines.length-1;if(!lines[k])lines[k]=word;else if((lines[k]+' '+word).length<=16)lines[k]+=' '+word;else if(lines.length<2)lines.push(word);else{lines[k]+=' '+word;break;}}
 return lines.map(line=>line.length>17?line.slice(0,16)+'…':line);
}
function planMarkup(doc,g,l,students,u){
 const [width,height]=dimensions(l);
 const byId=new Map(students.map(s=>[s.id,s]));
 const items=l.items.map(i=>{
  const [label,w,h,n]=FURNITURE[i.type],transform='translate('+i.x+' '+i.y+') '+({0:'',90:'translate('+h+' 0) rotate(90)',180:'translate('+w+' '+h+') rotate(180)',270:'translate(0 '+w+') rotate(270)'}[i.rotation]);
  const attrs=' data-room-item="'+esc(i.id)+'" tabindex="0" role="button" aria-label="'+esc(label)+'"';
  const selected=!u.projecting&&u.mode==='edit'&&u.item===i.id?' room-selected':'';
  if(!n)return '<g transform="'+transform+'"'+attrs+' class="room-object'+selected+'"><rect width="'+w+'" height="'+h+'" rx="6"/><text x="'+w/2+'" y="'+(h/2+5)+'" text-anchor="middle">'+esc(label)+'</text></g>';
  const seats=i.occupants.map((sid,k)=>{
   const s=byId.get(sid),x=k% (i.type==='grupo'?2:n)*112,y=i.type==='grupo'?Math.floor(k/2)*100:0;
   const name=s?.name??'Libre',lines=seatLabel(name);
   const upright=i.rotation?' transform="rotate('+(-i.rotation)+' 56 50)"':'';
   const a=avatarForStudent(doc,g,s);
   const inner=u.display==='names'||!s?'': '<g transform="translate(30 3) scale(.72)">'+avatarSvg(u.display==='neutral'?defaultAvatar(''):a)+'</g>';
   const label='<text class="room-name" x="56" y="'+(inner?(lines.length>1?65:76):(lines.length>1?44:50))+'" text-anchor="middle">'+lines.map((line,k)=>'<tspan x="56" dy="'+(k?13:0)+'"'+(line.length>=15?' textLength="92" lengthAdjust="spacingAndGlyphs"':'')+'>'+esc(line)+'</tspan>').join('')+'</text>';
   return '<g transform="translate('+x+' '+y+')" data-room-item="'+esc(i.id)+'" data-room-seat="'+k+'" tabindex="0" role="button" aria-label="'+esc(name+(i.locks[k]&&!u.projecting?' · bloqueado':''))+'" class="room-seat'+(!u.projecting&&u.item===i.id&&u.seat===k?' room-selected':'')+'"><title>'+esc(name)+'</title><rect class="room-seat-hit" width="112" height="100" fill="transparent" pointer-events="all"/><rect x="2" y="2" width="108" height="96" rx="8"/><g class="room-seat-art"'+upright+'>'+inner+label+(i.locks[k]&&!u.projecting?'<text x="56" y="90" text-anchor="middle">🔒</text>':'')+'</g></g>';
  }).join('');
  return '<g transform="'+transform+'" data-room-item="'+esc(i.id)+'" class="room-desk'+selected+'">'+seats+'</g>';
 }).join('');
 return '<div class="room-scroll"><svg data-room-plan class="room-plan" data-room-edit="'+(u.mode==='edit')+'" data-room-zoom="'+(u.projecting?100:(u.zoom??100))+'" viewBox="0 0 '+width+' '+height+'" xmlns="http://www.w3.org/2000/svg" aria-label="Plano del aula"><defs><pattern id="room-grid" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0H0V16" class="room-grid-line" fill="none"/></pattern></defs><rect width="'+width+'" height="'+height+'" class="room-floor"/><rect width="'+width+'" height="'+height+'" fill="url(#room-grid)"/>'+items+'</svg></div>';
}
export function renderClassroom(doc,state){
 const g=doc.groups.find(group=>group.id===state.groupId);
 // If a remote revision removes the selected group/layout during projection,
 // never reveal the teacher shell or switch silently to another group.
 if(isClassroomProjection(state)&&(!g||state.classroomUI.book!==doc.id||state.classroomUI.group!==g.id||!layoutFor(g)))return '<main class="room-projection classroom"><h2>Plano no disponible</h2>'+button('exit-projection','Salir de proyección')+'</main>';
 check(g,'Grupo inexistente.');
 const u=uiState(state),l=layoutFor(g),students=doc.students.filter(s=>s.groupId===g.id);
 if(!u.projecting&&u.layoutId!==(l?.id??null)){
  u.layoutId=l?.id??null;resetSeatSelection(u);u.seatProposal=null;
  const seats=l?.items.flatMap(i=>i.occupants)??[];
  u.mode=!seats.length?'edit':seats.filter(Boolean).length<students.length?'seats':'view';
 }
 if(!u.projecting&&!u.assigning){
  if(u.student&&!students.some(s=>s.id===u.student))resetSeatSelection(u);
  if(u.item&&!l?.items.some(i=>i.id===u.item))resetSeatSelection(u);
 }
 const templates=doc.groups.flatMap(group=>(group.classroom?.layouts??[]).map(layout=>[JSON.stringify([group.id,layout.id]),group.subject+' · '+group.name+' · '+layout.name]));
 const existingTemplateControl=templates.length?'<details class="room-template"><summary>Reutilizar otro plano</summary><label>Plantilla <select data-room-template>'+options(templates,'')+'</select></label>'+button('template','Copiar mobiliario')+'</details>':'';
 const library=doc.classroomTemplates??[];
 const reusable=library.length?'<details class="room-template"><summary>Aulas reutilizables · '+library.length+'</summary><div class="room-toolbar"><label>Aula <select data-room-library>'+options(library.map(t=>[t.id,t.name]),'')+'</select></label>'+button('use-library','Usar aula')+button('delete-library','Eliminar de biblioteca')+'</div></details>':'';
 const templateControl=reusable+existingTemplateControl;
 if(!l)u.seatProposal=null;
 if(!l)return '<section class="panel panel-pad classroom"><h2>Plano del aula</h2><p class="hint">Crea la primera distribución de este grupo.</p>'+button('new','Crear distribución')+templateControl+'</section>';
 if(u.projecting)return '<main class="room-projection classroom"><header class="room-projection-header"><div><h2>'+esc(g.name)+'</h2><small>'+esc(l.name)+'</small></div><div class="room-toolbar">'+button('print','Imprimir / PDF')+button('exit-projection','Salir de proyección')+'</div></header>'+planMarkup(doc,g,l,students,u)+'</main>';
 if(u.seatProposal){
  if(u.seatProposal.fingerprint!==seatAllocationFingerprint(doc,g.id))u.seatProposal=null;
  else{
   const proposed=new Map(u.seatProposal.assignments.map(a=>[a.id,a.occupants]));
   const preview={...l,items:l.items.map(i=>({...i,occupants:proposed.get(i.id)??i.occupants}))};
   const repeat=u.seatProposal.avoidRepeat?'<small>'+u.seatProposal.repeatCount+' combinaciones de compañeros repetidas (preferencia no obligatoria).</small>':'';
   return '<section class="panel panel-pad classroom room-allocation-preview"><h2>Propuesta de reparto</h2><div class="room-toolbar">'+button('apply-allocation','Aplicar reparto')+button('new-allocation','Otro reparto')+button('cancel-allocation','Cancelar')+'</div><p class="hint">No se ha guardado ningún cambio. Se cumplen todas las reglas obligatorias.</p>'+repeat+planMarkup(doc,g,preview,students,{...u,mode:'view',item:null,seat:null})+'</section>';
  }
 }
 const seated=new Set(l.items.flatMap(i=>i.occupants).filter(Boolean));
 const student=students.find(s=>s.id===u.student),item=l.items.find(i=>i.id===u.item);
 const a=avatarForStudent(doc,g,student);
 const selected=selectedSeat(l,u);
 const targetName=students.find(s=>s.id===selected?.sid)?.name;
 const seatHint=u.assigning?'Guardando asiento…':u.seatMessage||(
  u.intent==='student'&&student?student.name+' · toca un asiento del plano':
  u.intent==='seat'&&selected?(targetName?'Asiento de '+targetName+' · elige un alumno u otro asiento':'Asiento libre seleccionado · elige un alumno'):
  'Toca un alumno y un asiento, en cualquier orden.');
 const seatStatus='<div class="room-seat-status" role="status" aria-live="polite"><span>'+esc(seatHint)+'</span>'+(u.intent&&!u.assigning?button('cancel-selection','Cancelar selección'):'')+'</div>';
 const [width,height]=dimensions(l);
 const controls='<div class="room-toolbar"><label>Distribución <select data-room-layout>'+options(g.classroom.layouts.map(l=>[l.id,l.name]),l.id)+'</select></label>'+button('new','Nueva')+button('copy','Duplicar')+button('project','Proyectar / imprimir')+'<label>Mostrar <select data-room-display>'+options([['avatars','Avatares'],['neutral','Neutros'],['names','Solo nombres']],u.display)+'</select></label><div class="room-zoom" role="group" aria-label="Zoom del plano">'+button('zoom-out','−','aria-label="Reducir zoom" '+((u.zoom??100)<=75?'disabled':''))+'<span>'+ (u.zoom??100)+' %</span>'+button('zoom-in','+','aria-label="Aumentar zoom" '+((u.zoom??100)>=200?'disabled':''))+'</div></div>';
 const modes='<div class="room-toolbar" role="group" aria-label="Modo del aula">'+[['view','Vista de aula'],['seats','Sentar alumnos'],['edit','Editar aula']].map(([k,v])=>button('mode',v,'data-room-mode="'+k+'" aria-pressed="'+(u.mode===k)+'"')).join('')+'</div>';
 const tools=u.mode==='edit'?'<div class="room-toolbar"><label>Mobiliario <select data-room-furniture>'+options(Object.entries(FURNITURE).map(([k,v])=>[k,v[0]]),'pareja')+'</select></label>'+button('add','Añadir')+button('rotate','Girar',item?'':'disabled')+button('duplicate-item','Duplicar',item?'':'disabled')+button('remove','Eliminar',item?'':'disabled')+'<small>Selecciona un objeto y toca un punto libre para moverlo; también puedes arrastrarlo.</small></div><details class="room-layout-tools"><summary>Opciones del plano</summary><div class="room-toolbar"><label>Ancho <input type="number" data-room-width min="480" max="1920" step="16" value="'+width+'"/></label><label>Alto <input type="number" data-room-height min="480" max="1440" step="16" value="'+height+'"/></label>'+button('resize','Ajustar')+button('rename','Renombrar')+button('save-library','Guardar aula reutilizable')+button('delete-layout','Eliminar distribución')+'</div>'+templateControl+'</details>':u.mode==='seats'?'<div class="room-toolbar">'+button('random','Distribuir al azar',students.length?'':'disabled')+button('clear','Liberar asiento',selected?.sid&&!u.assigning&&!item.locks[u.seat]?'':'disabled')+button('lock',item&&u.seat!==null&&item.locks[u.seat]?'Quitar asiento fijo':'Fijar asiento',selected?.sid&&!u.assigning?'':'disabled')+'</div>'+seatStatus+rulesMarkup(g,students,u):'';
 const directory='<aside class="room-students"><h3>Alumnos · '+seated.size+'/'+students.length+'</h3><div class="room-roster">'+students.map(s=>'<button type="button" class="btn small" data-room-student="'+esc(s.id)+'" aria-pressed="'+(s.id===u.student)+'" draggable="'+(!u.assigning)+'">'+esc(s.name)+(seated.has(s.id)?' ✓':'')+'</button>').join('')+'</div><details class="room-avatar-bulk"><summary>Estilo del grupo</summary><label>Estilo <select data-room-bulk-skin>'+options(Object.entries(SKINS),defaultAvatar(g.subject).skin)+'</select></label>'+button('bulk-skin','Aplicar estilo')+button('random-skins','Estilos al azar')+'</details>'+(!student?'': '<details class="room-avatar-editor"'+(u.avatarOpen?' open':'')+'><summary>Personalizar avatar</summary><div class="room-avatar-preview">'+avatarSvg(a)+'</div><form data-room-avatar><label>Estilo <select name="skin">'+options(Object.entries(SKINS),a.skin)+'</select></label><label>Vestimenta <select name="clothing">'+options(CLOTHES.map(v=>[v,v]),a.clothing)+'</select></label><label>Peinado <select name="hair">'+options(HAIR.map(v=>[v,v]),a.hair)+'</select></label><label>Complemento <select name="accessory">'+options(ACCESSORIES.map(v=>[v,v]),a.accessory)+'</select></label><label>Tono de piel <select name="tone">'+options(TONES.map((v,i)=>[v,'Tono '+(i+1)]),a.tone)+'</select></label><label>Color de pelo <select name="hairColor">'+options(HAIR_COLORS.map((v,i)=>[v,['Negro','Castaño','Rubio','Pelirrojo','Gris'][i]]),a.hairColor)+'</select></label><label>Fondo <select name="background">'+options(BACKGROUNDS.map((v,i)=>[v,['Gris','Verde','Azul','Arena','Violeta','Rosa'][i]]),a.background)+'</select></label><label>Color de ropa <select name="garment">'+options(GARMENTS.map((v,i)=>[v,['Del estilo','Verde','Azul','Rojo','Violeta','Dorado','Gris','Marfil'][i]]),a.garment??'auto')+'</select></label><div class="room-avatar-actions">'+button('random-avatar','Otro avatar')+'<button type="submit" class="btn primary small">Guardar avatar</button></div></form><label class="room-avatar-lock"><input type="checkbox" data-room-avatar-lock'+(isAvatarLocked(doc,student)?' checked':'')+'/> Proteger de cambios masivos</label>'+(student.personId?'<small>Avatar compartido con las fichas vinculadas de este alumno.</small>':'')+'</details>'+button('profile','Abrir ficha'))+'</aside>';
 return '<section class="panel panel-pad classroom"><h2>Plano del aula</h2>'+controls+modes +tools+'<div class="room-workspace" data-room-workspace-mode="'+u.mode+'">'+planMarkup(doc,g,l,students,u)+directory+'</div></section>';
}
export function bindClassroom({root,state,commit,render,fail,openStudent,onProject}){
 const scope=root.querySelector('.classroom')??root.querySelector('#tab-content'),u=isClassroomProjection(state)?state.classroomUI:uiState(state),gid=state.groupId;
 const sameRoom=()=>state.doc?.id===u.book&&state.groupId===gid&&state.tab==='aula'&&state.classroomUI===u&&!u.projecting;
 const repaint=()=>{if(sameRoom())render();};
 if(u.projecting){
  scope.querySelector('[data-room-action="exit-projection"]')?.addEventListener('click',()=>{u.projecting=false;render();});
  scope.querySelector('[data-room-action="print"]')?.addEventListener('click',()=>window.print());
  // El plano de proyección no abre fichas ni permite modificar el cuaderno.
  scope.querySelectorAll('[data-room-plan] [tabindex]').forEach(el=>{el.removeAttribute('tabindex');el.removeAttribute('role');});
  return;
 }
 const mutate=(action,label)=>commit(action,label).catch(fail);
 function generateAllocation(){
  try{const proposal=proposeSeatAllocation(state.doc,gid);u.seatProposal=proposal;render();}
  catch(err){fail(err);}
 }
 if(u.seatProposal){
  scope.querySelector('[data-room-action="new-allocation"]')?.addEventListener('click',generateAllocation);
  scope.querySelector('[data-room-action="cancel-allocation"]')?.addEventListener('click',()=>{u.seatProposal=null;render();});
  scope.querySelector('[data-room-action="apply-allocation"]')?.addEventListener('click',()=>{
   const p=u.seatProposal;u.seatProposal=null;const book=state.doc.id;
   const refresh=()=>{if(state.doc?.id===book&&state.groupId===gid&&state.tab==='aula')render();};
   commit(d=>applySeatAllocation(d,gid,p),'Aplicar reparto condicionado').then(refresh).catch(err=>{refresh();fail(err);});
  });
  scope.querySelectorAll('[data-room-plan] [tabindex]').forEach(el=>{el.removeAttribute('tabindex');el.removeAttribute('role');});
  return;
 }
 const read=()=>layoutFor(groupFor(state.doc,gid));
 const point=(svg,event)=>{const p=svg.createSVGPoint();p.x=event.clientX;p.y=event.clientY;return p.matrixTransform(svg.getScreenCTM().inverse());};
 function selectItem(id,k){resetSeatSelection(u);u.item=id;u.seat=k;repaint();}
 function place(student,id,k){
  if(u.assigning)return;
  const l=read(),layoutId=l?.id;
  if(!layoutId)return;
  u.mode='seats';u.assigning=true;u.seatMessage='';
  const pending={student:u.student,item:u.item,seat:u.seat,intent:u.intent};
  const name=state.doc.students.find(s=>s.id===student&&s.groupId===gid)?.name??'Alumno';
  // Snapshot the intended layout: queued writes must never assign to another distribution.
  const status=scope.querySelector('.room-seat-status span');if(status)status.textContent='Guardando asiento…';
  commit(d=>{
   check(currentLayout(d,gid).id===layoutId,'La distribución ha cambiado. Selecciona de nuevo el asiento.');
   assignSeat(d,gid,id,k,student);
  },'Asignar asiento').then(()=>{
   u.assigning=false;
   if(u.layoutId!==layoutId||!sameRoom())return;
   resetSeatSelection(u);u.item=id;u.seat=k;u.seatMessage=name+' · asiento asignado';repaint();
  }).catch(err=>{
   u.assigning=false;
   if(u.layoutId===layoutId&&sameRoom()){Object.assign(u,pending);u.seatMessage=err?.message??'No se ha podido asignar el asiento.';repaint();}
   fail(err);
  });
 }
 function handleGesture(gesture){
  if(u.assigning)return;
  u.seatMessage='';
  const action=classroomSeatGesture(u,read(),gesture);
  if(action?.profile){openStudent(action.profile);return;}
  if(action){place(action.student,action.id,action.k);return;}
  repaint();
 }
 function activate(target,event){
  const itemEl=target.closest('[data-room-item]'),svg=target.closest('[data-room-plan]');
  if(!svg||u.assigning)return;
  if(itemEl){
   const id=itemEl.dataset.roomItem,k=itemEl.hasAttribute('data-room-seat')?Number(itemEl.dataset.roomSeat):null;
   if(k!==null){handleGesture({kind:'seat',id,k});return;}
   if(u.mode==='edit')selectItem(id,null);
   return;
  }
  if(u.mode==='edit'&&u.item){const p=point(svg,event),id=u.item;mutate(d=>moveFurniture(d,gid,id,p.x,p.y),'Mover mobiliario');}
 }
 scope.addEventListener('click',e=>{
  const s=e.target.closest('[data-room-student]');if(s){handleGesture({kind:'pupil',sid:s.dataset.roomStudent});return;}
  const b=e.target.closest('[data-room-action]');
  if(b){const a=b.dataset.roomAction;
   if(u.assigning)return;
   if(a==='mode'){u.mode=b.dataset.roomMode;resetSeatSelection(u);repaint();}
   else if(a==='cancel-selection'){resetSeatSelection(u);repaint();}
   else if(a==='new'||a==='copy'){const name=window.prompt('Nombre de la distribución',a==='copy'?'Copia':'Habitual');if(name?.trim()){u.item=null;u.seat=null;mutate(d=>createClassroomLayout(d,gid,name,a==='copy'),'Crear distribución de aula');}}
   else if(a==='add'){const type=scope.querySelector('[data-room-furniture]').value;mutate(d=>addFurniture(d,gid,type),'Añadir mobiliario');}
   else if(a==='project'){u.projecting=true;u.mode='view';u.student=null;u.item=null;u.seat=null;onProject?.();render();window.scrollTo(0,0);}
   else if(a==='zoom-out'||a==='zoom-in'){u.zoom=Math.max(75,Math.min(200,(u.zoom??100)+(a==='zoom-in'?25:-25)));render();}
   else if(a==='save-library'){const name=window.prompt('Nombre del aula reutilizable',read().name);if(name?.trim())mutate(d=>saveReusableClassroom(d,gid,name),'Guardar aula reutilizable sin alumnos');}
   else if(a==='use-library'){const id=scope.querySelector('[data-room-library]').value,t=state.doc.classroomTemplates?.find(t=>t.id===id);if(!t)return;const name=window.prompt('Nombre de la distribución',t.name);if(name?.trim()){u.item=null;u.seat=null;u.student=null;mutate(d=>useReusableClassroom(d,gid,id,name),'Usar aula reutilizable');}}
   else if(a==='delete-library'){const id=scope.querySelector('[data-room-library]').value;if(window.confirm('¿Eliminar el aula de la biblioteca? Los planos ya creados se conservan.'))mutate(d=>deleteReusableClassroom(d,id),'Eliminar aula reutilizable');}
   else if(a==='template'){const [group,layout]=JSON.parse(scope.querySelector('[data-room-template]').value);const name=window.prompt('Nombre del nuevo plano','Aula reutilizada');if(name?.trim()){u.item=null;u.seat=null;mutate(d=>copyClassroomTemplate(d,gid,group,layout,name),'Reutilizar plano sin alumnos');}}
   else if(a==='resize'){const w=scope.querySelector('[data-room-width]').value,h=scope.querySelector('[data-room-height]').value;mutate(d=>resizeClassroom(d,gid,w,h),'Cambiar dimensiones del aula');}
   else if(a==='rename'){const name=window.prompt('Nombre de la distribución',read().name);if(name?.trim())mutate(d=>renameClassroomLayout(d,gid,name),'Renombrar distribución');}
   else if(a==='delete-layout'&&window.confirm('¿Eliminar esta distribución? No se eliminarán alumnos ni notas.')){u.item=null;u.seat=null;u.student=null;mutate(d=>deleteClassroomLayout(d,gid),'Eliminar distribución');}
   else if(a==='duplicate-item'&&u.item){const id=u.item;mutate(d=>duplicateFurniture(d,gid,id),'Duplicar mobiliario');}
   else if(a==='rotate'&&u.item){const i=read().items.find(i=>i.id===u.item);if(i)mutate(d=>moveFurniture(d,gid,i.id,i.x,i.y,true),'Girar mobiliario');}
   else if(a==='remove'&&u.item){const id=u.item;if(window.confirm('¿Eliminar este elemento? Sus alumnos quedarán sin asiento.')){u.item=null;u.seat=null;mutate(d=>removeFurniture(d,gid,id),'Eliminar mobiliario');}}
   else if(a==='random')generateAllocation();
   else if(a==='add-pair'){
    const first=scope.querySelector('[data-room-pair-a]').value,second=scope.querySelector('[data-room-pair-b]').value,kind=scope.querySelector('[data-room-pair-kind]').value;
    if(!first||!second||first===second){fail(Error('Selecciona dos alumnos distintos.'));return;}
    u.rulesOpen=true;mutate(d=>setSeatPairRule(d,gid,first,second,kind),'Añadir regla de reparto');
   }
   else if(a==='remove-pair'){const [first,second]=JSON.parse(b.dataset.roomPair);u.rulesOpen=true;mutate(d=>removeSeatPairRule(d,gid,first,second),'Quitar regla de reparto');}
   else if(a==='set-zone'){const sid=scope.querySelector('select[data-room-zone-student]').value,zone=scope.querySelector('[data-room-zone]').value;if(!sid){fail(Error('Selecciona un alumno.'));return;}u.rulesOpen=true;mutate(d=>setSeatZoneRule(d,gid,sid,zone),'Asignar zona de reparto');}
   else if(a==='remove-zone'){const sid=b.dataset.roomZoneStudent;u.rulesOpen=true;mutate(d=>setSeatZoneRule(d,gid,sid,''),'Quitar zona de reparto');}
   else if(a==='clear'&&u.item&&u.seat!==null){const id=u.item,k=u.seat;resetSeatSelection(u);mutate(d=>assignSeat(d,gid,id,k,null),'Liberar asiento');}
   else if(a==='lock'&&u.item&&u.seat!==null){const id=u.item,k=u.seat;mutate(d=>toggleSeatLock(d,gid,id,k),'Bloquear asiento');}
   else if(a==='bulk-skin'&&window.confirm('¿Aplicar este estilo a todos los alumnos del grupo?')){const skin=scope.querySelector('[data-room-bulk-skin]').value;mutate(d=>setGroupAvatarSkin(d,gid,skin),'Estilo de avatares del grupo');}
   else if(a==='random-skins'&&window.confirm('¿Cambiar al azar los estilos de los avatares del grupo?'))mutate(d=>randomizeGroupAvatars(d,gid),'Estilos aleatorios');
   else if(a==='random-avatar'){const form=scope.querySelector('[data-room-avatar]');if(form){const keys=Object.keys(SKINS).filter(k=>k!==form.elements.skin.value&&k!=='neutro');form.elements.skin.value=keys[Math.floor(Math.random()*keys.length)];form.elements.accessory.value='propio';updatePreview(form);}}
   else if(a==='profile'&&u.student)openStudent(u.student);
   return;
  }
  if(!dragged)activate(e.target,e);dragged=false;
 });
 function updatePreview(form){const preview=scope.querySelector('.room-avatar-preview');if(preview)preview.innerHTML=avatarSvg(Object.fromEntries(new FormData(form)));}
 scope.addEventListener('toggle',e=>{if(e.target.matches?.('.room-avatar-editor'))u.avatarOpen=e.target.open;else if(e.target.matches?.('.room-rules'))u.rulesOpen=e.target.open;},true);
 scope.addEventListener('change',e=>{
  if(e.target.matches('[data-room-layout]')){if(u.assigning){e.target.value=read().id;return;}const id=e.target.value;resetSeatSelection(u);mutate(d=>chooseClassroomLayout(d,gid,id),'Elegir distribución');}
  else if(e.target.matches('[data-room-avoid-repeat]')){const value=e.target.checked;u.rulesOpen=true;mutate(d=>setAvoidRepeat(d,gid,value),'Preferencia de compañeros nuevos');}
  else if(e.target.matches('[data-room-display]')){u.display=e.target.value;render();}
  else if(e.target.matches('[data-room-avatar-lock]')&&u.student){const sid=u.student,locked=e.target.checked;mutate(d=>setAvatarLock(d,gid,sid,locked),'Proteger avatar');}
  else if(e.target.closest('[data-room-avatar]'))updatePreview(e.target.closest('[data-room-avatar]'));
 });
 scope.addEventListener('submit',e=>{if(!e.target.matches('[data-room-avatar]'))return;e.preventDefault();const avatar=Object.fromEntries(new FormData(e.target)),sid=u.student;mutate(d=>setClassroomAvatar(d,gid,sid,avatar),'Personalizar avatar');});
 scope.addEventListener('keydown',e=>{
  if(!e.target.matches('[data-room-item]'))return;
  if(e.key==='Enter'||e.key===' '){e.preventDefault();activate(e.target,e);return;}
  const dirs={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
  if(u.mode==='edit'&&dirs[e.key]){e.preventDefault();const i=read().items.find(i=>i.id===e.target.dataset.roomItem);if(!i)return;const [dx,dy]=dirs[e.key],step=e.shiftKey?64:16;u.item=i.id;mutate(doc=>moveFurniture(doc,gid,i.id,i.x+dx*step,i.y+dy*step),'Mover mobiliario con teclado');}
 });
 let drag=null,dragged=false;
 const svg=scope.querySelector('[data-room-plan]');
 svg?.addEventListener('pointerdown',e=>{dragged=false;if(u.mode!=='edit'||e.button!==0)return;const el=e.target.closest('[data-room-item]');if(!el)return;const i=read().items.find(i=>i.id===el.dataset.roomItem);if(!i)return;const p=point(svg,e);const outer=el.closest('.room-desk')??el;drag={id:i.id,startX:p.x,startY:p.y,x:i.x,y:i.y,pointer:e.pointerId,outer,transform:outer.getAttribute('transform')};dragged=false;el.setPointerCapture?.(e.pointerId);});
 svg?.addEventListener('pointermove',e=>{if(!drag||drag.pointer!==e.pointerId)return;const p=point(svg,e),dx=p.x-drag.startX,dy=p.y-drag.startY;if(Math.hypot(dx,dy)<12)return;drag.outer.setAttribute('transform','translate('+dx+' '+dy+') '+drag.transform);});
 svg?.addEventListener('pointerup',e=>{if(!drag||drag.pointer!==e.pointerId)return;const d=drag,p=point(svg,e);d.outer.setAttribute('transform',d.transform);drag=null;if(Math.hypot(p.x-d.startX,p.y-d.startY)<12)return;dragged=true;u.item=d.id;u.seat=null;mutate(doc=>moveFurniture(doc,gid,d.id,d.x+p.x-d.startX,d.y+p.y-d.startY),'Mover mobiliario');});
 svg?.addEventListener('pointercancel',()=>{if(drag)drag.outer.setAttribute('transform',drag.transform);drag=null;dragged=false;});
 scope.addEventListener('dragstart',e=>{const s=e.target.closest('[data-room-student]');if(!u.assigning&&s)e.dataTransfer.setData('text/plain',s.dataset.roomStudent);});
 scope.addEventListener('dragover',e=>{if(!u.assigning&&e.target.closest('[data-room-seat]'))e.preventDefault();});
 scope.addEventListener('drop',e=>{const seat=e.target.closest('[data-room-seat]');if(u.assigning||!seat)return;e.preventDefault();const sid=e.dataTransfer.getData('text/plain');if(state.doc.students.some(s=>s.id===sid&&s.groupId===gid))place(sid,seat.dataset.roomItem,Number(seat.dataset.roomSeat));});
}
