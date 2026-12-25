import { useState } from 'react'
import { ChartColumn } from 'lucide-react'
import { read } from './archers/model'
import { academy, labels } from './academy'
import { offset, summarize, dateKey, visitsOn } from './attendance'

const format = (day: Date, options: Intl.DateTimeFormatOptions) =>
  day.toLocaleDateString('es-MX', options)

// Con onPick, tocar un día lo elige en la pantalla de asistencia; sin él, muestra su lista aquí.
export default function WeekChart({date,onPick}: {date: Date, onPick?: (day:string)=>void}) {
  const [back, setBack] = useState(0)
  const [index, setIndex] = useState(6)

  const day = (i:number) => offset(date,i-6-back)
  const week = Array.from({length:7},(_,i)=>summarize(visitsOn(dateKey(day(i)))))
  const selected = week[index]
  const [expanded,show]=useState(false)
  const people=new Map(read().map(a=>[a.id,a.info.Nombre+' '+a.info.Apellidos]))
  const places=new Map(academy().places.map(p=>[p.id,p.name]))
  const present=visitsOn(dateKey(day(index))).map(v=>({...v,name:people.get(v.archerId)||'Sin ficha'})).sort((a,b)=>a.name.localeCompare(b.name,'es'))
  const limit = Math.max(1,...week.map(d=>d.total))
  return <section id="semana" className="chart">
    <div className="heading">
      <h2><ChartColumn/>Asistencia semanal</h2>
      <select aria-label="Periodo" value={back} onChange={e=>setBack(Number(e.target.value))}>
        <option value={0}>Últimos 7 días</option>
        <option value={7}>7 días anteriores</option>
      </select>
    </div>
    <div className="bars">
      {week.map((d,i)=><button key={i} aria-pressed={index===i} onClick={()=>{setIndex(i);if(onPick)onPick(dateKey(day(i)));else show(true)}}
        aria-label={format(day(i),{dateStyle:'long'})+', '+d.total+' arqueros'}>
        <b>{d.total}</b>
        <i style={{height:120*d.total/limit}} />
        {format(day(i),{weekday:'short'}).replace('.','')}
      </button>)}
    </div>
    <div className="detail flex-wrap" aria-live="polite">
      <strong>{format(day(index),{day:'numeric',month:'short'})}</strong>
      {labels(selected).map(s=><span key={s}>{s}</span>)}
    </div>
    {!onPick&&<button className="mt-3 text-blue-700 font-medium" aria-expanded={expanded} onClick={()=>show(!expanded)}>{expanded?'Ocultar lista':'Ver lista del día'}</button>}
    {!onPick&&expanded&&<div className="max-h-64 overflow-auto" aria-live="polite">
     {!present.length&&<p>Sin asistencias este día.</p>}
     {present.map(v=><div className="flex justify-between gap-3 border-b border-slate-100 py-2" key={v.archerId}><span>{v.name}</span><strong>{places.get(v.field)||v.field}</strong></div>)}
    </div>}
  </section>
}
