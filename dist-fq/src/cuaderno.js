/** Copias portátiles cifradas de Tabularium. El encabezado no contiene datos del alumnado.
 * AES-256-GCM autentica también el identificador/versionado externo por AAD.
 * Nunca se descifra ni se restaura un archivo en el almacenamiento sin validar su contenido.
 */
import {seal,unlockVault,validateEnvelope} from './vault.js';
import {assertModel,migrateNotebook,SCHEMA_VERSION} from './model.js';
import {validatePeriodPreferences} from './period-preferences.js';
export const PORTABLE_TYPE='AppNotasFQCuaderno';
const PREVIEW_TYPE='TabulariumCuaderno';
export const PORTABLE_VERSION=1;
export const MAX_CUADERNO_BYTES=25_000_000;
export const MAX_ANCESTORS=4096;
const AAD='AppNotasFQCuaderno/v1';
const PREVIEW_AAD='TabulariumCuaderno/v1';
const iso=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(s)&&!Number.isNaN(Date.parse(s));
function requireId(doc){
  if(typeof doc.id!=='string'||doc.id.length<1||doc.id.length>128||!iso(doc.createdAt))throw new Error('El cuaderno no contiene un identificador o fecha de creación válidos.');
}
export function validateBookMetadata(doc){
  requireId(doc);
  const p=doc._portability;
  if(!p||p.version!==1||p.bookId!==doc.id||p.createdAt!==doc.createdAt||
    !Number.isSafeInteger(p.revision)||p.revision<0||typeof p.head!=='string'||
    !/^[0-9a-f-]{36}$/i.test(p.head)||!Array.isArray(p.ancestors)||
    p.ancestors.length>MAX_ANCESTORS||p.ancestors.some(x=>typeof x!=='string'||!/^[0-9a-f-]{36}$/i.test(x))||
    new Set(p.ancestors).size!==p.ancestors.length||p.ancestors.includes(p.head)||
    p.ancestors.length>p.revision)
    throw new Error('Historial de versiones del cuaderno malformado. No se ha restaurado nada.');
  return p;
}
/** Al abrir una copia histórica .cdoc, se inicia una línea de seguimiento nueva.
 * Por ello, dos exportaciones anteriores a este cambio NO pueden ordenarse con certeza.
 */
export function ensureBookMetadata(doc){
  requireId(doc);
  if(doc._portability){validateBookMetadata(doc);return false;}
  doc._portability={version:1,bookId:doc.id,createdAt:doc.createdAt,revision:0,head:crypto.randomUUID(),ancestors:[]};
  return true;
}
export function markBookChange(next,previous){
  const p=validateBookMetadata(previous);
  const ancestors=[...p.ancestors,p.head].slice(-MAX_ANCESTORS);
  next._portability={...p,head:crypto.randomUUID(),revision:p.revision+1,ancestors};
  validateBookMetadata(next);
}
/** Protección por relación acreditada, sin usar el nombre ni la fecha del archivo.
 * Nivel 0: posterior/vacío; nivel 1: anterior/divergente; nivel 2: diferente/desconocido.
 * Un estado no reconocido nunca rebaja el nivel de seguridad.
 */
export const IMPORT_CONFIRMATION_TEXT='SUSTITUIR';
export function importRiskLevel(conflict,hasLocal){
  if(!hasLocal)return 0;
  if(conflict==='newer'||conflict==='same')return 0;
  if(conflict==='older'||conflict==='divergent')return 1;
  return 2;
}
export function highRiskImport(conflict,hasLocal){
  return importRiskLevel(conflict,hasLocal)>0;
}
export function canConfirmImport(conflict,hasLocal,approval={}){
  if(conflict==='same')return false; // Evita sustituir datos idénticos.
  const level=importRiskLevel(conflict,hasLocal);
  if(level===0)return conflict==='newer'||conflict==='empty';
  if(level===1)return approval?.accepted===true;
  return approval?.phrase===IMPORT_CONFIRMATION_TEXT;
}
/** Distingue cambios divergentes demostrados de historia desconocida.
 * No basta un head igual para afirmar identidad si el contenido o la revisión difieren.
 * Una relación posterior/anterior debe concordar con la distancia de ascendencia.
 */
