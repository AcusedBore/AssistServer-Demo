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
 // El Administrador registra pagos y abonos, pero no anula ni altera los anteriores.
 if(key==='payments.v1'&&!owners.includes(role)){
  const kept=new Set((after as unknown[]).map(x=>JSON.stringify(x)))
  if((before as unknown[]|undefined)?.some(x=>!kept.has(JSON.stringify(x))))throw new HttpError(403,'No puedes anular ni cambiar pagos')
 }
}
