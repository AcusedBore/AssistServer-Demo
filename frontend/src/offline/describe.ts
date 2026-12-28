import type {Op} from './ops'
import type {Kit} from './kit'

export const money=(n:number)=>(n/100).toLocaleString('es-MX',{style:'currency',currency:'MXN'})
const shortDay=(day:string)=>day.split('-').reverse().join('/')
export function describe(op:Op,kit?:Kit){
 const name=kit?.archers.find(a=>a.id===op.archerId)?.name??'Arquero'
 if(op.kind==='payment')return 'Pago de '+money(op.amount)+' · '+name+' · '+op.month+' · '+op.method
 if(op.kind==='score')return 'Resultado · '+name+' · '+(kit?.meets.find(m=>m.id===op.meetId)?.title??'evento')+' · '+(op.score||'sin puntos')+(op.place?' · lugar '+op.place:'')
 const place=kit?.places.find(p=>p.id===op.field)?.name??op.field
 return (op.present?'Asistencia en '+place:'Quitar asistencia')+' · '+name+' · '+shortDay(op.day)
}
