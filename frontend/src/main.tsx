import Archers from './archers/Archers'
import { read, upcoming } from './archers/model'
import AppLayout from './layout/AppLayout'
import { Cake, CalendarDays, Users, ChartColumn } from 'lucide-react'
import '@fontsource-variable/outfit'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { offset, summarize } from './attendance'
import { visits, events } from './demo'
import './style.css'

const format = (day: Date, options: Intl.DateTimeFormatOptions) =>
  day.toLocaleDateString('es-MX', options)
const totals = visits.map(summarize)
const today = totals[13]

function Chart({date}: {date: Date}) {
  const [back, setBack] = useState(0)
  const [index, setIndex] = useState(6)
  const week = totals.slice(7-back,14-back)
  const selected = week[index]
  const day = (i:number) => offset(date,i-6-back)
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
      {week.map((d,i)=><button key={i} aria-pressed={index===i} onClick={()=>setIndex(i)}
        aria-label={format(day(i),{dateStyle:'long'})+', '+d.total+' arqueros'}>
        <b>{d.total}</b>
        <i style={{height:120*d.total/limit}} />
        {format(day(i),{weekday:'short'}).replace('.','')}
      </button>)}
    </div>
    <div className="detail" aria-live="polite">
      <strong>{format(day(index),{day:'numeric',month:'short'})}</strong>
      <span>ARCUM · {selected.ARCUM}</span><span>UAT · {selected.UAT}</span>
    </div>
  </section>
}

function Agenda({title,items,date}: {title:string, items:typeof events, date:Date}) {
  return <section id={title.includes('cumpleaños')?'cumpleanos':'eventos'}><h2>{title.includes('cumpleaños')?<Cake/>:<CalendarDays/>}{title}</h2>
    {items.map(item=>{
      const when = offset(date,item.days)
      return <div className="row" key={'id' in item?String(item.id):item.title}>
        <div className="stamp">{when.getDate()}<small>{format(when,{month:'short'})}</small></div>
        <div><strong>{item.title}</strong><small>{item.detail}</small></div>
      </div>
    })}
    {!items.length && <p>Sin registros próximos.</p>}
  </section>
}

function Dashboard(){
  const [date,setDate]=useState(()=>new Date())
  useEffect(()=>{
    const timer=setInterval(()=>setDate(new Date()),60000)
    return ()=>clearInterval(timer)
  },[])
  return <>
    <main id="inicio">
      <div className="heading"><h1>Inicio</h1><span>{format(date,{dateStyle:'full'})}</span></div>
      <div className="grid">
        <section id="asistencia" className="summary">
          <h2><Users/>Asistencia de hoy</h2>
          <div><b>{today.total}</b> arqueros presentes</div>
          <div className="fields"><strong>ARCUM · {today.ARCUM}</strong><strong>UAT · {today.UAT}</strong></div>
          <small>Quien entrena en ambos campos cuenta una vez en el total.</small>
        </section>
        <Chart date={date}/>
        <Agenda title="Eventos del mes" date={date}
          items={events.filter(e=>e.days>=0 && offset(date,e.days).getMonth()===date.getMonth())}/>
        <Agenda title="Próximos cumpleaños" date={date} items={upcoming(read(),date)}/>
      </div>
    </main>
  </>
}

function App(){
 const [hash,setHash]=useState(location.hash)
 useEffect(()=>{
   const sync=()=>setHash(location.hash)
   window.addEventListener('hashchange',sync)
   return ()=>window.removeEventListener('hashchange',sync)
 },[])
 useEffect(()=>{document.getElementById(hash.slice(1))?.scrollIntoView?.()},[hash])
 try{read()}catch{return <p>No se pudo leer el directorio. Comprueba el almacenamiento del navegador.</p>}
 return hash==='#arqueros'?<Archers/>:<Dashboard/>
}
createRoot(document.getElementById('root')!).render(<AppLayout><App/></AppLayout>)
