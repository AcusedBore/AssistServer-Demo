import {useState} from 'react'
import {Cake} from 'lucide-react'
import {read} from './archers/model'
import {readCoaches} from './Coaches'
import PaginatedList from './Pagination'

const months=Array.from({length:12},(_,m)=>new Date(2026,m,1).toLocaleDateString('es-MX',{month:'long'}))

export default function Birthdays(){
 const now=new Date()
 const [month,show]=useState(now.getMonth())
 const people=[...read().map(p=>({...p,kind:'Arquero'})),...readCoaches().map(p=>({...p,kind:'Entrenador'}))]
  .filter(p=>!p.inactive&&p.info.Nacimiento)
  .map(p=>{
   const [year,m,d]=p.info.Nacimiento.split('-').map(Number)
   return {key:p.kind+p.id,name:p.info.Nombre+' '+p.info.Apellidos,kind:p.kind,month:m-1,day:d,age:now.getFullYear()-year}
  }).sort((a,b)=>a.day-b.day||a.name.localeCompare(b.name,'es'))
 const list=people.filter(p=>p.month===month)
 const today=people.filter(p=>p.month===now.getMonth()&&p.day===now.getDate())
 return <main className="directory" id="cumpleanos">
  <div className="heading"><h1>Cumpleaños</h1></div>
  {!!today.length&&<p className="rounded-2xl bg-pink-600 px-5 py-4 text-lg font-medium text-white">🎉 Hoy cumple{today.length>1?'n':''}: {today.map(p=>p.name+' ('+p.age+')').join(', ')}</p>}
  <div className="flex flex-wrap gap-2" role="group" aria-label="Mes">
   {months.map((label,m)=><button key={label} aria-pressed={month===m} onClick={()=>show(m)}
    className={'rounded-full border px-4 py-1.5 text-sm capitalize '+(month===m?'border-pink-600 bg-pink-600 text-white':'border-pink-200 bg-white text-slate-700 hover:bg-pink-50')}>
    {label} · {people.filter(p=>p.month===m).length}
   </button>)}
  </div>
  <section>
   <h2><Cake/>Cumpleaños de {months[month]}</h2>
   <PaginatedList items={list} resetKey={String(month)} label="Cumpleaños">{page=><ul className="mt-4 flex flex-wrap gap-3">
    {page.map(p=><li key={p.key} className="flex w-full items-center gap-3 rounded-xl border border-pink-100 bg-pink-50 p-3 sm:w-72">
     <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-white text-xl font-semibold text-pink-700">{p.day}</span>
     <span className="min-w-0 break-words"><strong className="block">{p.name}</strong><small>{p.kind} · {p.age} años</small></span>
    </li>)}
   </ul>}</PaginatedList>
   {!list.length&&<p className="empty">Nadie cumple años este mes.</p>}
  </section>
 </main>
}
