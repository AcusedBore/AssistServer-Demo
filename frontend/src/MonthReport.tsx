import {useState} from 'react'
import DateField from './DateField'
import {dateKey} from './attendance'
import {fail} from './popup'
import {monthReport} from './shop'
import * as data from './shopData'

export default function MonthReport(){
 const current=dateKey(new Date()).slice(0,7)
 const [month,pick]=useState(current)
 const [busy,wait]=useState(false)
 async function download(){
  wait(true)
  try{
   const {shopPdf}=await import('./shopPdf')
   const bytes=await shopPdf(monthReport(month,data.monthSales(month),data.readAccounts(),data.readCosts()),dateKey(new Date()))
   const link=document.createElement('a')
   link.href=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:'application/pdf'}))
   link.download='ARCM-tienda-'+month+'.pdf'
   document.body.append(link);link.click();link.remove()
   setTimeout(()=>URL.revokeObjectURL(link.href),60000)
  }catch{fail('No se pudo generar el PDF. Inténtalo otra vez.')}
  finally{wait(false)}
 }
 return <section>
  <div className="heading"><h2>Reporte del mes</h2>
   <div className="stock-actions"><label>Mes <DateField required type="month" value={month} max={current} onChange={e=>{if(e.target.value)pick(e.target.value)}}/></label>
    <button className="primary" disabled={busy} onClick={download}>{busy?'Generando…':'Descargar PDF'}</button></div>
  </div>
  <small>Ventas, descuentos, ganancia, abonos recibidos y quién debe.</small>
 </section>
}
