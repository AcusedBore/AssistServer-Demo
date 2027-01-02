// Capturas hechas sin internet y cómo se aplican sobre lo que hay en la base al volver.
import {monthlyAccount,payMonth,type Payment} from '../fees.ts'

export type Op={academy?:string}&(
 {kind:'attendance',id:string,day:string,archerId:string,field:string,present:boolean,seen:string|null}|
 {kind:'score',id:string,meetId:string,archerId:string,score:string,place:string,seenScore:string,seenPlace:string}|
 {kind:'payment',id:string,archerId:string,month:string,date:string,method:string,amount:number})
export type Outcome={status:'done'|'same'|'conflict',value?:any,reason?:string,locked?:boolean,due?:number}
export const docKey=(op:Op)=>op.kind==='attendance'?'attendance.v2.'+op.day:op.kind==='score'?'meets.v1':'payments.v1'

const conflict=(reason:string,due?:number):Outcome=>({status:'conflict',reason,due})

export function apply(op:Op,data:any,{force=false,info}:{force?:boolean,info?:Record<string,string>}={}):Outcome{
 const list:any[]=data??[]
 if(op.kind==='attendance'){
  const current=list.find(v=>v.archerId===op.archerId)?.field??null,target=op.present?op.field:null
  if(current===target)return {status:'same'}
  if(!force&&current!==null&&current!==op.seen)return conflict('Otro equipo marcó la asistencia en '+current+'.')
  const rest=list.filter(v=>v.archerId!==op.archerId)
  return {status:'done',value:op.present?[...rest,{archerId:op.archerId,field:op.field}]:rest}
 }
 if(op.kind==='score'){
  const meet=list.find(m=>m.id===op.meetId),row=meet?.rows.find((r:any)=>r.id===op.archerId)
  if(!row)return conflict('El evento o el convocado ya no está en la base.')
  const place=meet.kind==='Competencia'?op.place:row.place
  if(row.score===op.score&&row.place===place)return {status:'same'}
  if(meet.closed)return {status:'conflict',locked:true,reason:'Evento cerrado. La captura queda pendiente hasta que se reabra.'}
  if(!force&&((row.score!==''&&row.score!==op.seenScore&&row.score!==op.score)||(row.place&&row.place!==op.seenPlace&&row.place!==place)))
   return conflict('Ya hay otro resultado capturado: '+row.score+(row.place?', lugar '+row.place:'')+'.')
  return {status:'done',value:list.map(m=>m!==meet?m:{...meet,rows:meet.rows.map((r:any)=>r!==row?r:{...row,score:op.score,place})})}
 }
 const payments=list as (Payment&{ref?:string})[]
 if(payments.some(p=>p.ref===op.id))return {status:'same'}
 if(!info)return conflict('La ficha del arquero ya no está en la base.')
 const history=payments.filter(p=>p.id===op.archerId&&p.month===op.month)
 const {due}=monthlyAccount(info,op.month,op.date,history)
 if(op.amount>due&&!(force&&due))return conflict(due?'El pago pasa de lo que se debe.':'Ese mes ya no tiene nada por cobrar.',due)
 const movements=payMonth(op.archerId,info,op.month,op.date,op.method,history,Math.min(op.amount,due))
 if(!movements)return conflict('No se pudo calcular el pago.',due)
 return {status:'done',value:[...payments,...movements.map(m=>({...m,ref:op.id}))]}
}

// Una captura nueva sobre lo mismo sustituye a la pendiente; los pagos nunca se sustituyen.
const target=(o:Op)=>o.academy+(o.kind==='attendance'?o.day+o.archerId:o.kind==='score'?o.meetId+o.archerId:o.id)
export function replace(ops:Op[],next:Op):Op[]{
 const old=ops.find(o=>o.kind===next.kind&&target(o)===target(next))
 const kept=old?.kind==='attendance'&&next.kind==='attendance'?{...next,seen:old.seen}:
  old?.kind==='score'&&next.kind==='score'?{...next,seenScore:old.seenScore,seenPlace:old.seenPlace}:next
 return [...ops.filter(o=>o!==old),kept]
}
