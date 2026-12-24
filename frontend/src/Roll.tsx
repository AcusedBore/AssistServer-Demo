import {useState} from 'react'
import {Plus,ClipboardCheck} from 'lucide-react'
import {Editor,newArcher} from './archers/Archers'
import {read,storage,division,type Archer} from './archers/model'
import {dateKey,keyFor,summarize,visitsOn,change,type Visit} from './attendance'

const clean=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase()
export default function Roll(){
 const today=dateKey(new Date())
 const [day,date]=useState(today)
 const [shift,turn]=useState<Visit['shift']>('mañana')
 const [query,search]=useState('')
 const [filter,show]=useState('Todos')
 const [draft,edit]=useState<Archer>()
 const [feedback,tell]=useState('')
 const [plans,plan]=useState<Record<string,Visit['field']>>({})
 const list=read()
 let rows:Visit[]
 try{rows=visitsOn(day)}catch{return <p>No se pudo abrir la asistencia de esa fecha. <a href="#inicio">Volver al inicio</a></p>}
 const total=summarize(rows)
 const here=new Map(rows.filter(v=>v.shift===shift).map(v=>[v.archerId,v.field]))
 const counts=summarize(rows.filter(v=>v.shift===shift))
 const name=(a:Archer)=>a.info.Nombre+' '+a.info.Apellidos
 const shown=list.filter(a=>clean(name(a)).includes(clean(query))&&
   (filter==='Todos'||(filter==='Presentes'?here.has(a.id):!here.has(a.id))))
   .sort((a,b)=>name(a).localeCompare(name(b),'es'))
 function mark(id:string,field:Visit['field'],present:boolean){
  try{
   const updated=change(visitsOn(day),{archerId:id,shift,field},present)
   localStorage.setItem(keyFor(day),JSON.stringify(updated))
   plan({...plans,[day+shift+id]:field})
   tell('Asistencia guardada en este navegador')
  }catch{alert('No se pudo guardar la asistencia. Comprueba el almacenamiento del navegador.')}
 }
 function add(a:Archer){
  try{
   localStorage.setItem(storage,JSON.stringify([a,...read()]))
   edit(undefined);search(name(a));show('Todos');tell('Arquero agregado. Marca la casilla si asistió.')
  }catch{alert('No se pudo guardar el arquero en este navegador.')}
 }
 return <main className="directory" id="asistencia">
  <div className="heading"><h1>Asistencia</h1>
   <button className="primary" onClick={()=>edit(newArcher())}><Plus size={18}/>Agregar arquero</button>
  </div>
  <small>Demo · Guardado automático en este navegador. Usa solo datos de prueba.</small>
  <section>
   <div className="heading">
    <label>Fecha <input type="date" value={day} max={today} onChange={e=>{
     if(e.target.value&&e.target.validity.valid){date(e.target.value);tell('')}
    }}/></label>
    <div className="flex gap-2">{(['mañana','tarde'] as const).map(t=>
     <button key={t} className={shift===t?'primary':'soft'} aria-pressed={shift===t} onClick={()=>{turn(t);tell('');show('Todos')}}>{t==='mañana'?'Mañana':'Tarde'}</button>)}</div>
   </div>
   <div className="mt-5 flex flex-wrap gap-3 text-sm">
    {['En este turno · '+counts.total,'ARCUM · '+counts.ARCUM,'UAT · '+counts.UAT,'Total del día sin duplicados · '+total.total].map(s=>
     <strong key={s} className="rounded-lg bg-slate-100 px-3 py-2">{s}</strong>)}
   </div>
  </section>
  <section>
   <h2><ClipboardCheck/>Pase de lista · {list.length} en el directorio</h2>
   <div className="filters">
    <input type="search" aria-label="Buscar arquero" placeholder="Buscar por nombre o apellidos" value={query} onChange={e=>search(e.target.value)}/>
    <select aria-label="Filtrar asistencia" value={filter} onChange={e=>show(e.target.value)}>
     <option>Todos</option><option>Presentes</option><option>Sin marcar</option>
    </select>
   </div>
   <small aria-live="polite">{feedback||'Elige el campo y marca a quienes asistieron. Puedes corregir el campo después.'}</small>
   {shown.map(a=>{
    const field=here.get(a.id)??plans[day+shift+a.id]??'ARCUM'
    return <div className="person" key={a.id}>
     <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
      <input className="size-5 shrink-0 accent-blue-700" type="checkbox" checked={here.has(a.id)} onChange={e=>mark(a.id,field,e.target.checked)}/>
      <span className="min-w-0 break-words">{name(a)}<small>{division(a.info.Nacimiento,Number(day.slice(0,4)))}</small></span>
     </label>
     <select aria-label={'Campo de '+name(a)} value={field} onChange={e=>{
      const value=e.target.value as Visit['field']
      if(here.has(a.id))mark(a.id,value,true)
      else {plan({...plans,[day+shift+a.id]:value});tell('Marca la casilla para registrar la asistencia.')}
     }}><option>ARCUM</option><option>UAT</option></select>
    </div>
   })}
   {!shown.length&&<p className="empty">{list.length?'No hay coincidencias con estos filtros.':'Aún no hay arqueros. Agrega el primero para pasar lista.'}</p>}
  </section>
  {draft&&<Editor initial={draft} close={()=>edit(undefined)} save={add} families={[...new Set(list.map(a=>a.info.Familia).filter(Boolean))]}/>}
 </main>
}
