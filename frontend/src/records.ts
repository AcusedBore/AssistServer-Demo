import type { Meet } from './sports/model'
import type { Visit } from './attendance'

import {base} from './scope.ts'
import {store} from './memory.ts'
export {base}
export const roles=['Superadministrador','Dueño','Administrador','Entrenador']
export const rights=(role:string)=>({
 billing:['Superadministrador','Dueño','Administrador'].includes(role),
 // Resúmenes de dinero y cambios a lo que se debe; el Administrador solo registra pagos.
 finance:roles.slice(0,2).includes(role),
 remove:roles.slice(0,2).includes(role),
 toggle:roles.slice(0,3).includes(role)
})
export function canVisitPage(role:string,page:string){
 if(page==='usuarios')return role==='Dueño'||role==='Superadministrador'
 return rights(role).toggle||role==='Entrenador'&&['arqueros','asistencia','semana','controles','competencias','evaluaciones','calendario','cumpleanos'].includes(page)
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
export function apply(db:Storage,group:Group,id:string,toggle:boolean,role:string,plan:ReturnType<typeof prepare>){
 const allowed=rights(role)
 if(!(toggle?allowed.toggle:allowed.remove))throw Error()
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
