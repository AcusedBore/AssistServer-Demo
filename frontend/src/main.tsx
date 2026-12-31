/// <reference types="vite/client" />
import MonthlySummary from './MonthlySummary'
import {rights} from './records'
import {has} from './features'
import {currentRole} from './Actions'
import PopupHost from './PopupHost'
import {clean} from './cleanup'
import {useScreen} from './data'
import Overview from './Overview'
import {canVisit} from './Actions'
import Session from './session'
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
import {Inventory,Products,Shop} from './StockPages'
import WeekChart from './WeekChart'
import Birthdays from './Birthdays'
import Archers from './archers/Archers'
import { read, upcoming } from './archers/model'
import AppLayout from './layout/AppLayout'
import { Cake, CalendarDays, Users } from 'lucide-react'
import '@fontsource-variable/outfit'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {createPortal} from 'react-dom'
import { offset, summarize, dateKey, visitsOn, tally } from './attendance'
import { events } from './demo'
import './style.css'
import './outsideClick'
import './inicio.css'
import './fit.css'
import './arcum.css'
import './theme.css'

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
      <div className="dashboard-grid">
        {has('asistencia')&&<section id="resumen" className="summary">
          <h2><Users/>Asistencia de hoy</h2>
          <div><b>{yes.length}/{total}</b> asistencias</div>
          <div className="fields">{labels(today).map(s=><strong key={s}>{s}</strong>)}</div>
          <a href="#asistencia" className="rounded-lg bg-white px-4 py-2 text-center font-medium text-slate-800">Pasar lista →</a>
        </section>}
        {has('asistencia')&&<WeekChart date={date}/>}
        {has('calendario')&&<Agenda title="Eventos del mes" date={date}
          items={localEvents(date).filter(e=>e.days>=0 && e.day.startsWith(dateKey(date).slice(0,7)))}/>}
        {has('cumpleanos')&&<Agenda title="Próximos cumpleaños" date={date} items={upcoming([...read(),...readCoaches()].filter(p=>!p.inactive),date)}/>}
        {rights(currentRole()).finance&&has('mensualidades')&&<MonthlySummary date={date}/>}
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
  const home=['inicio','vista','tienda','asistencia'].find(canVisit)
  if(!canVisit(hash.slice(1))&&home)location.replace('#'+home)
 },[hash])
 const [,refresh]=useState(0)
 const screen=useScreen(hash.slice(1),canVisit(hash.slice(1)))
 useEffect(()=>{const update=()=>refresh(n=>n+1);window.addEventListener('storage',update);return ()=>window.removeEventListener('storage',update)},[])
 try{read();readCoaches();for(let i=0;i<14;i++)visitsOn(dateKey(offset(new Date(),-i)))}catch{return <p>No se pudo leer el directorio. Recarga la página.</p>}
 if(!canVisit(hash.slice(1)))return ['inicio','vista','tienda','asistencia'].some(canVisit)?null:<p className="p-6">Tu perfil no tiene pantallas disponibles en esta academia.</p>
 const host=document.getElementById('page-actions')
 if(!screen.ready)return <main className="p-6">{screen.problem?<><p role="alert">{screen.problem}</p><button className="mt-3 font-medium text-blue-800" onClick={screen.reload}>Reintentar</button></>:<p>Cargando…</p>}</main>
 return <>
  {/* El botón va en la barra de arriba para no empujar ni encimar los títulos. */}
  {host&&createPortal(<button className="font-medium text-blue-800 disabled:opacity-50" disabled={screen.busy} onClick={screen.reload}>{screen.busy?'Actualizando…':'Actualizar'}</button>,host)}
  {screen.problem&&<p role="alert" className="mb-3 text-sm text-red-700">{screen.problem}</p>}
  <Screen hash={hash}/>
 </>
}
function Screen({hash}:{hash:string}){
 if(hash==='#vista')return <Overview/>
 if(['#controles','#competencias','#evaluaciones'].includes(hash))return <Sports key={hash} page={hash.slice(1)}/>
 if(hash==='#configuracion'&&manage())return <Settings/>
 if(canBill()&&['#mensualidades','#familias'].includes(hash))return <Billing key={hash} families={hash==='#familias'}/>
 if(hash==='#usuarios')return <Accounts/>
 if(hash==='#inventario')return <Inventory/>
 if(hash==='#tienda')return <Shop/>
 if(hash==='#productos')return <Products/>
 if(hash==='#importar')return <Import/>
 if(hash==='#calendario')return <Registry key={hash} users={false}/>
 if(hash==='#entrenadores')return <Coaches/>
 if(hash==='#asistencia'||hash==='#semana')return <Roll/>
 if(hash==='#cumpleanos')return <Birthdays/>
 return hash==='#arqueros'?<Archers/>:<Dashboard/>
}
// Lo que versiones anteriores dejaron en el navegador se limpia al abrir.
try{clean(localStorage)}catch{/* almacenamiento bloqueado: no hay nada que limpiar */}
createRoot(document.getElementById('root')!).render(<><Session><AppLayout><App/></AppLayout></Session><PopupHost/></>)
// La página (no los datos) queda guardada para abrir sin internet.
if(import.meta.env.PROD&&'serviceWorker' in navigator)addEventListener('load',async()=>{
 await navigator.serviceWorker.register('/sw.js')
 const {active}=await navigator.serviceWorker.ready
 const files=performance.getEntriesByType('resource').map(e=>e.name).filter(n=>n.startsWith(location.origin)&&!new URL(n).pathname.startsWith('/api/'))
 active?.postMessage(['/',...files])
})
