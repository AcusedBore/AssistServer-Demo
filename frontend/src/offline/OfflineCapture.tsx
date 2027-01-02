// Captura sin internet: solo lo que se puede guardar sin ver cuotas ni deudas.
import DateField from '../DateField'
import {useEffect,useState} from 'react'
import {ask,fail} from '../popup'
import {dateKey,visitsOn} from '../attendance'
import {meets as loadedMeets} from '../sports/model'
import {add,conflicts,drop,kit as readKit,pending,type Who} from './outbox'
import {describe,money} from './describe'
import {forAcademy,kitFor} from './academy'
import type {Kit} from './kit'
import type {Op} from './ops'

const ways=['Efectivo','Transferencia','Tarjeta de débito','Tarjeta de crédito','Otro']
const clean=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
const input='block w-full rounded-lg border border-slate-300 p-2'
// Lo que ya se había visto de la base antes de perder la conexión, si la página seguía abierta.
const attended=(day:string)=>{try{return new Map(visitsOn(day).map(v=>[v.archerId,v.field]))}catch{return new Map<string,string>()}}
const resultOf=(meet:string,archer:string)=>{try{return loadedMeets().find(m=>m.id===meet)?.rows.find(r=>r.id===archer)}catch{return undefined}}

export default function OfflineCapture({who,online,back,logout}:{who:Who,online:boolean,back:()=>void,logout:()=>void}){
 const tabs=['Asistencia','Resultados',...(who.role==='coach'?[]:['Pagos'])]
 const [tab,show]=useState(tabs[0])
 const [saved,setKit]=useState<Kit|null>()
 const [all,setOps]=useState<Op[]>([])
 const ops=forAcademy(all,who.academy?.id)
 const kit=saved===undefined?undefined:kitFor(saved,who)
 useEffect(()=>{
  const reload=()=>{pending(who.id).then(setOps)}
  readKit().then(k=>setKit(k??null)).catch(()=>setKit(null))
  reload()
  window.addEventListener('outbox',reload)
  return ()=>window.removeEventListener('outbox',reload)
 },[who.id])
 const save=(op:Op)=>add(who.id,{...op,academy:who.academy?.id}).catch(()=>fail('No se pudo guardar en este equipo. Revisa que el navegador permita guardar datos.'))
 if(kit===undefined)return <p className="p-6">Cargando…</p>
 return <main className="directory mx-auto max-w-2xl p-4">
  <div className="heading"><h1 className="min-w-0 flex-1 break-words">{who.academy?.name}</h1><button className="soft" onClick={logout}>Cerrar sesión</button></div>
  <p aria-live="polite" className={'my-3 rounded-lg px-4 py-3 text-sm font-medium '+(online?'bg-emerald-100 text-emerald-900':'bg-amber-100 text-amber-900')}>
   {online?'Volvió la conexión':'Sin internet'} · {ops.length?ops.length+' por subir':'nada por subir'}
   {online&&<button className="ml-3 underline" onClick={back}>Volver a la aplicación</button>}
  </p>
  {!kit?<p className="empty">Este equipo no tiene la lista guardada. Conéctate a internet una vez para descargarla.</p>:<>
   <div className={'my-3 grid gap-2 '+(tabs.length===3?'grid-cols-3':'grid-cols-2')}>{tabs.map(t=><button key={t} aria-pressed={tab===t} className={tab===t?'primary':'soft'} onClick={()=>show(t)}>{t}</button>)}</div>
   {tab==='Asistencia'&&<Attendance kit={kit} ops={ops} save={save}/>}
   {tab==='Resultados'&&<Results kit={kit} ops={ops} save={save}/>}
   {tab==='Pagos'&&<Payments kit={kit} save={save}/>}
  </>}
  <section>
   <h2>Por subir</h2>
   {ops.map(op=><div key={op.id} className="flex flex-wrap items-center gap-3 border-t border-slate-100 py-2">
    <span className="min-w-0 flex-1 break-words">{describe(op,kit??undefined)}
     {conflicts.some(c=>c.id===op.id)&&<small className="text-amber-800">Hay que decidir: vuelve a la aplicación.</small>}</span>
    <button className="soft" onClick={async()=>{if(await ask('¿Quitar esta captura sin subirla? '+describe(op,kit??undefined)))drop(who.id,op.id)}}>Quitar</button>
   </div>)}
   {!ops.length&&<p className="empty">Nada pendiente.</p>}
  </section>
 </main>
}

