// Cuentas de mensualidades. Los importes van en centavos.
export type Payment={id:string,month:string,date:string,amount:number,method:string,rate:number,partial?:boolean}
export type Status='Pendiente'|'Abonada'|'Pagada'|'Exenta'|'Sin cuota'

// La mensualidad que de verdad se cobra, ya con el descuento de la beca.
export function netFee(info:Record<string,string>){
 const fee=info.Mensualidad,off=Math.min(100,Math.max(0,Number(info.BecaDescuento)||0))
 return fee&&off?String(Math.round(Number(fee)*(100-off))/100):fee
}

// Meses que no se le cobran a un arquero (por ejemplo, avisó que no iría).
export const skipped=(info:Record<string,string>,month:string)=>(info.SinCobro??'').split(',').includes(month)
export function toggleSkip(info:Record<string,string>,month:string){
 const months=(info.SinCobro??'').split(',').filter(Boolean)
 return (months.includes(month)?months.filter(m=>m!==month):[...months,month].sort()).join(',')
}

// Monto puesto a mano para un mes. Se cobra tal cual, sin recargo.
const amounts=(info:Record<string,string>)=>(info.Cuotas??'').split(',').filter(Boolean).map(x=>x.split(':'))
export const monthAmount=(info:Record<string,string>,month:string)=>amounts(info).find(x=>x[0]===month)?.[1]
export function setMonthAmount(info:Record<string,string>,month:string,amount?:string){
 const rest=amounts(info).filter(x=>x[0]!==month)
 return (amount===undefined?rest:[...rest,[month,amount]]).map(x=>x.join(':')).sort().join(',')
}

export function rate(month:string,date:string){
 const day=date.slice(0,7)<month?0:date.slice(0,7)>month?16:Number(date.slice(-2))
 return day<=5?0:day<=10?20:day<=15?30:50
}

// Cada abono cubre su parte de la cuota; el recargo de hoy se aplica solo a lo que falta.
export function account(fee:string|undefined,month:string,date:string,payments:Payment[],fixed?:string){
 if(fixed!==undefined){
  const total=Math.round(Number(fixed)*100),paid=payments.reduce((sum,p)=>sum+p.amount,0),due=Math.max(0,total-paid)
  const status:Status=!total&&!paid?'Exenta':!due?'Pagada':paid?'Abonada':'Pendiente'
  return {paid,due,status,rate:0}
 }
 const cents=Math.round(Number(fee)*100),r=rate(month,date)
 const paid=payments.reduce((sum,p)=>sum+p.amount,0)
 const settled=payments.some(p=>!p.partial)
 const left=cents-payments.reduce((sum,p)=>sum+p.amount*100/(100+p.rate),0)
 const valid=!!fee&&Number.isFinite(cents)&&cents>=0
 const due=settled||!valid||left<1?0:Math.round(left*(100+r)/100)
 const status:Status=settled?'Pagada':!valid?'Sin cuota':!cents?'Exenta':!due?'Pagada':paid?'Abonada':'Pendiente'
 return {paid,due,status,rate:r}
}

// El movimiento a guardar, o null si la cantidad no se puede cobrar.
export function pay(id:string,month:string,date:string,method:string,fee:string|undefined,payments:Payment[],amount:number,fixed?:string):Payment|null{
 const {due,rate}=account(fee,month,date,payments,fixed)
 if(!Number.isInteger(amount)||amount<=0||amount>due)return null
 return {id,month,date,amount,method,rate,partial:amount<due}
}

// La cuenta de un arquero en un mes: la usan Mensualidades y la Vista general.
export function monthBill(info:Record<string,string>,month:string,date:string,history:Payment[]){
 const fixed=monthAmount(info,month),bill=account(netFee(info),month,date,history,fixed),skip=skipped(info,month)&&bill.status!=='Pagada'
 return {fixed,...bill,skip,...(skip?{due:0,status:'No se cobra' as const}:{})}
}
