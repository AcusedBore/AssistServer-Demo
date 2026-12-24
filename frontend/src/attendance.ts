export type Visit = {
  archerId: string
  field: 'ARCUM' | 'UAT'
  shift: 'mañana' | 'tarde'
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
export const keyFor=(day:string)=>'assistserver.arcum.attendance.v1.'+day
export function visitsOn(day:string):Visit[]{
 const rows=JSON.parse(localStorage.getItem(keyFor(day))??'[]')
 if(!Array.isArray(rows)||rows.some(v=>!v?.archerId||!['mañana','tarde'].includes(v.shift)||!['ARCUM','UAT'].includes(v.field)))throw Error()
 return rows
}
export function change(rows:Visit[],visit:Visit,present:boolean){
 const rest=rows.filter(v=>v.archerId!==visit.archerId||v.shift!==visit.shift)
 return present?[...rest,visit]:rest
}
