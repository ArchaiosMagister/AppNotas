// Reparto aleatorio condicionado. Motor puro: no cambia notas ni persiste propuestas.
const check=(condition,message)=>{if(!condition)throw Error(message);};
const pairKey=(a,b)=>JSON.stringify([a,b].sort());
const group=(doc,gid)=>{const g=doc.groups.find(g=>g.id===gid);check(g,'Grupo inexistente.');return g;};
const roster=(doc,gid)=>doc.students.filter(s=>s.groupId===gid);
const current=(doc,gid)=>{const g=group(doc,gid),l=g.classroom?.layouts.find(l=>l.id===g.classroom.activeId);check(l,'Crea una distribución primero.');return l;};
export const SEAT_ZONES={front:'Cerca de la pizarra',back:'Al fondo',solo:'Pupitre individual'};
export const seatRules=g=>g.classroomRules??{pairs:[],zones:[],avoidRepeat:false};
export function assertSeatRules(doc,g){
 const r=seatRules(g),ids=new Set(roster(doc,g.id).map(s=>s.id));
 check(r&&Array.isArray(r.pairs)&&Array.isArray(r.zones)&&typeof r.avoidRepeat==='boolean'&&r.pairs.length<=Math.min(2000,ids.size*(ids.size-1)/2)&&r.zones.length<=ids.size,'Reglas de reparto inválidas.');
 const pairs=new Set(),zones=new Set();
 for(const p of r.pairs){
  check(p&&ids.has(p.a)&&ids.has(p.b)&&p.a<p.b&&['together','apart'].includes(p.kind)&&!pairs.has(pairKey(p.a,p.b)),'Pareja de reparto inválida o duplicada.');
  pairs.add(pairKey(p.a,p.b));
 }
 for(const z of r.zones){
  check(z&&ids.has(z.studentId)&&Object.hasOwn(SEAT_ZONES,z.zone)&&!zones.has(z.studentId),'Preferencia de zona inválida o duplicada.');
  zones.add(z.studentId);
 }
}
function editRules(doc,gid,fn){
 const g=group(doc,gid),r=seatRules(g),next={pairs:r.pairs.map(p=>({...p})),zones:r.zones.map(z=>({...z})),avoidRepeat:r.avoidRepeat};
 fn(next);assertSeatRules(doc,{...g,classroomRules:next});g.classroomRules=next;
}
export function setSeatPairRule(doc,gid,a,b,kind){
 check(a!==b&&['together','apart'].includes(kind),'Selecciona dos alumnos distintos y una regla.');
 const [first,second]=[a,b].sort();
 editRules(doc,gid,r=>{
  const old=r.pairs.find(p=>p.a===first&&p.b===second);
  check(!old||old.kind===kind,'Esta pareja tiene la regla contraria. Elimínala primero.');
  if(!old)r.pairs.push({a:first,b:second,kind});
 });
}
export function removeSeatPairRule(doc,gid,a,b){
 editRules(doc,gid,r=>{r.pairs=r.pairs.filter(p=>pairKey(p.a,p.b)!==pairKey(a,b));});
}
export function setSeatZoneRule(doc,gid,studentId,zone){
 editRules(doc,gid,r=>{r.zones=r.zones.filter(z=>z.studentId!==studentId);if(zone)r.zones.push({studentId,zone});});
}
export function setAvoidRepeat(doc,gid,value){editRules(doc,gid,r=>{r.avoidRepeat=Boolean(value);});}
export function forgetSeatRuleStudent(doc,id){
 for(const g of doc.groups)if(g.classroomRules){
  g.classroomRules.pairs=g.classroomRules.pairs.filter(p=>p.a!==id&&p.b!==id);
  g.classroomRules.zones=g.classroomRules.zones.filter(z=>z.studentId!==id);
 }
}
function shuffled(items,random){
 const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;
}
const itemSize={individual:[112,100],pareja:[224,100],trio:[336,100],grupo:[224,200],pizarra:[224,32]};
function center(i){
 const [w,h]=itemSize[i.type]??[0,0];return i.rotation%180?[i.x+h/2,i.y+w/2]:[i.x+w/2,i.y+h/2];
}
function deskZones(layout){
 const boards=layout.items.filter(i=>i.type==='pizarra').map(center);
 const desks=layout.items.filter(i=>i.occupants.length).map(i=>{
  const [x,y]=center(i),dist=boards.length?Math.min(...boards.map(([bx,by])=>Math.hypot(x-bx,y-by))):y;
  return {id:i.id,dist};
 }).sort((a,b)=>a.dist-b.dist);
 if(!desks.length)return {front:new Set(),back:new Set()};
 // Tercio más próximo/lejos de la pizarra, incluyendo empates; sin pizarra, borde superior.
 const n=Math.ceil(desks.length/3),front=desks[n-1].dist,back=desks[desks.length-n].dist;
 return {front:new Set(desks.filter(d=>d.dist<=front+1e-8).map(d=>d.id)),back:new Set(desks.filter(d=>d.dist>=back-1e-8).map(d=>d.id))};
}
function allowedZone(zone,desk,zones){return !zone||(zone==='solo'?desk.occupants.length===1:zones[zone].has(desk.id));}
function pairsOf(groups){
 const pairs=new Set();for(const ids of groups){const members=ids.filter(Boolean);for(let i=0;i<members.length;i++)for(let j=i+1;j<members.length;j++)pairs.add(pairKey(members[i],members[j]));}return pairs;
}
export function seatAllocationFingerprint(doc,gid){
 const l=current(doc,gid),g=group(doc,gid);
 return JSON.stringify([l.id,l.width??960,l.height??720,l.items.map(i=>[i.id,i.type,i.x,i.y,i.rotation,i.occupants,i.locks]),roster(doc,gid).map(s=>s.id).sort(),seatRules(g)]);
}
function allocationContext(doc,gid){
 const g=group(doc,gid),l=current(doc,gid);assertSeatRules(doc,g);
 const students=roster(doc,gid),ids=students.map(s=>s.id),rules=seatRules(g),zones=deskZones(l);
 const desks=l.items.filter(i=>i.occupants.length);
 const capacity=desks.reduce((n,i)=>n+i.occupants.length,0);
 check(capacity>=ids.length,'Faltan '+(ids.length-capacity)+' asientos. Añade mobiliario antes de repartir.');
 const name=id=>students.find(s=>s.id===id)?.name??'Alumno';
 return {g,l,ids,rules,zones,desks,name,zoneById:new Map(rules.zones.map(z=>[z.studentId,z.zone])),previous:pairsOf(desks.map(d=>d.occupants))};
}
function verify(ctx,assignments){
 const {ids,rules,zones,desks,zoneById,name}=ctx;
 check(Array.isArray(assignments)&&assignments.length===desks.length,'Propuesta de reparto incompleta.');
 const assigned=new Map();
 desks.forEach((desk,j)=>{
  const row=assignments[j];check(row&&row.id===desk.id&&Array.isArray(row.occupants)&&row.occupants.length===desk.occupants.length,'Propuesta de reparto inválida.');
  row.occupants.forEach((sid,k)=>{
   check(!desk.locks[k]||sid===desk.occupants[k],'La propuesta altera un asiento fijo.');
   if(sid===null)return;
   check(ids.includes(sid)&&!assigned.has(sid),'Alumno repetido o ajeno al grupo.');
   check(allowedZone(zoneById.get(sid),desk,zones),'No se cumple la zona de '+name(sid)+'.');
   assigned.set(sid,desk.id);
  });
 });
 check(assigned.size===ids.length,'No se ha sentado a todo el alumnado.');
 for(const p of rules.pairs){
  const together=assigned.get(p.a)===assigned.get(p.b);
  check(p.kind==='together'?together:!together,'No se cumple la regla de '+name(p.a)+' y '+name(p.b)+'.');
 }
}
export function proposeSeatAllocation(doc,gid,random=Math.random,{maxNodes=20000}={}){
 const ctx=allocationContext(doc,gid),{ids,rules,zones,desks,zoneById,previous,name}=ctx;
 const parent=new Map(ids.map(id=>[id,id]));
 function root(id){let p=id;while(parent.get(p)!==p)p=parent.get(p);return p;}
 const forbidden=new Map(ids.map(id=>[id,new Set()])),degree=new Map(ids.map(id=>[id,0]));
 for(const p of rules.pairs){
  degree.set(p.a,degree.get(p.a)+1);degree.set(p.b,degree.get(p.b)+1);
  if(p.kind==='together')parent.set(root(p.a),root(p.b));else{forbidden.get(p.a).add(p.b);forbidden.get(p.b).add(p.a);}
 }
 for(const p of rules.pairs.filter(p=>p.kind==='apart'))check(root(p.a)!==root(p.b),'Reglas contradictorias: '+name(p.a)+' y '+name(p.b)+' deben estar juntos y separados.');
 const components=new Map();
 for(const id of ids){const key=root(id);if(!components.has(key))components.set(key,[]);components.get(key).push(id);}
 const fixed=new Map();
 const bins=desks.map(d=>{const assigned=d.occupants.filter((s,k)=>d.locks[k]&&s!==null);assigned.forEach(s=>fixed.set(s,d.id));return {desk:d,assigned};});
 for(const b of bins)for(const sid of b.assigned){
  check(allowedZone(zoneById.get(sid),b.desk,zones),'Asiento fijo incompatible con la zona de '+name(sid)+'.');
  check(!b.assigned.some(other=>forbidden.get(sid).has(other)),'Dos alumnos incompatibles tienen asientos fijos en el mismo pupitre.');
 }
 const units=[...components.values()].map(members=>{
  const fixedDesks=new Set(members.filter(id=>fixed.has(id)).map(id=>fixed.get(id)));
  check(fixedDesks.size<=1,'Una pareja o grupo obligatorio tiene asientos fijos en pupitres distintos: '+members.map(name).join(', ')+'.');
  return {members,missing:members.filter(id=>!fixed.has(id)),fixedDesk:[...fixedDesks][0],weight:members.reduce((n,id)=>n+degree.get(id)+(zoneById.has(id)?2:0),0)};
 });
 function candidates(u){
  return bins.filter(b=>(!u.fixedDesk||u.fixedDesk===b.desk.id)&&b.assigned.length+u.missing.length<=b.desk.occupants.length&&u.members.every(id=>allowedZone(zoneById.get(id),b.desk,zones)&&!b.assigned.some(other=>forbidden.get(id).has(other))));
 }
 for(const u of units)check(candidates(u).length>0,'No hay un pupitre compatible para '+u.members.map(name).join(' y ')+'. Revisa las reglas, las zonas o los asientos fijos.');
 let nodes=0,limitReached=false,best=null,bestCost=Infinity;
 function cost(u,b){let n=0;if(rules.avoidRepeat)for(const id of u.missing)for(const other of b.assigned)if(previous.has(pairKey(id,other)))n++;return n;}
 function search(pending){
  if(!pending.length)return bins.map(b=>[...b.assigned]);
  if(++nodes>maxNodes){limitReached=true;return null;}
  let selected=null,choices=null;
  for(const u of pending){
   const c=candidates(u);
   if(!c.length)return null;
   if(!selected||c.length<choices.length||c.length===choices.length&&(u.weight>selected.weight||u.weight===selected.weight&&u.members.length>selected.members.length)){selected=u;choices=c;}
  }
  const remaining=pending.filter(u=>u!==selected);
  const ordered=shuffled(choices,random).sort((a,b)=>cost(selected,a)-cost(selected,b));
  for(const b of ordered){
   const length=b.assigned.length;b.assigned.push(...selected.missing);
   const result=search(remaining);b.assigned.length=length;
   if(result)return result;if(limitReached)return null;
  }
  return null;
 }
 // Varias soluciones aleatorias válidas para minimizar repeticiones; preferencia, no obligación.
 for(let attempt=0;attempt<(rules.avoidRepeat?10:1)&&!limitReached;attempt++){
  const result=search(shuffled(units,random));if(!result)break;
  const repeated=[...pairsOf(result)].filter(p=>previous.has(p)).length;
  if(repeated<bestCost){best=result;bestCost=repeated;}
  if(!rules.avoidRepeat||bestCost===0)break;
 }
 check(best,limitReached?'No se ha encontrado un reparto válido dentro del límite de búsqueda. Reduce o revisa las reglas; no se ha cambiado el plano.':'No existe un reparto que cumpla todas las reglas de este plano. Revisa las parejas, zonas y asientos fijos.');
 const assignments=desks.map((desk,j)=>{
  const occupants=desk.occupants.map((sid,k)=>desk.locks[k]?sid:null);
  const available=shuffled(occupants.map((s,k)=>s===null?k:null).filter(k=>k!==null),random);
  const remaining=shuffled(best[j].filter(s=>!fixed.has(s)),random);
  remaining.forEach((s,k)=>{occupants[available[k]]=s;});
  return {id:desk.id,occupants};
 });
 verify(ctx,assignments);
 return {fingerprint:seatAllocationFingerprint(doc,gid),assignments,repeatCount:bestCost,avoidRepeat:rules.avoidRepeat};
}
export function applySeatAllocation(doc,gid,proposal){
 check(proposal&&proposal.fingerprint===seatAllocationFingerprint(doc,gid),'El plano o las reglas han cambiado. Genera un nuevo reparto.');
 const ctx=allocationContext(doc,gid);verify(ctx,proposal.assignments);
 ctx.desks.forEach((desk,j)=>{desk.occupants=[...proposal.assignments[j].occupants];});
}
