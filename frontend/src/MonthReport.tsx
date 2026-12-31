import {useState} from 'react'
import DateField from './DateField'
import {dateKey} from './attendance'
import {fail} from './popup'
import {shopReport,type ReportPeriod} from './shop'
import * as data from './shopData'

export default function MonthReport(){
 const today=dateKey(new Date()),current=today.slice(0,7)
 const [kind,select]=useState<'month'|'today'|'day'>('month')
 const [month,pick]=useState(current)
 const [day,choose]=useState(today)
 const [busy,wait]=useState(false)
 async function download(){
  wait(true)
  try{
   const now=dateKey(new Date())
   const period:ReportPeriod=kind==='month'?{kind:'month',value:month}:{kind:'day',value:kind==='today'?now:day}
   if(!period.value||period.value>(period.kind==='month'?now.slice(0,7):now))throw Error('Revisa la fecha del reporte.')
   const {shopPdf}=await import('./shopPdf')
   const bytes=await shopPdf(shopReport(period,data.monthSales(period.value.slice(0,7)),data.readAccounts(),data.readCosts()),now)
   const link=document.createElement('a')
   link.href=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:'application/pdf'}))
   link.download='ARCM-tienda-'+period.value+'.pdf'
   document.body.append(link);link.click();link.remove()
   setTimeout(()=>URL.revokeObjectURL(link.href),60000)
  }catch{fail('No se pudo generar el PDF. Inténtalo otra vez.')}
  finally{wait(false)}
 }
 return <section>
  <h2>Generar reporte</h2>
  <form className="report-fields" onSubmit={e=>{e.preventDefault();if(!busy)void download()}}>
   <label>Tipo de reporte<select value={kind} onChange={e=>select(e.target.value as typeof kind)} disabled={busy}>
    <option value="month">Mensual</option><option value="today">Hoy</option><option value="day">Día específico</option>
   </select></label>
   {kind==='month'&&<label>Mes<DateField required type="month" value={month} max={current} disabled={busy} onChange={e=>pick(e.target.value)}/></label>}
   {kind==='day'&&<label>Fecha<DateField required value={day} max={today} disabled={busy} onChange={e=>choose(e.target.value)}/></label>}
   {kind==='today'&&<p className="report-today">{data.shortDay(today)}</p>}
   <button className="primary" disabled={busy}>{busy?'Generando…':'Generar PDF'}</button>
  </form>
  <small>Ventas, descuentos, ganancia y abonos del período elegido. Las cuentas por cobrar muestran el saldo actual, no el saldo histórico.</small>
 </section>
}
