import type { Meet } from './sports/model'
import type { Visit } from './attendance'

import {base} from './scope.ts'
import {store} from './memory.ts'
export {base}
export const roles=['Superadministrador','Dueño','Administrador','Entrenador']
// Permisos especiales que se suman al perfil. Las mismas claves que en el servidor, que es quien decide.
export const permissions=[
 ['vender','Vender en la tienda','Cobrar ventas y ver las del día.',['coach']],
 ['cuentas','Cuentas por cobrar','Vender a cuenta y anotar abonos.',['coach','seller']],
 ['inventario','Inventario','Agregar y editar productos y cosas de la academia.',['coach','seller']],
 ['mensualidades','Mensualidades','Ver cuotas y registrar pagos.',['coach']],
 ['arqueros','Arqueros','Agregar y editar fichas.',['coach']],
 ['eventos','Eventos y competencias','Crear, editar y cerrar eventos, controles y competencias.',['coach']],
 ['finanzas','Dinero y reportes','Resúmenes, costos, anular pagos y ventas, como el Dueño.',['admin']]
] as const
export const permissionsFor=(role:string)=>permissions.filter(p=>(p[3] as readonly string[]).includes(role))
let extra:readonly string[]=[]
export const setExtra=(next:readonly string[])=>{extra=next}
const may=(permission:string)=>extra.includes(permission)

export function rights(role:string){
 const owner=roles.slice(0,2).includes(role),manager=roles.slice(0,3).includes(role)
 return {
  billing:manager||may('mensualidades'),
  // Resúmenes de dinero y cambios a lo que se debe; el Administrador solo registra pagos.
  finance:owner||may('finanzas'),
  remove:owner,
  toggle:manager,
  archers:manager||may('arqueros'),
  events:manager||may('eventos'),
  credit:manager||may('cuentas')
 }
}
const coachPages=['arqueros','asistencia','semana','controles','competencias','evaluaciones','calendario','cumpleanos']
const extraPages:Record<string,string[]>={vender:['tienda'],cuentas:['tienda'],inventario:['productos','inventario'],mensualidades:['mensualidades','familias']}
export function canVisitPage(role:string,page:string){
 if(page==='usuarios')return role==='Dueño'||role==='Superadministrador'
 if(rights(role).toggle)return true
 const base=role==='Entrenador'?coachPages:role==='Tienda'?['tienda']:null
 return !!base&&(base.includes(page)||extra.some(p=>extraPages[p]?.includes(page)))
}
export type Group='archers'|'coaches'|'meets'|'events'|'users'
export const storeKey=(group:Group)=>base+group+'.v1'
export type Entry={id:string,inactive?:boolean}
export function records<T extends Entry>(group:Group,db:Storage=store):T[]{
 const items=JSON.parse(db.getItem(storeKey(group))??'[]')
 if(!Array.isArray(items))throw Error()
 return items
}

export function prepare(db:Storage,group:Group,id:string,toggle:boolean){
 const changes=new Map<string,string>()
 const items=records<Entry>(group,db)
 const target=items.find(x=>x.id===id)
 if(!target)throw Error('Registro no disponible')
 const details:string[]=[]
 if(toggle){
  if(group==='events'||group==='meets')throw Error()
  changes.set(storeKey(group),JSON.stringify(items.map(x=>x.id===id?{...x,inactive:!x.inactive}:x)))
 }else{
  if(group==='archers'){
   const payments=JSON.parse(db.getItem(base+'payments.v1')??'[]') as {id:string}[]
   if(payments.some(p=>p.id===id))throw Error('Tiene pagos registrados. Desactiva al arquero para conservar su historial.')
   const dates=new Set<string>()
   for(let i=0;i<db.length;i++){
    const k=db.key(i)!
    if(!k.startsWith(base+'attendance.v'))continue
    const visits:Visit[]=JSON.parse(db.getItem(k)!)
    const kept=visits.filter(v=>v.archerId!==id)
    if(kept.length!==visits.length){
     dates.add(k.split('.').pop()!)
     changes.set(k,JSON.stringify(kept))
    }
   }
   details.push(dates.size+' días con asistencia')
  }
  if(group==='archers'||group==='coaches'){
   const events=records<Meet>('meets',db)
   const related=events.filter(e=>group==='archers'?e.rows.some(r=>r.id===id):e.coach===id)
   if(group==='archers'){
    details.push(related.filter(e=>e.kind==='Control').length+' controles',related.filter(e=>e.kind==='Competencia').length+' competencias')
    details.push('Se borrarán su equipo, sus asistencias y sus resultados. Los eventos y los demás arqueros se conservarán.')
   }else details.push('Se quitará su asignación en '+related.length+' eventos. Los resultados y las cuentas se conservarán.')
   if(related.length)changes.set(storeKey('meets'),JSON.stringify(events.map(e=>group==='archers'?
     {...e,rows:e.rows.filter(r=>r.id!==id)}:e.coach===id?{...e,coach:''}:e)))
  }
  if(group==='meets'){
   const rows=(target as Meet).rows
   details.push(rows.length+' convocados',rows.filter(r=>r.score!==''||r.place).length+' resultados que se borrarán de Evaluaciones')
  }
  changes.set(storeKey(group),JSON.stringify(items.filter(x=>x.id!==id)))
 }
 return {changes:[...changes],details,original:JSON.stringify(target)}
}
export function canChange(role:string,group:Group){
 const allowed=rights(role)
 return group==='archers'?allowed.archers:group==='events'||group==='meets'?allowed.events:allowed.toggle
}
export function apply(db:Storage,group:Group,id:string,toggle:boolean,role:string,plan:ReturnType<typeof prepare>){
 if(!(toggle?canChange(role,group):rights(role).remove))throw Error()
 if(JSON.stringify(prepare(db,group,id,toggle))!==JSON.stringify(plan))throw Error()
 const before=new Map<string,string>()
 try{
  for(const [k,v] of plan.changes){
   before.set(k,db.getItem(k)!)
   db.setItem(k,v)
  }
 }catch(error){
  for(const [k,v] of [...before].reverse())if(db.getItem(k)!==v)db.setItem(k,v)
  throw error
 }
}