export function compareBookVersions(local,incoming){
  if(!local)return 'empty';
  if(local.id!==incoming.id)return 'different';
  if(!local._portability||!incoming._portability)return 'unknown';
  const a=validateBookMetadata(local),b=validateBookMetadata(incoming);
  if(a.head===b.head){
    return a.revision===b.revision&&JSON.stringify(local)===JSON.stringify(incoming)?'same':'unknown';
  }
  const oldIndex=a.ancestors.indexOf(b.head);
  const newIndex=b.ancestors.indexOf(a.head);
  if(oldIndex!==-1&&newIndex!==-1)return 'unknown';
  if(oldIndex!==-1)return a.revision-b.revision===a.ancestors.length-oldIndex?'older':'unknown';
  if(newIndex!==-1)return b.revision-a.revision===b.ancestors.length-newIndex?'newer':'unknown';
  const shared=new Set(a.ancestors);
  return b.ancestors.some(head=>shared.has(head))?'divergent':'unknown';
}
/**
 * Permite comprobar una importación desde la pantalla BLOQUEADA sin escribir ni
 * migrar el almacén local. La contraseña del archivo se prueba también con el
 * sobre local; si difiere o el historial no es demostrable, se mantiene nivel 3.
 * No atribuye precedencia por la fecha del archivo ni por el número de revisión.
 */
export async function compareBackupAgainstLocal(localDoc,localEnvelope,incomingDoc,password){
  if(localDoc)return compareBookVersions(localDoc,incomingDoc);
  if(!localEnvelope)return 'empty';
  try{
    const local=await unlockVault(password,localEnvelope);
    const prepared=migrateNotebook(local.doc);
    assertModel(prepared.doc);
    if(!prepared.doc._portability)return 'unknown';
    return compareBookVersions(prepared.doc,incomingDoc);
  }catch{
    // Contraseña local diferente, archivo antiguo sin historial o error de
    // autenticación: nunca dar permiso implícito a una sustitución.
    return 'unknown';
  }
}
export function bookStatus(doc,receipt){
  if(!doc)return 'none';
  const p=validateBookMetadata(doc);
  if(receipt?.version===1&&receipt.bookId===p.bookId&&receipt.head===p.head&&iso(receipt.exportedAt))return 'exported';
  return receipt?.bookId===p.bookId?'modified':'unverified';
}
/** Política informativa; solo una lectura real de un archivo descifrado puede sellar
 * verifiedAt. Un selector de guardado no garantiza que una nube lo haya retenido. */
export const BACKUP_REVIEW_DAYS=7;
export function backupProtection(doc,receipt,now=Date.now()){
  const state=bookStatus(doc,receipt);
  if(state==='unverified')return 'missing';
  const timestamp=typeof receipt?.verifiedAt==='string'&&iso(receipt.verifiedAt)
    ?Date.parse(receipt.verifiedAt):NaN;
  const verified=Number.isFinite(now)&&Number.isFinite(timestamp)&&timestamp<=now&&timestamp>0;
  if(state==='modified')return verified?'modified':'modified-unchecked';
  if(!verified)return 'unchecked';
  if(now-timestamp>BACKUP_REVIEW_DAYS*86_400_000)return 'aged';
  return 'current';
}

