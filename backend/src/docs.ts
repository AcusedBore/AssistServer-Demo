import {isDeepStrictEqual as equal} from 'node:util'
// Quién puede ver y cambiar cada registro de la academia.
import {HttpError} from './errors.js'
import type {Role} from './permissions.js'

const owners:Role[]=['superadmin','owner']
const managers:Role[]=['superadmin','owner','admin']
const everyone:Role[]=[...managers,'coach']
// El perfil Consulta lee todos los registros y no escribe ninguno.

const rules:[RegExp,Role[],Role[]][]=[
 [/^payments\.v1$/,managers,managers],
 [/^attendance\.v[12]\.\d{4}-\d{2}-\d{2}$/,everyone,everyone],
 [/^meets\.v1$/,everyone,everyone],
 [/^(coaches|events)\.v1$/,everyone,managers],
 [/^settings\.v1$/,everyone,managers],
 [/^categories\.v1$/,everyone,owners]
]
const rule=(key:string)=>rules.find(([match])=>match.test(key))
export const canReadDoc=(role:Role,key:string)=>!!rule(key)&&(role==='viewer'||rule(key)![1].includes(role))

// El listado de entrenadores se comparte para asignar eventos; sus datos médicos no.
export function visibleDoc(role:Role,key:string,value:unknown){
 if(role==='coach'&&key==='settings.v1'&&value&&typeof value==='object'&&!Array.isArray(value)){
  const allowed=new Set(['name','address','email','phone','places','distances'])
  return Object.fromEntries(Object.entries(value).filter(([field])=>allowed.has(field)))
 }
 if(role!=='coach'||key!=='coaches.v1'||!Array.isArray(value))return value
 return value.map(row=>{
  if(!row?.info||typeof row.info!=='object'||Array.isArray(row.info))return row
  return {...row,info:Object.fromEntries(Object.entries(row.info).filter(([key])=>!key.startsWith('Médico · ')&&!key.startsWith('Seguro · ')))}
 })
}

export function checkDoc(role:Role,key:string,before:unknown,after:unknown){
 const found=rule(key)
 if(!found||(key==='settings.v1'?!after||typeof after!=='object'||Array.isArray(after):!Array.isArray(after)))
  throw new HttpError(400,'Revisa los datos enviados')
 if(!found[2].includes(role))throw new HttpError(403,'Forbidden')
 if(key==='meets.v1')checkMeets(role,before??[],after)
 // El Administrador registra pagos y abonos, pero no anula ni altera los anteriores.
 if(key==='payments.v1'&&!owners.includes(role)){
  const kept=new Set((after as unknown[]).map(x=>JSON.stringify(x)))
  if((before as unknown[]|undefined)?.some(x=>!kept.has(JSON.stringify(x))))throw new HttpError(403,'No puedes anular ni cambiar pagos')
 }
}

type RecordData=Record<string,unknown>
function records(data:unknown):RecordData[]{
 if(!Array.isArray(data)||data.some(x=>!x||typeof x.id!=='string'||!x.id)||new Set(data.map(x=>x.id)).size!==data.length)
  throw new HttpError(400,'Revisa los identificadores de los eventos y convocados.')
 return data
}

function checkMeets(role:Role,before:unknown,after:unknown){
 const previous=new Map(records(before).map(e=>[e.id,e]))
 const next=records(after)
 const canClose=role==='admin'||role==='owner'
 const denied=()=>new HttpError(403,'Solo puedes capturar puntos y lugares en eventos abiertos.')
 for(const event of next){
  const old=previous.get(event.id)
  previous.delete(event.id)
  if(event.closed!==undefined&&typeof event.closed!=='boolean')throw new HttpError(400,'Estado de evento inválido.')
  if(old&&equal(old,event))continue
  if(old?.closed||event.closed){
   // Cambiar el estado es una operación independiente de editar o capturar.
   if(!canClose||!old||!!old.closed===!!event.closed||!equal({...old,closed:event.closed},event))
    throw new HttpError(403,'Evento protegido. Un administrador o dueño debe reabrirlo antes de modificarlo.')
   continue
  }
  if(role!=='coach')continue
  if(!old)throw denied()
  const rows=records(event.rows),original=records(old.rows)
  if(!equal({...event,rows:old.rows},old)||rows.length!==original.length)throw denied()
  rows.forEach((row,i)=>{
   const prior=original[i]
   if(equal(prior,row))return
   const permitted={...prior,score:row.score}
   if(old.kind==='Competencia')Object.assign(permitted,{place:row.place})
   if(!equal(permitted,row))throw denied()
   const integer=(v:unknown)=>typeof v==='string'&&/^\d+$/.test(v)&&Number.isSafeInteger(Number(v))
   if(row.score!==''&&(!integer(row.score)||!Number.isSafeInteger(Number(prior.max))||Number(row.score)>Number(prior.max)))
    throw new HttpError(400,'Puntaje fuera de rango.')
   if(old.kind==='Competencia'&&row.place!==''&&(!integer(row.place)||Number(row.place)<1))
    throw new HttpError(400,'Lugar inválido.')
  })
 }
 for(const removed of previous.values()){
  if(removed.closed)throw new HttpError(403,'Reabre el evento antes de eliminarlo.')
  if(role==='coach')throw denied()
 }
}
