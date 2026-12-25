import {canVisit} from './Actions'
import Session from './session'
import Accounts from './Accounts'
import Import from './Import'
import Settings,{manage} from './Settings'
import {academy,labels} from './academy'
import Billing from './Billing'
import {canBill} from './archers/Archers'
import Registry,{localEvents} from './Registry'
import Sports from './sports/Sports'

import Coaches, { readCoaches } from './Coaches'
import Roll from './Roll'
import Archers from './archers/Archers'
import { read, upcoming } from './archers/model'
import AppLayout from './layout/AppLayout'
import { Cake, CalendarDays, Users, ChartColumn } from 'lucide-react'
import '@fontsource-variable/outfit'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { offset, summarize, dateKey, visitsOn } from './attendance'
import { events } from './demo'
import './style.css'

const format = (day: Date, options: Intl.DateTimeFormatOptions) =>
  day.toLocaleDateString('es-MX', options)

function Chart({date}: {date: Date}) {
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
      {week.map((d,i)=><button key={i} aria-pressed={index===i} onClick={()=>{setIndex(i);show(true)}}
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
    <button className="mt-3 text-blue-700 font-medium" aria-expanded={expanded} onClick={()=>show(!expanded)}>{expanded?'Ocultar lista':'Ver lista del día'}</button>
    {expanded&&<div className="max-h-64 overflow-auto" aria-live="polite">
     {!present.length&&<p>Sin asistencias este día.</p>}
     {present.map(v=><div className="flex justify-between gap-3 border-b border-slate-100 py-2" key={v.archerId}><span>{v.name}</span><strong>{places.get(v.field)||v.field}</strong></div>)}
    </div>}
  </section>
}

function Agenda({title,items,date}: {title:string, items:typeof events, date:Date}) {
  return <section id={title.includes('cumpleaños')?'cumpleanos':'eventos'}><h2>{title.includes('cumpleaños')?<Cake/>:<CalendarDays/>}{title}</h2>{title==='Eventos del mes'&&<a className="text-blue-700" href="#calendario">Ver agenda →</a>}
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
  const today=summarize(visitsOn(dateKey(date)))
  useEffect(()=>{
    const timer=setInterval(()=>setDate(new Date()),60000)
    return ()=>clearInterval(timer)
  },[])
  return <>
    <main id="inicio">
      <div className="heading"><h1>Inicio</h1><span>{format(date,{dateStyle:'full'})}</span></div>
      <div className="grid">
        <section id="resumen" className="summary">
          <h2><Users/>Asistencia de hoy</h2>
          <div><b>{today.total}</b> arqueros presentes</div>
          <div className="fields">{labels(today).map(s=><strong key={s}>{s}</strong>)}</div>
          <a href="#asistencia" className="rounded-lg bg-white px-4 py-2 text-center font-medium text-slate-800">Pasar lista →</a>
        </section>
        <Chart date={date}/>
        <Agenda title="Eventos del mes" date={date}
          items={localEvents(date).filter(e=>e.days>=0 && e.day.startsWith(dateKey(date).slice(0,7)))}/>
        <Agenda title="Próximos cumpleaños" date={date} items={upcoming([...read(),...readCoaches()].filter(p=>!p.inactive),date)}/>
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
 useEffect(()=>{
  if(!canVisit(hash.slice(1)))location.replace(canVisit('inicio')?'#inicio':'#asistencia')
 },[hash])
 const [,refresh]=useState(0)
 useEffect(()=>{const update=()=>refresh(n=>n+1);window.addEventListener('storage',update);return ()=>window.removeEventListener('storage',update)},[])
 try{read();readCoaches();for(let i=0;i<14;i++)visitsOn(dateKey(offset(new Date(),-i)))}catch{return <p>No se pudo leer el directorio. Comprueba el almacenamiento del navegador.</p>}
 if(['#controles','#competencias','#evaluaciones'].includes(hash))return <Sports key={hash} page={hash.slice(1)}/>
 if(!canVisit(hash.slice(1)))return null
 if(hash==='#semana'&&!canVisit('inicio'))return <main><Chart date={new Date()}/></main>
 if(hash==='#configuracion'&&manage())return <Settings/>
 if(canBill()&&['#mensualidades','#familias'].includes(hash))return <Billing key={hash} families={hash==='#familias'}/>
 if(hash==='#usuarios')return <Accounts/>
 if(hash==='#importar')return <Import/>
 if(hash==='#calendario')return <Registry key={hash} users={false}/>
 if(hash==='#entrenadores')return <Coaches/>
 if(hash==='#asistencia')return <Roll/>
 return hash==='#arqueros'?<Archers/>:<Dashboard/>
}
createRoot(document.getElementById('root')!).render(<Session><AppLayout><App/></AppLayout></Session>)
