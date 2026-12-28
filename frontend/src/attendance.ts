import {base} from './scope.ts'
import {store} from './memory.ts'
export type Visit = {
  archerId: string
  field: string
}

export function summarize(visits: Visit[]) {
  const unique = (field?: Visit['field']) =>
    new Set(visits.filter(v => !field || v.field === field).map(v => v.archerId)).size
  const counts:Record<string,number>={ARCUM:0,UAT:0}
  for(const id of new Set(visits.map(v=>v.field)))counts[id]=unique(id)
  return {...counts,total:unique()} as Record<string,number>
}

export function offset(date: Date, days: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
}

export const dateKey=(date:Date)=>[date.getFullYear(),date.getMonth()+1,date.getDate()].map(n=>String(n).padStart(2,'0')).join('-')
export const keyFor=(day:string)=>base+'attendance.v2.'+day
export function visitsOn(day:string):Visit[]{
 const rows=JSON.parse(store.getItem(keyFor(day))??store.getItem(base+'attendance.v1.'+day)??'[]')
 if(!Array.isArray(rows)||rows.some(v=>!v?.archerId||typeof v.field!=='string'||!v.field))throw Error()
 return daily(rows)
}
// La versión anterior añadía la última marca al final.
export function daily(rows:Visit[]):Visit[]{
 const latest=new Map<string,Visit>()
 for(const {archerId,field} of rows)latest.set(archerId,{archerId,field})
 return [...latest.values()]
}
export function change(rows:Visit[],visit:Visit,present:boolean){
 const rest=rows.filter(v=>v.archerId!==visit.archerId)
 return present?[...rest,visit]:rest
}
// Quién sí y quién no. Un inactivo cuenta solo si ese día asistió; las fichas borradas no cuentan.
export function tally<T extends {id:string,inactive?:boolean}>(list:T[],visits:Visit[]){
 const here=new Set(visits.map(v=>v.archerId))
 const yes=list.filter(a=>here.has(a.id)),no=list.filter(a=>!here.has(a.id)&&!a.inactive)
 return {yes,no,total:yes.length+no.length}
}

export function recordedDays(keys:string[],prefix:string){
 const days=keys.flatMap(k=>k.startsWith(prefix)?/^attendance\.v[12]\.(\d{4}-\d{2}-\d{2})$/.exec(k.slice(prefix.length))?.[1]??[]:[])
 return [...new Set(days)].sort().reverse()
}
