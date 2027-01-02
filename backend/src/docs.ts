import {isDeepStrictEqual as equal} from 'node:util'
// Quién puede ver y cambiar cada registro de la academia.
import {HttpError} from './errors.js'
import type {Role} from './permissions.js'
import {enabled} from './features.js'

const owners:Role[]=['superadmin','owner']
const managers:Role[]=['superadmin','owner','admin']
const everyone:Role[]=[...managers,'coach']
const sellers:Role[]=[...managers,'seller']
// El perfil Consulta lee todos los registros y no escribe ninguno.

const rules:[RegExp,Role[],Role[]][]=[
 [/^payments\.v1$/,managers,managers],
 [/^attendance\.v[12]\.\d{4}-\d{2}-\d{2}$/,everyone,everyone],
 [/^meets\.v1$/,everyone,everyone],
 [/^(coaches|events)\.v1$/,everyone,managers],
 [/^settings\.v1$/,[...everyone,'seller'],managers],
 [/^categories\.v1$/,everyone,owners],
 [/^inventory\.v1$/,managers,managers],
 [/^products\.v1$/,sellers,sellers],
 [/^sales\.v1\.\d{4}-\d{2}-\d{2}$/,sellers,sellers],
 [/^accounts\.v1$/,managers,managers],
 [/^costs\.v1$/,owners,owners],
 [/^shop\.v1$/,sellers,owners],
 // Lo escribe el Superadministrador por su propia ruta, nunca por aquí.
 [/^features\.v1$/,[...everyone,'seller'],[]]
]
const rule=(key:string)=>rules.find(([match])=>match.test(key))
// Con un permiso especial, en esos registros la persona actúa como el perfil que sí puede.
export function actingAs(role:Role,extra:readonly string[],key:string):Role{
 const has=(permission:string,prefix:RegExp)=>extra.includes(permission)&&prefix.test(key)
 if(role==='admin')return has('finanzas',/^(payments|sales|accounts|costs|shop)\./)?'owner':role
 if(role!=='coach'&&role!=='seller')return role
 if(has('mensualidades',/^payments\./)||has('eventos',/^(events|meets)\./)||has('inventario',/^(inventory|products)\./)||has('cuentas',/^accounts\./))return 'admin'
 if(has('vender',/^(products|sales|shop)\./)||has('cuentas',/^(products|sales|shop)\./))return 'seller'
 return role
}
// Administrador y Tienda solo ven y registran las ventas del día (hora de México).
export const mexicoToday=(now=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Mexico_City'}).format(now)
const pastSales=(role:Role,key:string,today:string)=>(role==='admin'||role==='seller')&&key.startsWith('sales.')&&key!=='sales.v1.'+today
export function canReadDoc(role:Role,key:string,today=mexicoToday(),extra:readonly string[]=[]){
 const as=actingAs(role,extra,key)
 return !!rule(key)&&(as==='viewer'||rule(key)![1].includes(as))&&!pastSales(as,key,today)
}

// El listado de entrenadores se comparte para asignar eventos; sus datos médicos no.
export function visibleDoc(role:Role,key:string,value:unknown){
 if((role==='coach'||role==='seller')&&key==='settings.v1'&&value&&typeof value==='object'&&!Array.isArray(value)){
  const allowed=new Set(['name','address','email','phone','places','distances'])
  return Object.fromEntries(Object.entries(value).filter(([field])=>allowed.has(field)))
 }
 if(role!=='coach'||key!=='coaches.v1'||!Array.isArray(value))return value
 return value.map(row=>{
  if(!row?.info||typeof row.info!=='object'||Array.isArray(row.info))return row
  return {...row,info:Object.fromEntries(Object.entries(row.info).filter(([key])=>!key.startsWith('Médico · ')&&!key.startsWith('Seguro · ')))}
 })
}

// Lo que hace falta de otros registros para decidir: funciones apagadas, descuento de empleado y cuentas.
export type Rules={off?:string[],employee?:number,accounts?:unknown[],extra?:readonly string[]}

export function checkDoc(base:Role,key:string,before:unknown,after:unknown,today=mexicoToday(),context:Rules={}){
 const role=actingAs(base,context.extra??[],key)
 const found=rule(key)
 const stock=key==='inventory.v1'||key==='products.v1'
 const object=stock||['settings.v1','costs.v1','shop.v1','features.v1'].includes(key)
 if(!found||(object?!after||typeof after!=='object'||Array.isArray(after):!Array.isArray(after)))
  throw new HttpError(400,'Revisa los datos enviados')
 if(!found[2].includes(role))throw new HttpError(403,'Forbidden')
 checkFeatures(context.off??[],key,before,after)
 if(key==='costs.v1')checkCosts(after as Record<string,unknown>)
 if(key==='shop.v1'&&!(whole((after as RecordData).employee)&&(after as {employee:number}).employee<=100))throw badData()
 if(key==='accounts.v1')checkAccounts(role,(before??[]) as Account[],after as Account[],today,context)
 if(key==='meets.v1')checkMeets(role,before??[],after)
 if(stock)checkStock(role,before as Stock|undefined,after as Stock)
 if(role==='seller'&&key==='products.v1')checkSold(before as Stock|undefined,after as Stock)
 if(key.startsWith('sales.'))checkSales(role,key,(before??[]) as Sold[],after as Sold[],today,context)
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
 const canClose=owners.includes(role)||role==='admin'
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

type Stock={next:number,items:RecordData[]}
type Sold=RecordData
const whole=(v:unknown,min=0)=>Number.isSafeInteger(v)&&(v as number)>=min
const filled=(v:unknown)=>typeof v==='string'&&!!v.trim()
const badData=()=>new HttpError(400,'Revisa los datos enviados')

function checkStock(role:Role,before:Stock|undefined,after:Stock){
 const items=records(after.items)
 // El contador de ID nunca retrocede: un ID borrado no se vuelve a usar.
 if(!whole(after.next,1)||after.next<(before?.next??1))throw badData()
 if(items.some(x=>!filled(x.name)||!filled(x.code)||!whole(x.quantity)||!whole(x.price)))throw badData()
 if(new Set(items.map(x=>x.code)).size!==items.length)throw badData()
 const kept=new Set(items.map(x=>x.id))
 if(!owners.includes(role)&&before?.items.some(x=>!kept.has(x.id)))throw new HttpError(403,'Solo el Dueño puede eliminar')
}

// Al vender solo baja la existencia: nada de precios, nombres ni productos nuevos.
function checkSold(before:Stock|undefined,after:Stock){
 const old=new Map(before?.items.map(x=>[x.id,x]))
 const onlyLess=(x:RecordData)=>{
  const prior=old.get(x.id as string)
  return !!prior&&equal({...x,quantity:prior.quantity},prior)&&(x.quantity as number)<=(prior.quantity as number)
 }
 if(!before||!equal({...after,items:before.items},before)||after.items.length!==before.items.length||!after.items.every(onlyLess))
  throw new HttpError(403,'Tu cuenta solo puede vender')
}

function checkSales(role:Role,key:string,before:Sold[],after:Sold[],today:string,context:Rules){
 if(records(after).some(x=>!filled(x.name)||!whole(x.quantity,1)||!whole(x.price)||!discounted(x)))throw badData()
 if(owners.includes(role))return
 const next=new Map(after.map(x=>[x.id,x]))
 if(pastSales(role,key,today)||before.some(x=>!equal(next.get(x.id),x)))throw new HttpError(403,'Solo puedes registrar ventas de hoy')
 const known=new Set((context.accounts??[]).map(a=>(a as Account).id))
 const old=new Set(before.map(x=>x.id))
 if(role==='seller'&&!context.extra?.includes('cuentas')&&after.some(x=>!old.has(x.id)&&x.account))throw new HttpError(403,'Tu cuenta no puede vender a cuenta')
 if(after.some(x=>!old.has(x.id)&&!known.has(x.account as string)&&overEmployee(x,context.employee??0)))throw noDiscount()
}

const off=(x:RecordData)=>(x.discount??0) as number
const amount=(x:RecordData)=>(x.quantity as number)*(x.price as number)
const discounted=(x:RecordData)=>whole(off(x))&&off(x)<=amount(x)
// Un centavo de holgura por el reparto del descuento entre varias líneas.
const overEmployee=(x:RecordData,percent:number)=>off(x)>Math.round(amount(x)*percent/100)+1
const noDiscount=()=>new HttpError(403,'Solo puedes dar el descuento de empleado')

type Account=RecordData&{id:string,lines:RecordData[],payments:RecordData[],total:number}
const date=(v:unknown)=>v===''||typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)

function checkAccounts(role:Role,before:Account[],after:Account[],today:string,context:Rules){
 for(const account of records(after) as Account[]){
  const lines=account.lines
  if(!filled(account.name)||!['fiado','apartado'].includes(account.type as string)||!date(account.created)||!date(account.due)||!date(account.next)
   ||!Array.isArray(lines)||!lines.length||lines.some(x=>!filled(x.name)||!whole(x.quantity,1)||!whole(x.price)||!discounted(x)))throw badData()
  if(account.total!==lines.reduce((sum,x)=>sum+amount(x)-off(x),0))throw badData()
  const payments=records(account.payments)
  if(payments.some(p=>!whole(p.amount,1)||!date(p.date))||payments.reduce((sum,p)=>sum+(p.amount as number),0)>account.total)throw badData()
 }
 if(owners.includes(role))return
 const denied=()=>new HttpError(403,'Solo puedes abrir cuentas y registrar abonos')
 const next=new Map(after.map(x=>[x.id,x]))
 const known=new Set(before.map(x=>x.id))
 for(const old of before){
  const account=next.get(old.id)
  if(!account||!equal({...account,payments:old.payments,next:old.next},old))throw denied()
  const added=account.payments.slice(old.payments.length)
  if(!equal(account.payments.slice(0,old.payments.length),old.payments)||added.some(p=>p.date!==today)||added.length&&old.cancelled)throw denied()
 }
 for(const account of after.filter(x=>!known.has(x.id))){
  if(account.cancelled||account.payments.some(p=>p.date!==today))throw denied()
  if(account.lines.some(x=>overEmployee(x,context.employee??0)))throw noDiscount()
 }
}

function checkCosts(costs:Record<string,unknown>){
 const bad=Object.values(costs).some(list=>!Array.isArray(list)||list.some(x=>!Array.isArray(x)||!date(x[0])||!whole(x[1])))
 if(bad)throw badData()
}

const areas:[string,string][]=[['attendance.','asistencia'],['payments.','mensualidades'],['events.','calendario'],['coaches.','entrenadores'],
 ['inventory.','inventario'],['products.','tienda'],['sales.','tienda'],['shop.','tienda'],['costs.','tienda'],['accounts.','cuentas']]
function checkFeatures(list:string[],key:string,before:unknown,after:unknown){
 if(!list.length)return
 const closed=()=>new HttpError(403,'Esa función está desactivada en tu academia')
 const need=(name:string)=>{if(!enabled(list,name))throw closed()}
 const area=areas.find(([prefix])=>key.startsWith(prefix))
 if(area)need(area[1])
 // Controles y competencias comparten registro: se revisa lo que cambió.
 if(key==='meets.v1'){
  const old=new Map(records(before??[]).map(e=>[e.id,e]))
  const changed=records(after).filter(e=>{const prior=old.get(e.id);old.delete(e.id);return !prior||!equal(prior,e)})
  for(const event of [...changed,...old.values()])need(event.kind==='Control'?'controles':'competencias')
 }
 if(key==='accounts.v1'||key.startsWith('sales.')){
  // Los descuentos ya dados se conservan; lo que no se puede es dar nuevos.
  const count=(value:unknown)=>JSON.stringify(((value??[]) as RecordData[]).flatMap(x=>key==='accounts.v1'?(x.lines as RecordData[]).filter(off):off(x)?[x]:[]).map(off).sort())
  const had=((before??[]) as RecordData[]).length
  if(count(((after??[]) as RecordData[]).slice(had))!=='[]')need('descuentos')
 }
}
