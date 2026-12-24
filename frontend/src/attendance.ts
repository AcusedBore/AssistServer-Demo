export type Visit = {
  archerId: string
  field: 'ARCUM' | 'UAT'
}

export function summarize(visits: Visit[]) {
  const unique = (field?: Visit['field']) =>
    new Set(visits.filter(v => !field || v.field === field).map(v => v.archerId)).size
  return { total: unique(), ARCUM: unique('ARCUM'), UAT: unique('UAT') }
}

export function offset(date: Date, days: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
}

export const dateKey=(date:Date)=>[date.getFullYear(),date.getMonth()+1,date.getDate()].map(n=>String(n).padStart(2,'0')).join('-')
export const keyFor=(day:string)=>'assistserver.arcum.attendance.v2.'+day
export function visitsOn(day:string):Visit[]{
 const rows=JSON.parse(localStorage.getItem(keyFor(day))??localStorage.getItem('assistserver.arcum.attendance.v1.'+day)??'[]')
 if(!Array.isArray(rows)||rows.some(v=>!v?.archerId||!['ARCUM','UAT'].includes(v.field)))throw Error()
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