export async function createPortableCopy(doc,key,salt,date=new Date(),preferences=null){
  assertModel(doc);validateBookMetadata(doc);
  if(!key||!(salt instanceof Uint8Array))throw new Error('Desbloquea el cuaderno para crear una copia.');
  const exportedAt=date.toISOString();
  const payload={type:PORTABLE_TYPE,version:PORTABLE_VERSION,exportedAt,modelVersion:SCHEMA_VERSION,notebook:doc};
  if(preferences)payload.preferences=validatePeriodPreferences(preferences,doc.id);
  let vault=await seal(payload,key,salt,undefined,AAD);
  let file={type:PORTABLE_TYPE,version:PORTABLE_VERSION,vault};
  let preferencesOmitted=false;
  // Una preferencia opcional nunca debe impedir exportar las notas.
  if(preferences&&JSON.stringify(file).length>MAX_CUADERNO_BYTES){delete payload.preferences;vault=await seal(payload,key,salt,undefined,AAD);file={type:PORTABLE_TYPE,version:PORTABLE_VERSION,vault};preferencesOmitted=true;}
  if(JSON.stringify(file).length>MAX_CUADERNO_BYTES)throw new Error('El cuaderno supera el tamaño máximo de copia (25 MB).');
  return {file,exportedAt,head:doc._portability.head,bookId:doc.id,...(preferencesOmitted?{preferencesOmitted:true}:{})};
}
export async function decodeBackupContent(raw,password){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new Error('Archivo de cuaderno no válido.');
  let unlocked,source,exportedAt=null,preferences=null;
  if(raw.type===PORTABLE_TYPE||raw.type===PREVIEW_TYPE){
    if(raw.version!==PORTABLE_VERSION)throw new Error('Versión del archivo .cuaderno incompatible. No se han modificado datos.');
    if(!raw.vault||typeof raw.vault!=='object'||Array.isArray(raw.vault))throw new Error('Archivo de cuaderno incompleto.');
    validateEnvelope(raw.vault);
    unlocked=await unlockVault(password,raw.vault,raw.type===PREVIEW_TYPE?PREVIEW_AAD:AAD);
    const payload=unlocked.doc;
    if(payload?.type!==raw.type||payload.version!==PORTABLE_VERSION||!iso(payload.exportedAt)||
      payload.modelVersion!==payload.notebook?.schemaVersion)
      throw new Error('Cabecera autenticada o versión del cuaderno incompatible.');
    if(!payload.notebook?._portability)throw new Error('El archivo no incluye historial de versiones válido.');
    validateBookMetadata(payload.notebook);
    source=payload.notebook;exportedAt=payload.exportedAt;
    if(payload.preferences){try{preferences=validatePeriodPreferences(payload.preferences,source.id);}catch{/* Academic backup stays recoverable even if optional preferences are invalid. */}}
  }else if(raw.format==='CuadernoDocenteEncrypted'){
    validateEnvelope(raw);unlocked=await unlockVault(password,raw);source=unlocked.doc;
  }else{
    throw new Error('Formato de archivo no compatible: usa .cuaderno o una copia histórica .cdoc.');
  }
  const upgraded=migrateNotebook(source);
  assertModel(upgraded.doc);
  if(upgraded.doc._portability)validateBookMetadata(upgraded.doc);
  return {doc:upgraded.doc,key:unlocked.key,salt:unlocked.salt,exportedAt,
    upgraded:upgraded.migrated,legacy:!exportedAt,...(preferences?{preferences}:{})};
}
export async function readBackupFile(file,password){
  if(!file||!Number.isFinite(file.size)||file.size<=0||file.size>MAX_CUADERNO_BYTES)
    throw new Error('Archivo vacío o superior al máximo de 25 MB.');
  let parsed;
  try{parsed=JSON.parse(await file.text());}catch{throw new Error('Archivo dañado, incompleto o JSON inválido.');}
  return decodeBackupContent(parsed,password);
}
export function backupSummary(doc,exportedAt){
  return {bookId:doc.id,createdAt:doc.createdAt,exportedAt,modelVersion:doc.schemaVersion,
    courses:doc.groups.map(g=>({name:g.name,subject:g.subject,course:g.course})),
    students:doc.students.length,grades:doc.grades.length,
    rubrics:doc.rubrics.length,assessments:doc.assessments.length};
}
export function portableFilename(date=new Date()){
  const n=x=>String(x).padStart(2,'0');
  return `AppNotas_FQ_${date.getFullYear()}-${n(date.getMonth()+1)}-${n(date.getDate())}_${n(date.getHours())}${n(date.getMinutes())}${n(date.getSeconds())}.cuaderno`;
}
