import {useState} from 'react'
import {Download,ArrowLeft} from 'lucide-react'
import {academy} from '../academy'
import {categories} from '../Categories'
import {eventResults,type ReportPerson} from './eventResults'
import type {Meet} from './model'
import PaginatedList from '../Pagination'

export default function EventResults({event,people,close}:{event:Meet,people:ReportPerson[],close:()=>void}){
 const report=eventResults(event,people,categories())
 const [busy,wait]=useState(false),[message,tell]=useState('')
 async function download(){
  wait(true);tell('')
  try{
   const {eventPdf}=await import('./eventPdf')
   const bytes=await eventPdf(event,people,categories(),academy().name)
   const url=URL.createObjectURL(new Blob([new Uint8Array(bytes).buffer],{type:'application/pdf'}))
   const link=document.createElement('a')
   link.href=url;link.download=(event.kind+'-'+event.day+'-'+event.title).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9-]+/g,'-').slice(0,120)+'.pdf'
   document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)
  }catch(error){tell('No se pudo generar el PDF. '+(error as Error).message)}finally{wait(false)}
 }
 return <>
  <div className="heading"><div><small>{event.kind} · Solo lectura</small><h1>Resultados generales</h1></div>
   <div className="flex flex-wrap gap-2"><button type="button" className="soft" onClick={close}><ArrowLeft size={17}/>Volver</button><button type="button" className="primary" disabled={busy} onClick={()=>void download()}><Download size={17}/>{busy?'Generando…':'Descargar PDF'}</button></div>
  </div>
  {message&&<p role="alert">{message}</p>}
  <section><h2>{event.title}</h2><small>{academy().name} · {event.day.split('-').reverse().join('/')} {event.time} · {event.site}</small>
   <div className="tiles mt-4">
    {[[report.total,'Convocados'],[report.captured,'Resultados capturados'],[report.pending,'Pendientes'],[report.hasSpecific?'Por grupo':report.minimum===undefined?'—':report.minimum,'Marca mínima']].map(([value,label])=><div className="rounded-xl bg-slate-50 p-4" key={label}><strong className="text-2xl">{value}</strong><small>{label}</small></div>)}
   </div>
   {report.hasSpecific||report.minimum!==undefined?<p className="mt-4 text-sm"><strong className="text-red-800">{report.below} por debajo de la marca mínima.</strong> Es una referencia de entrenamiento; no bloquea la participación ni el guardado. Los pendientes no se evalúan.</p>:<small className="mt-4">No se definió una marca mínima para este evento. Puedes agregarla al editarlo.</small>}
  </section>
  <PaginatedList items={report.groups.flatMap(group=>group.rows.map(row=>({group:group.name,row})))} resetKey={event.id} label="Resultados generales">{page=>report.groups.filter(group=>page.some(item=>item.group===group.name)).map(group=><section key={group.name}>
   <div className="heading"><h2>{group.name}</h2><small>{group.rows.length} convocados · {report.year}</small></div>
   <div className="overflow-x-auto"><table><thead><tr><th>Arquero</th><th>Modalidad</th><th>Distancia</th><th>Puntos</th>{event.kind==='Competencia'&&<th>Lugar</th>}<th>Marca mínima</th></tr></thead>
    <tbody>{page.filter(item=>item.group===group.name).map(({row})=><tr key={row.id} className={row.belowMinimum?'below-minimum':undefined}>
     <td><strong>{row.name}</strong></td><td>{row.mode}</td><td>{row.distance}</td><td>{row.captured?row.score+' / '+row.max:row.pending?'Pendiente':'Revisar puntaje'}</td>
     {event.kind==='Competencia'&&<td>{row.place||'—'}</td>}<td><span className={row.belowMinimum?'font-semibold text-red-800':row.mark==='Cumple'?'font-medium text-emerald-700':'text-slate-500'}>{row.minimum!==undefined&&row.minimum+' pts · '}{row.mark}</span></td>
    </tr>)}</tbody></table></div>
  </section>)}</PaginatedList>
  {!report.total&&<section><p className="empty">Este evento todavía no tiene convocados.</p></section>}
  <small className="mt-4">Se muestran las puntuaciones y lugares registrados, sin generar una clasificación automática entre distintas modalidades o distancias.</small>
 </>
}
