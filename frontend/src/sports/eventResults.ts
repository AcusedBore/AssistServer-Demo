import {scored,type Meet} from './model.ts'
import {eventYear,sportsDivision} from './divisions.ts'

export type ReportPerson={id:string,info:Record<string,string>}
export type ReportRange={name:string,min:number}
export function minimumMark(value:string|undefined){
 if(value===undefined||value.trim()===''||!/^\d+$/.test(value.trim()))return undefined
 const n=Number(value)
 return Number.isSafeInteger(n)&&n>=0?n:undefined
}
export function eventResults(event:Meet,people:ReportPerson[],ranges:ReportRange[]){
 const year=eventYear(event.day),minimum=minimumMark(event.minimum)
 const persons=new Map(people.map(p=>[p.id,p]))
 const divisions=[...ranges].sort((a,b)=>a.min-b.min).map(r=>r.name)
 const rank=(division:string)=>{const i=divisions.indexOf(division);return i<0?divisions.length:i}
 const rows=event.rows.map(result=>{
  const person=persons.get(result.id)
  const captured=scored(result),pending=result.score===''
  const belowMinimum=captured&&minimum!==undefined&&Number(result.score)<minimum
  const mark=pending?'Pendiente':!captured?'Revisar':minimum===undefined?'Sin referencia':belowMinimum?'Bajo mínimo':'Cumple'
  return {...result,name:person?[person.info.Nombre,person.info.Apellidos].filter(Boolean).join(' '):'Sin ficha',
   division:sportsDivision(person?.info??{},year,ranges),captured,pending,belowMinimum,mark}
 }).sort((a,b)=>rank(a.division)-rank(b.division)||a.name.localeCompare(b.name,'es'))
 const groups=[...new Set(rows.map(r=>r.division))].map(name=>({name,rows:rows.filter(r=>r.division===name)}))
 return {year,minimum,rows,groups,total:rows.length,captured:rows.filter(r=>r.captured).length,
  pending:rows.filter(r=>r.pending).length,below:rows.filter(r=>r.belowMinimum).length,
  invalid:rows.filter(r=>!r.pending&&!r.captured).length}
}