type Props={kit:Kit,ops:Op[],save:(op:Op)=>Promise<unknown>}
function Attendance({kit,ops,save}:Props){
 const today=dateKey(new Date())
 const [day,date]=useState(today)
 const [query,search]=useState('')
 const [place,pick]=useState('')
 const field=place||kit.places[0]?.id||''
 const known=attended(day)
 const mine=new Map(ops.flatMap(o=>o.kind==='attendance'&&o.day===day?[[o.archerId,o] as const]:[]))
 const words=clean(query).split(/\s+/).filter(Boolean)
 const list=kit.archers.filter(a=>words.every(w=>clean(a.name).includes(w)))
 return <section>
  <div className="pair">
   <label>Cuándo<DateField required className={input} max={today} value={day} onChange={e=>e.target.value&&date(e.target.value)}/></label>
   <label>Dónde<select className={input} value={field} onChange={e=>pick(e.target.value)}>{kit.places.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
  </div>
  <input className={input} type="search" aria-label="Buscar arquero" placeholder="Busca por nombre" value={query} onChange={e=>search(e.target.value)}/>
  {list.slice(0,30).map(a=>{
   const op=mine.get(a.id),at=op?(op.present?op.field:null):known.get(a.id)??null
   const mark=(present:boolean)=>save({kind:'attendance',id:crypto.randomUUID(),day,archerId:a.id,field:present?field:at!,present,seen:known.get(a.id)??null})
   // Columnas fijas: cada botón queda siempre en el mismo lugar.
   return <div key={a.id} className="row-actions grid grid-cols-[minmax(0,1fr)_5.5rem_5.5rem] items-center gap-2 border-t border-slate-100 py-2">
    <div className="break-words">{a.name}<small className="block">{at?'✓ Asistió en '+(kit.places.find(p=>p.id===at)?.name??at):a.category}</small></div>
    <div>{at&&<button className="soft" onClick={()=>mark(false)}>Quitar</button>}</div>
    <div>{at!==field&&<button className="primary" onClick={()=>mark(true)}>Registrar</button>}</div>
   </div>
  })}
  {list.length>30&&<small>Se muestran 30 de {list.length}. Escribe el nombre para encontrar a los demás.</small>}
  {!list.length&&<p className="empty">Sin coincidencias.</p>}
 </section>
}

function Results({kit,ops,save}:Props){
 const [id,pick]=useState('')
 const [draft,type]=useState<Record<string,{score?:string,place?:string}>>({})
 const [note,tell]=useState('')
 const meet=kit.meets.find(m=>m.id===id)
 const names=new Map(kit.archers.map(a=>[a.id,a.name]))
 const queued=(archer:string)=>ops.find(o=>o.kind==='score'&&o.meetId===id&&o.archerId===archer) as Extract<Op,{kind:'score'}>|undefined
 async function submit(){
  if(!meet)return
  const rows=meet.rows.filter(r=>draft[r.id])
  if(rows.some(r=>{const {score='',place=''}=draft[r.id];return (score!==''&&!(Number.isInteger(+score)&&+score>=0&&+score<=+r.max))||(place!==''&&!(Number.isInteger(+place)&&+place>0))}))
   return void fail('Revisa los puntos y lugares.')
  for(const r of rows){
   const before=resultOf(meet.id,r.id),mine=queued(r.id)
   const score=draft[r.id].score??mine?.score??before?.score??'',place=draft[r.id].place??mine?.place??before?.place??''
   if(score!==''||place!=='')await save({kind:'score',id:crypto.randomUUID(),meetId:meet.id,archerId:r.id,score,place,seenScore:before?.score??'',seenPlace:before?.place??''})
  }
  type({});tell('Guardado en este equipo.')
 }
 return <section>
  <label>Evento<select className={input} value={id} onChange={e=>{pick(e.target.value);type({});tell('')}}>
   <option value="">Elige un control o competencia</option>
   {kit.meets.map(m=><option key={m.id} value={m.id}>{m.title} · {m.day.split('-').reverse().join('/')}</option>)}
  </select></label>
  {!kit.meets.length&&<p className="empty">No hay controles ni competencias abiertos en los 7 días antes o después.</p>}
  {meet?.rows.map(r=><div key={r.id} className="grid grid-cols-2 items-end gap-x-3 gap-y-2 border-t border-slate-100 py-3">
   <div className="col-span-2 break-words">{names.get(r.id)??'Arquero inactivo'}<small className="block">{r.mode} · {r.distance}</small></div>
   <label>Puntos de {r.max}<input className={input} type="number" min="0" max={r.max} value={draft[r.id]?.score??queued(r.id)?.score??resultOf(id,r.id)?.score??''} onChange={e=>type({...draft,[r.id]:{...draft[r.id],score:e.target.value}})}/></label>
   {meet.kind==='Competencia'&&<label>Lugar<input className={input} type="number" min="1" value={draft[r.id]?.place??queued(r.id)?.place??resultOf(id,r.id)?.place??''} onChange={e=>type({...draft,[r.id]:{...draft[r.id],place:e.target.value}})}/></label>}
  </div>)}
  {meet&&<button className="primary mt-3" onClick={submit}>Guardar resultados</button>}
  {note&&<p role="status">{note}</p>}
 </section>
}

function Payments({kit,save}:{kit:Kit,save:Props['save']}){
 const today=dateKey(new Date())
 const [archer,pick]=useState('')
 const [month,period]=useState(today.slice(0,7))
 const [amount,type]=useState('')
 const [method,choose]=useState('')
 const [note,tell]=useState('')
 return <section>
  <small className="mb-3 block">Sin internet no se ve cuánto debe. La cuenta se hace al subir; si no cuadra, se te pregunta.</small>
  <form className="grid grid-cols-2 gap-3" onSubmit={async e=>{
   e.preventDefault()
   const cents=Math.round(Number(amount)*100),name=kit.archers.find(a=>a.id===archer)?.name
   if(!name||!(cents>0)||!method||!month)return void fail('Elige arquero, mes, cantidad y forma de pago.')
   if(!await ask('¿Anotar pago de '+money(cents)+' de '+name+' para '+month+'? '+method))return
   await save({kind:'payment',id:crypto.randomUUID(),archerId:archer,month,date:today,method,amount:cents})
   pick('');type('');choose('');tell('Pago anotado en este equipo.')
  }}>
   <label className="col-span-2">Arquero<select className={input} value={archer} onChange={e=>{pick(e.target.value);tell('')}}><option value="">Elige</option>{kit.archers.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
   <label className="col-span-2 sm:col-span-1">Mes<DateField required className={input} type="month" value={month} onChange={e=>period(e.target.value)}/></label>
   <label className="col-span-2 sm:col-span-1">Cantidad<input className={input} type="number" min="0.01" step="0.01" value={amount} onChange={e=>type(e.target.value)}/></label>
   <div className="col-span-2 grid grid-cols-2 gap-2">{ways.map(w=><label key={w} className="flex items-center gap-2 rounded-lg border border-slate-200 p-3"><input type="radio" name="way" checked={method===w} onChange={()=>choose(w)}/>{w}</label>)}</div>
   <button className="primary col-span-2">Anotar pago</button>
  </form>
  {note&&<p role="status">{note}</p>}
 </section>
}
