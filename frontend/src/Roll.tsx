import {canVisit} from './Actions'
import {category as division} from './Categories'
import {academy,labels} from './academy'
import {canBill} from './archers/Archers'
import {useState} from 'react'
import {Plus,ClipboardCheck} from 'lucide-react'
import {Editor,newArcher} from './archers/Archers'
import {read,type Archer} from './archers/model'
import {saveArchers} from './archers/remote'
import {dateKey,keyFor,summarize,visitsOn,change,type Visit} from './attendance'

const clean=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase()
export default function Roll(){
 const today=dateKey(new Date())
 const [day,date]=useState(today)
 const [monthly,monthMode]=useState(false)
 const [month,period]=useState(today.slice(0,7))
 const [busy,setBusy]=useState(false)
 async function download(){
  setBusy(true)
  try{
   const range=monthly?month:day
   const {report}=await import('./attendancePdf')
   const bytes=await report(range)
   const link=document.createElement('a')
   link.href=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:'application/pdf'}))
   link.download='ARCM-asistencia-'+range+'.pdf'
   document.body.append(link);link.click();link.remove()
   setTimeout(()=>URL.revokeObjectURL(link.href),60000)
  }catch{alert('No se pudo generar el PDF. Revisa la asistencia del periodo e inténtalo otra vez.')}
  finally{setBusy(false)}
 }
 const [query,search]=useState('')
 const [filter,show]=useState('Todos')
 const [draft,edit]=useState<Archer>()
 const [feedback,tell]=useState('')
 const [plans,plan]=useState<Record<string,Visit['field']>>({})
 let rows:Visit[]
 try{rows=visitsOn(day)}catch{return <p>No se pudo abrir la asistencia de esa fecha. <a href="#inicio">Volver al inicio</a></p>}
 const here=new Map(rows.map(v=>[v.archerId,v.field]))
 const list=read().filter(a=>!a.inactive||here.has(a.id))
 const counts=summarize(rows)
 const places=academy().places
 const active=places.filter(p=>p.active)
 const name=(a:Archer)=>a.info.Nombre+' '+a.info.Apellidos
 const shown=list.filter(a=>clean(name(a)).includes(clean(query))&&
   (filter==='Todos'||(filter==='Presentes'?here.has(a.id):!here.has(a.id))))
   .sort((a,b)=>name(a).localeCompare(name(b),'es'))
 function mark(id:string,field:Visit['field'],present:boolean){
  try{
   if(present&&!academy().places.some(p=>p.id===field&&p.active))return tell('Selecciona un lugar activo.')
   const updated=change(visitsOn(day),{archerId:id,field},present)
   localStorage.setItem(keyFor(day),JSON.stringify(updated))
   plan({...plans,[day+id]:field})
   tell('Asistencia guardada')
  }catch{alert('No se pudo guardar la asistencia. Comprueba el almacenamiento del navegador.')}
 }
 async function add(a:Archer){
  try{
   await saveArchers([a],read())
   edit(undefined);search(name(a));show('Todos');tell('Arquero agregado. Marca la casilla si asistió.')
  }catch(error){alert((error as Error).message)}
 }
 return <main className="directory" id="asistencia">
  <div className="heading"><h1>Asistencia</h1>
   {canVisit('arqueros')&&<button className="primary" onClick={()=>edit(newArcher())}><Plus size={18}/>Agregar arquero</button>}
  </div>
  <section>
   <div className="heading">
    <label>Fecha <input type="date" value={day} max={today} onChange={e=>{
     if(e.target.value&&e.target.validity.valid){date(e.target.value);tell('')}
    }}/></label>
    <div className="filters">
     <select aria-label="Periodo del PDF" value={monthly?'month':'day'} onChange={e=>{monthMode(e.target.value==='month');period(day.slice(0,7))}}>
      <option value="day">Día seleccionado</option><option value="month">Mes completo</option>
     </select>
     {monthly&&<input aria-label="Mes del PDF" type="month" max={today.slice(0,7)} value={month} onChange={e=>period(e.target.value)}/>}
     <button className="soft" disabled={busy||(monthly&&(!month||month>today.slice(0,7)))} onClick={download}>{busy?'Preparando…':'Descargar PDF'}</button>
    </div>
   </div>
   <div className="mt-5 flex flex-wrap gap-3 text-sm">
    {labels(counts).map(s=>
     <strong key={s} className="rounded-lg bg-slate-100 px-3 py-2">{s}</strong>)}
   </div>
  </section>
  <section>
   <h2><ClipboardCheck/>Pase de lista</h2>
   <div className="filters">
    <input type="search" aria-label="Buscar arquero" placeholder="Buscar por nombre o apellidos" value={query} onChange={e=>search(e.target.value)}/>
    <select aria-label="Filtrar asistencia" value={filter} onChange={e=>show(e.target.value)}>
     <option>Todos</option><option>Presentes</option><option>Sin marcar</option>
    </select>
   </div>
   <small aria-live="polite">{feedback||'Elige el campo y marca a quienes asistieron. Puedes corregir el campo después.'}</small>
   {shown.map(a=>{
    const field=here.get(a.id)??active.find(p=>p.id===plans[day+a.id])?.id??active[0].id
    return <div className="person" key={a.id}>
     <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
      <input className="size-5 shrink-0 accent-blue-700" type="checkbox" checked={here.has(a.id)} onChange={e=>mark(a.id,field,e.target.checked)}/>
      <span className="min-w-0 break-words">{name(a)}{a.inactive?" (inactivo)":""}<small>{a.info.Categoría??division(a.info.Nacimiento,Number(day.slice(0,4)))}</small></span>
     </label>
     <select aria-label={'Campo de '+name(a)} value={field} onChange={e=>{
      const value=e.target.value as Visit['field']
      if(here.has(a.id))mark(a.id,value,true)
      else {plan({...plans,[day+a.id]:value});tell('Marca la casilla para registrar la asistencia.')}
     }}>{places.filter(p=>p.active||p.id===field).map(p=><option key={p.id} value={p.id} disabled={!p.active}>{p.name}{!p.active?' (inactivo)':''}</option>)}</select>
    </div>
   })}
   {!shown.length&&<p className="empty">{list.length?'No hay coincidencias con estos filtros.':'Aún no hay arqueros. Agrega el primero para pasar lista.'}</p>}
  </section>
  {canVisit('arqueros')&&draft&&<Editor initial={draft} close={()=>edit(undefined)} save={add} families={!canBill()?[]:[...new Set(list.map(a=>a.info.Familia).filter(Boolean))]}/>}
 </main>
}
