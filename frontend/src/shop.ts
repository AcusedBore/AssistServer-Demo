// Carrito, cuentas por cobrar, costos y reporte del mes. Dinero en centavos.
import {available,type Stock,type Sale} from './stock.ts'

export type Pick={product:string,quantity:number}
export type Discount={kind:'none'|'empleado'|'percent'|'amount',value:number}
export type Line={product:string,code:string,name:string,quantity:number,price:number,discount:number}
export type Payment={id:string,date:string,time:string,amount:number,method:string}
export type Account={id:string,name:string,phone:string,note:string,type:'fiado'|'apartado',lines:Line[],total:number,
 created:string,due:string,next:string,payments:Payment[],cancelled?:boolean}
export type Costs=Record<string,[date:string,cents:number][]>
export const onCredit='A cuenta'

const whole=(n:number,min=0)=>Number.isSafeInteger(n)&&n>=min
const sum=<T>(list:T[],value:(x:T)=>number)=>list.reduce((n,x)=>n+value(x),0)

export function cartTotals(stock:Stock,cart:Pick[],discount:Discount){
 if(!cart.length)throw Error('El carrito está vacío.')
 const lines:Line[]=cart.map(({product,quantity})=>{
  const item=stock.items.find(x=>x.id===product)
  if(!item)throw Error('Un producto del carrito ya no está en la tienda.')
  if(!whole(quantity,1))throw Error('Revisa las piezas de '+item.name+'.')
  if(item.inactive)throw Error(item.name+' está inactivo.')
  if(quantity>available(item))throw Error('No alcanza '+item.name+': quedan '+item.quantity+'.')
  return {product,code:item.code,name:item.name,quantity,price:item.price,discount:0}
 })
 const subtotal=sum(lines,l=>l.quantity*l.price)
 let off=0
 if(discount.kind==='amount'){
  if(!whole(discount.value))throw Error('Escribe un descuento de cero o más.')
  off=Math.min(discount.value,subtotal)
 }else if(discount.kind!=='none'){
  if(!(discount.value>=0&&discount.value<=100))throw Error('El descuento va de 0 a 100%.')
  off=Math.round(subtotal*discount.value/100)
 }
 // Se reparte entre las líneas; los centavos que sobran van a las primeras que aún tengan importe.
 for(const l of lines)l.discount=subtotal?Math.floor(off*l.quantity*l.price/subtotal):0
 let rest=off-sum(lines,l=>l.discount)
 for(const l of lines)if(rest&&l.discount<l.quantity*l.price){l.discount++;rest--}
 return {lines,subtotal,discount:off,total:subtotal-off}
}

const take=(stock:Stock,lines:{product:string,quantity:number}[],sign:1|-1):Stock=>({...stock,items:stock.items.map(item=>{
 const moved=sum(lines.filter(l=>l.product===item.id),l=>l.quantity)
 return moved&&!item.unlimited?{...item,quantity:item.quantity+sign*moved}:item
})})
const asSales=(lines:Line[],ticket:string,method:string,time:string,account?:string):Sale[]=>lines.map((l,i)=>(
 {id:ticket+'-'+i,ticket,product:l.product,code:l.code,name:l.name,quantity:l.quantity,price:l.price,method,time,
  ...l.discount?{discount:l.discount}:{},...account?{account}:{}}))

export function checkout(stock:Stock,sales:Sale[],order:{ticket:string,lines:Pick[],discount:Discount,method:string,time:string}){
 const {lines}=cartTotals(stock,order.lines,order.discount)
 return {stock:take(stock,lines,-1),sales:[...sales,...asSales(lines,order.ticket,order.method,order.time)]}
}

export const paid=(a:Account)=>sum(a.payments,p=>p.amount)
export const balance=(a:Account)=>a.total-paid(a)
export const statusOf=(a:Account,today:string)=>a.cancelled?'cancelada':!balance(a)?'pagada':a.due&&a.due<today?'vencida':'pendiente'
// Día en que quedó anotada la venta: el de entrega (fiado) o el del último abono (apartado ya pagado).
export const saleDay=(a:Account)=>a.type==='fiado'?a.created:balance(a)?undefined:a.payments.at(-1)?.date??a.created

function checkPayment(amount:number,left:number){
 if(!whole(amount,1))throw Error('Escribe cuánto abona.')
 if(amount>left)throw Error('El abono pasa de lo que falta.')
}

export function openAccount(stock:Stock,sales:Sale[],accounts:Account[],order:{id:string,name:string,phone:string,note:string,
 type:'fiado'|'apartado',lines:Pick[],discount:Discount,due:string,next:string,first?:{amount:number,method:string},today:string,time:string}){
 const name=order.name.trim()
 if(!name)throw Error('Escribe el nombre de la persona.')
 const {lines,total}=cartTotals(stock,order.lines,order.discount)
 if(order.first)checkPayment(order.first.amount,total)
 const account:Account={id:order.id,name,phone:order.phone.trim(),note:order.note.trim(),type:order.type,lines,total,
  created:order.today,due:order.due,next:order.next,
  payments:order.first?[{id:order.id+'-p0',date:order.today,time:order.time,...order.first}]:[]}
 const delivered=order.type==='fiado'||!balance(account)
 return {stock:take(stock,lines,-1),accounts:[...accounts,account],
  sales:delivered?[...sales,...asSales(lines,order.id,onCredit,order.time,order.id)]:sales}
}

// sales son las del día del abono: un apartado se anota como venta al terminar de pagarse.
export function pay(sales:Sale[],accounts:Account[],id:string,payment:Payment,next:string){
 const account=accounts.find(x=>x.id===id)
 if(!account||account.cancelled)throw Error('Esa cuenta ya no está abierta.')
 checkPayment(payment.amount,balance(account))
 const updated={...account,next,payments:[...account.payments,payment]}
 const delivers=updated.type==='apartado'&&!balance(updated)
 return {accounts:accounts.map(x=>x.id===id?updated:x),
  sales:delivers?[...sales,...asSales(updated.lines,id,onCredit,payment.time,id)]:sales}
}

