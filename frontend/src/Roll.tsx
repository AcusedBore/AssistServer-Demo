import {fail} from './popup'
import DateField from './DateField'
import {canEditPeople} from './Actions'
import {category as division} from './Categories'
import {academy,labels} from './academy'
import {canBill} from './archers/Archers'
import {useState} from 'react'
import {Plus,ClipboardCheck,UserCheck} from 'lucide-react'
import WeekChart from './WeekChart'
import {Editor,newArcher} from './archers/Archers'
import {read,type Archer} from './archers/model'
import {saveArchers} from './archers/remote'
import {dateKey,keyFor,summarize,visitsOn,change,tally,type Visit} from './attendance'
import {commit} from './cloud'
import PaginatedList from './Pagination'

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
  }catch{fail('No se pudo generar el PDF. Revisa la asistencia del periodo e inténtalo otra vez.')}
  finally{setBusy(false)}
 }
 const [query,search]=useState('')
 const [tab,show]=useState<'yes'|'no'>('yes')
 const [place,pick]=useState('')
 const [draft,edit]=useState<Archer>()
 const [feedback,tell]=useState('')
 let rows:Visit[]
 try{rows=visitsOn(day)}catch{return <p>No se pudo abrir la asistencia de esa fecha. <a href="#inicio">Volver al inicio</a></p>}
 const here=new Map(rows.map(v=>[v.archerId,v.field]))
 const list=read()
 const counts=summarize(rows)
 const {yes,no,total}=tally(list,rows)
 const places=academy().places
 const active=places.filter(p=>p.active)
 const field=active.find(p=>p.id===place)?.id??active[0].id
 const placeName=(id:string)=>places.find(p=>p.id===id)?.name??id
 const name=(a:Archer)=>a.info.Nombre+' '+a.info.Apellidos
 const byName=(a:Archer,b:Archer)=>name(a).localeCompare(name(b),'es')
 const words=clean(query).split(/\s+/).filter(Boolean)
 const found=words.length?[...yes,...no].filter(a=>words.every(w=>clean(name(a)).includes(w))).sort(byName):[]
 const listed=(tab==='yes'?yes:no).slice().sort(byName)
 const when=new Date(day+'T12:00').toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'long'})
 function mark(a:Archer,where:Visit['field'],present:boolean){
  if(present&&!academy().places.some(p=>p.id===where&&p.active))return tell('Selecciona un lugar activo.')
  // Si otro equipo marcó al mismo tiempo, se vuelve a aplicar sobre su lista.
  commit(()=>[[keyFor(day),JSON.stringify(change(visitsOn(day),{archerId:a.id,field:where},present))]],true)
   .then(()=>tell(present?name(a)+': asistencia en '+placeName(where)+', '+when+'.':'Se quitó la asistencia de '+name(a)+'.'))
   .catch((error:Error)=>fail('No se pudo guardar la asistencia. '+error.message))
 }
 function row(a:Archer){
  const at=here.get(a.id)
  return <div data-row className="roll-row flex flex-wrap items-center gap-3 border-t border-slate-100 py-2" key={a.id}>
   <div className="min-w-0 flex-1 break-words">{name(a)}{a.inactive?' (inactivo)':''}
    <small>{at?'✓ Asistió en '+placeName(at):a.info.Categoría??division(a.info.Nacimiento,Number(day.slice(0,4)))}</small></div>
   {at!==field&&<button type="button" className="primary" onClick={()=>mark(a,field,true)}>{at?'Cambiar a '+placeName(field):'Registrar'}</button>}
   {at&&<button type="button" className="soft" onClick={()=>mark(a,at,false)}>Quitar</button>}
  </div>
 }
 async function add(a:Archer){
  try{
   await saveArchers([a],read())
   edit(undefined);search(name(a));tell('Arquero agregado. Pulsa Registrar si asistió.')
  }catch(error){fail((error as Error).message)}
 }
 return <main className="directory" id="asistencia">
  <div className="heading"><h1>Asistencia</h1>
   {canEditPeople()&&<button className="primary" onClick={()=>edit(newArcher())}><Plus size={18}/>Agregar arquero</button>}
  </div>
  {/* Arriba tres tarjetas (registrar, resumen del día y semana) y debajo la lista completa. */}
  <div className="roll-grid">
   <section>
    <h2><UserCheck/>Registrar asistencia</h2>
    <div className="pair">
     <label>Cuándo<DateField required className="block" value={day} max={today} onChange={e=>{
      if(e.target.value){date(e.target.value);tell('')}
     }}/></label>
     <label>Dónde<select className="block" value={field} onChange={e=>pick(e.target.value)}>
      {active.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
     </select></label>
    </div>
    <label>Quién<input className="block w-full" type="search" placeholder="Busca por nombre o apellidos" value={query} onChange={e=>{search(e.target.value);tell('')}}/></label>
    <p aria-live="polite" className="my-2 text-sm font-medium text-emerald-700">{feedback}</p>
    <PaginatedList items={found} resetKey={JSON.stringify([day,query])} label="Búsqueda de asistencia">{page=>page.map(row)}</PaginatedList>
    {found.length>8&&<small>Hay {found.length} coincidencias. Escribe más del nombre.</small>}
    {!words.length&&<small>Escribe un nombre para registrar a quien llegó.</small>}
    {!!words.length&&!found.length&&<p>{list.length?'No hay coincidencias.':'Aún no hay arqueros.'}</p>}
   </section>
    <section aria-live="polite" className="flex flex-col justify-center">
     <p className="text-slate-600 first-letter:uppercase">{when}</p>
     <p className="my-1"><b className="text-5xl font-semibold">{yes.length}/{total}</b> asistencias</p>
     <div className="flex flex-wrap gap-3 text-sm">
      <strong className="rounded-lg bg-emerald-50 px-3 py-2 text-emerald-800">Sí asistieron: {yes.length}</strong>
      <strong className="rounded-lg bg-slate-100 px-3 py-2">No asistieron: {no.length}</strong>
      {labels(counts).map(s=><span key={s} className="rounded-lg border border-slate-200 px-3 py-2">{s}</span>)}
     </div>
    </section>
    <WeekChart date={new Date()} onPick={picked=>{date(picked);tell('')}}/>
  <section>
   <div className="heading">
    <h2><ClipboardCheck/>Lista del día</h2>
    <div className="filters">
     <select aria-label="Periodo del PDF" value={monthly?'month':'day'} onChange={e=>{monthMode(e.target.value==='month');period(day.slice(0,7))}}>
      <option value="day">Día seleccionado</option><option value="month">Mes completo</option>
     </select>
     {monthly&&<DateField required aria-label="Mes del PDF" type="month" max={today.slice(0,7)} value={month} onChange={e=>period(e.target.value)}/>}
     <button className="soft" disabled={busy||(monthly&&(!month||month>today.slice(0,7)))} onClick={download}>{busy?'Preparando…':'Descargar PDF'}</button>
    </div>
   </div>
   <div className="my-3 flex gap-3">
    <button aria-pressed={tab==='yes'} className={tab==='yes'?'primary':'soft'} onClick={()=>show('yes')}>Asistieron ({yes.length})</button>
    <button aria-pressed={tab==='no'} className={tab==='no'?'primary':'soft'} onClick={()=>show('no')}>Faltaron ({no.length})</button>
   </div>
   <div>
    <PaginatedList fit items={listed} resetKey={JSON.stringify([day,tab])} label="Asistencia">{page=>page.map(row)}</PaginatedList>
    {!listed.length&&<p className="empty">{tab==='yes'?'Nadie registrado este día.':'No falta nadie.'}</p>}
   </div>
  </section>
  </div>
  {canEditPeople()&&draft&&<Editor initial={draft} close={()=>edit(undefined)} save={add} families={!canBill()?[]:[...new Set(list.map(a=>a.info.Familia).filter(Boolean))]}/>}
 </main>
}
