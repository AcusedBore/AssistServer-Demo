import {base} from '../scope.ts'
import {store} from '../memory.ts'
export type Kind='Control'|'Competencia'
export type Result={id:string,mode:string,distance:string,score:string,max:string,place:string}
export type Meet={id:string,kind:Kind,closed?:boolean,title:string,day:string,time:string,site:string,coach:string,rows:Result[],minimum?:string,divisionMinimums?:Record<string,{Masculino?:string,Femenino?:string}>}
export const key=base+'meets.v1'
export function meets():Meet[]{
 const data=JSON.parse(store.getItem(key)??'[]')
 if(!Array.isArray(data))throw Error()
 return data
}
export function valid(r:Result){
 return Number.isSafeInteger(+r.max)&&+r.max>0&&(r.score===''||
  (Number.isSafeInteger(+r.score)&&+r.score>=0&&+r.score<=+r.max))
}
export const scored=(r:Result)=>r.score!==''&&valid(r)
export function results(data:Meet[]){
 return data.flatMap(event=>event.rows.filter(scored).map(row=>({
   ...row,event,points:Number(row.score)
 }))).sort((a,b)=>(a.event.day+a.event.time).localeCompare(b.event.day+b.event.time))
}
export function agenda(data:Meet[],date:Date){
 const start=new Date(date.getFullYear(),date.getMonth(),date.getDate())
 return [...data].sort((a,b)=>(a.day+a.time).localeCompare(b.day+b.time)).map(e=>({
   id:e.id,title:e.title,detail:[e.kind,e.site,e.time].filter(Boolean).join(' · '),
   days:Math.round((+new Date(e.day+'T00:00:00')-+start)/86400000)
 }))
}

export function applyScores(event:Meet,changes:Map<string,Pick<Result,'score'|'place'>>):Meet{
 return {...event,rows:event.rows.map(row=>{
   const edit=changes.get(row.id)
   if(!edit)return row
   return {...row,score:edit.score,place:event.kind==='Competencia'?edit.place:row.place}
 })}
}
