// Tickets de venta: una tarjeta por venta, con búsqueda entre dos fechas.
import DateField from './DateField'
import {useState} from 'react'
import {commit} from './cloud'
import {dateKey} from './attendance'
import {ask,fail} from './popup'
import PaginatedList from './Pagination'
import {totals,voidSale} from './stock'
import {tickets} from './shop'
import * as data from './shopData'

// El Administrador solo ve el día de hoy; las fechas son del Dueño y Consulta.
export default function Tickets({owner,refresh}:{owner:boolean,refresh:()=>void}){
 const today=dateKey(new Date())
 const [range,set]=useState([today,today])
 const [from,to]=owner?range:[today,today]
 const days=data.monthSales('')
 const list=tickets(days,from,to,data.readAccounts())
 const sum=totals(list.flatMap(t=>t.lines))
 const one=from===to
 const title=one?from===today?'Vendido hoy':'Vendido el '+data.shortDay(from):'Vendido del '+data.shortDay(from)+' al '+data.shortDay(to)
 return <section>
  <div className="heading"><h2>{title}</h2>
   {owner&&<div className="date-range">
    <label>Desde<DateField required value={from} max={to} onChange={e=>{if(e.target.value)set([e.target.value,e.target.value>to?e.target.value:to])}}/></label>
    <label>Hasta<DateField required value={to} min={from} max={today} onChange={e=>{if(e.target.value)set([from,e.target.value])}}/></label>
   </div>}
  </div>
  <div className="day-totals">
   <div><span>Ventas</span><p>{list.filter(t=>!t.voided).length}</p></div>
   <div><span>Piezas</span><p>{sum.pieces}</p></div>
   <div><span>Dinero vendido</span><p>{data.money(sum.cents)}</p><small>{Object.entries(sum.methods).map(([name,amount])=>name+' '+data.money(amount)).join(' · ')}</small></div>
  </div>
  <PaginatedList compact items={list} resetKey={from+to} label="Tickets">{page=><ul className="tickets">{page.map(ticket=><li key={ticket.day+ticket.id} className={ticket.voided?'voided':''}>
   <header><strong>Folio {ticket.folio}</strong><span className="sale-amount">{data.money(ticket.total)}</span></header>
   <small>{data.shortDay(ticket.day)} {ticket.time} · {ticket.method} · {ticket.client}{ticket.voided?' · Anulada':''}</small>
   <ul>{ticket.lines.map(sale=><li key={sale.id} className={sale.voided?'voided':''}>
    <span>{sale.quantity} × {sale.name}</span>
    <span className="sale-amount">{data.money(sale.quantity*sale.price-(sale.discount??0))}</span>
    {owner&&!sale.voided&&!sale.account&&<button className="text-red-700" onClick={async()=>{
     if(!await ask('¿Anular la venta de '+sale.quantity+' × '+sale.name+'?'))return
     commit(()=>{
      const next=voidSale(data.readStock('products'),data.readSales(ticket.day),sale.id)
      return [data.saveStock('products',next.stock),data.saveSales(ticket.day,next.sales)]
     },true).then(refresh).catch(error=>void fail('No se pudo guardar. '+(error as Error).message))
    }}>Anular</button>}
   </li>)}</ul>
  </li>)}</ul>}</PaginatedList>
  {!list.length&&<p className="empty">{one?'Sin ventas este día.':'Sin ventas en esas fechas.'}</p>}
 </section>
}
