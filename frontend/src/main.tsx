import PopupHost from './PopupHost'
import {canVisit} from './Actions'
import Session,{SectionDataGuard,DataWarnings} from './session'
import Accounts from './Accounts'
import Import from './Import'
import Settings,{manage} from './Settings'
import {labels} from './academy'
import Billing from './Billing'
import {canBill} from './archers/Archers'
import Registry,{localEvents} from './Registry'
import Sports from './sports/Sports'

import Coaches, { readCoaches } from './Coaches'
import Roll from './Roll'
import WeekChart from './WeekChart'
import Birthdays from './Birthdays'
import Archers from './archers/Archers'
import { read, upcoming } from './archers/model'
import AppLayout from './layout/AppLayout'
import { Cake, CalendarDays, Users } from 'lucide-react'
import '@fontsource-variable/outfit'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { offset, summarize, dateKey, visitsOn, tally } from './attendance'
import { events } from './demo'
import './style.css'

const format = (day: Date, options: Intl.DateTimeFormatOptions) =>
  day.toLocaleDateString('es-MX', options)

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
  const {yes,total}=tally(read(),visitsOn(dateKey(date)))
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
          <div><b>{yes.length}/{total}</b> asistencias</div>
          <div className="fields">{labels(today).map(s=><strong key={s}>{s}</strong>)}</div>
          <a href="#asistencia" className="rounded-lg bg-white px-4 py-2 text-center font-medium text-slate-800">Pasar lista →</a>
        </section>
        <WeekChart date={date}/>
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
 return <><DataWarnings/><SectionDataGuard page={hash.slice(1)}><Page hash={hash}/></SectionDataGuard></>
}
function Page({hash}:{hash:string}){
 try{read();readCoaches();for(let i=0;i<14;i++)visitsOn(dateKey(offset(new Date(),-i)))}catch{return <p>No se pudo leer el directorio. Comprueba el almacenamiento del navegador.</p>}
 if(['#controles','#competencias','#evaluaciones'].includes(hash))return <Sports key={hash} page={hash.slice(1)}/>
 if(!canVisit(hash.slice(1)))return null
 if(hash==='#configuracion'&&manage())return <Settings/>
 if(canBill()&&['#mensualidades','#familias'].includes(hash))return <Billing key={hash} families={hash==='#familias'}/>
 if(hash==='#usuarios')return <Accounts/>
 if(hash==='#importar')return <Import/>
 if(hash==='#calendario')return <Registry key={hash} users={false}/>
 if(hash==='#entrenadores')return <Coaches/>
 if(hash==='#asistencia'||hash==='#semana')return <Roll/>
 if(hash==='#cumpleanos')return <Birthdays/>
 return hash==='#arqueros'?<Archers/>:<Dashboard/>
}
createRoot(document.getElementById('root')!).render(<><Session><AppLayout><App/></AppLayout></Session><PopupHost/></>)