// sales son las del día de saleDay(cuenta).
export function cancelAccount(stock:Stock,sales:Sale[],accounts:Account[],id:string){
 const account=accounts.find(x=>x.id===id)
 if(!account||account.cancelled)throw Error('Esa cuenta ya no se puede cancelar.')
 return {stock:take(stock,account.lines,1),
  sales:sales.map(s=>s.account===id?{...s,voided:true}:s),
  accounts:accounts.map(x=>x.id===id?{...x,cancelled:true}:x)}
}

export function setCost(costs:Costs,product:string,cents:number,today:string):Costs{
 if(!whole(cents))throw Error('Escribe un costo de cero o más.')
 const list=costs[product]??[]
 if(list.at(-1)?.[1]===cents)return costs
 return {...costs,[product]:[...list.filter(([date])=>date!==today),[today,cents]]}
}
export const costAt=(costs:Costs,product:string,day:string)=>costs[product]?.filter(([date])=>date<=day).at(-1)?.[1]

export type ReportPeriod={kind:'month'|'day',value:string}
export function shopReport(period:ReportPeriod,sales:Record<string,Sale[]>,accounts:Account[],costs:Costs){
 const format=period.kind==='month'?/^\d{4}-\d{2}$/:/^\d{4}-\d{2}-\d{2}$/
 const first=period.value+(period.kind==='month'?'-01':'')
 const date=new Date(first+'T12:00:00Z')
 if(!format.test(period.value)||!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==first)throw Error('Elige un mes o una fecha válida.')
 const includes=(day:string)=>period.kind==='day'?day===period.value:day.startsWith(period.value+'-')
 const report={period,sold:0,pieces:0,discounts:0,cost:0,profit:0,withoutCost:0,received:0,
  cash:{} as Record<string,number>,installments:{} as Record<string,number>,
  days:[] as {day:string,pieces:number,sold:number}[],
  products:[] as {code:string,name:string,pieces:number,sold:number,profit:number,complete:boolean}[],
  owing:accounts.filter(a=>!a.cancelled&&balance(a)>0).sort((a,b)=>(a.due||'9').localeCompare(b.due||'9')),
  cancelled:accounts.filter(a=>a.cancelled&&a.payments.some(p=>includes(p.date)))
   .map(a=>({...a,paidInPeriod:sum(a.payments.filter(p=>includes(p.date)),p=>p.amount)}))}
 const products=new Map<string,typeof report.products[number]>()
 const add=(map:Record<string,number>,key:string,n:number)=>{map[key]=(map[key]??0)+n;report.received+=n}
 for(const day of Object.keys(sales).filter(includes).sort()){
  const total={day,pieces:0,sold:0}
  for(const sale of sales[day]){
   if(sale.voided)continue
   const amount=sale.quantity*sale.price-(sale.discount??0),cost=costAt(costs,sale.product,day)
   const row=products.get(sale.product)??{code:sale.code,name:sale.name,pieces:0,sold:0,profit:0,complete:true}
   products.set(sale.product,row)
   row.pieces+=sale.quantity;row.sold+=amount;total.pieces+=sale.quantity;total.sold+=amount
   report.discounts+=sale.discount??0
   if(cost===undefined){report.withoutCost+=amount;row.complete=false}
   else{report.cost+=cost*sale.quantity;report.profit+=amount-cost*sale.quantity;row.profit+=amount-cost*sale.quantity}
   if(sale.method!==onCredit)add(report.cash,sale.method,amount)
  }
  if(total.pieces){report.days.push(total);report.pieces+=total.pieces;report.sold+=total.sold}
 }
 for(const account of accounts)for(const p of account.payments)if(includes(p.date))add(report.installments,p.method,p.amount)
 report.products=[...products.values()].sort((a,b)=>b.sold-a.sold)
 return report
}

// Compatibilidad con quienes ya generan el reporte mensual.
export function monthReport(month:string,sales:Record<string,Sale[]>,accounts:Account[],costs:Costs){
 return {month,...shopReport({kind:'month',value:month},sales,accounts,costs)}
}

// Lo que sobra (o falta, si es negativo). Sin capturar lo recibido se toma como pago exacto.
export const changeFor=(total:number,received?:number)=>received===undefined?0:received-total

export type Ticket={id:string,day:string,folio:string,time:string,method:string,client:string,lines:Sale[],total:number,voided:boolean}
// Una venta por ticket. El folio es la fecha y el número de venta de ese día.
export function tickets(days:Record<string,Sale[]>,from:string,to:string,accounts:{id:string,name:string}[]){
 const list:Ticket[]=[]
 for(const day of Object.keys(days).filter(d=>d>=from&&d<=to).sort()){
  const found=new Map<string,Sale[]>()
  for(const sale of days[day]){
   const id=sale.ticket??sale.id
   found.set(id,[...found.get(id)??[],sale])
  }
  const [y,m,d]=day.split('-')
  let n=0
  for(const [id,lines] of found){
   const kept=lines.filter(l=>!l.voided)
   list.push({id,day,folio:d+m+y.slice(2)+'-'+(++n),time:lines[0].time,method:lines[0].method,
    client:accounts.find(a=>a.id===lines[0].account)?.name??'Público en general',lines,
    total:sum(kept,l=>l.quantity*l.price-(l.discount??0)),voided:!kept.length})
  }
 }
 return list.sort((a,b)=>(b.day+b.time).localeCompare(a.day+a.time))
}
