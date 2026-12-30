import {ask,fail} from './popup'
import Modal from './Modal'
import DateField from './DateField'
import {meets} from './sports/model'
import {useState,useEffect,useRef} from 'react'
import {Actions,Status,currentRole,canVisit,canEditEvents} from './Actions'
import {records,storeKey,roles,type Entry} from './records'
import {dateKey} from './attendance'
import {commit} from './cloud'
import PaginatedList from './Pagination'

type RecordItem=Entry & {title:string,detail:string,day:string,role:string}
export function localEvents(date:Date){
 const start=new Date(date.getFullYear(),date.getMonth(),date.getDate())
 const manual=records<RecordItem>('events').filter(e=>!e.inactive).map(e=>({...e,kind:'Evento',time:'',source:e}))
 const sports=meets().map(e=>({id:e.id,title:e.title,day:e.day,time:e.time,kind:e.kind,
  detail:[e.kind,e.site,e.time].filter(Boolean).join(' · '),source:null}))
 return [...manual,...sports].sort((a,b)=>(a.day+a.time).localeCompare(b.day+b.time)).map(e=>({...e,days:Math.round((+new Date(e.day+'T00:00:00')-+start)/86400000)}))
}
export default function Registry({users}:{users:boolean}){
 const [inactive,set]=useState(false)
 const [draft,edit]=useState<RecordItem>()
 const [,refresh]=useState(0)
 const [query,search]=useState('')
 // Un clic fuera o Esc no debe tirar lo capturado sin preguntar.
 const dirty=useRef(false)
 useEffect(()=>{dirty.current=false},[draft])
 const leave=async()=>{if(!dirty.current||await ask('¿Descartar los cambios sin guardar?'))edit(undefined)}
 useEffect(()=>{
  if(users)return
  const timer=setInterval(()=>refresh(n=>n+1),60000)
  return ()=>clearInterval(timer)
 },[users])
 const now=new Date()
 const clean=(s:string)=>s.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 const term=clean(query)
 const events=users?[]:localEvents(now).filter(e=>{
  if(!term)return e.days>=0
  const date=new Date(e.day+'T12:00:00')
  const text=clean([e.title,e.kind,e.detail,e.day,e.day.split('-').reverse().join('/'),date.toLocaleDateString('es-MX',{dateStyle:'long'})].join(' '))
  return term.split(/\s+/).every(word=>text.includes(word))
 })
 const group=users?'users':'events'
 const items=users?records<RecordItem>(group).filter(x=>!!x.inactive===inactive).sort((a,b)=>a.day.localeCompare(b.day)):[]
 const role=currentRole()
 const editable=canEditEvents()
 if(users&&!canVisit('usuarios'))return <p>Acceso restringido.</p>
 const assignable=role==='Administrador'?['Entrenador']:roles.slice(1)
 return <main className="directory" id={users?'usuarios':'calendario'}>
  <div className="heading"><h1>{users?'Usuarios':'Eventos'}</h1>
   {editable&&<button className="primary" onClick={()=>edit({id:crypto.randomUUID(),title:'',detail:'',day:dateKey(now),role:'Entrenador'})}>{users?'Agregar usuario':'Nuevo evento'}</button>}
  </div>
  <small>{users?'Registrar un perfil no crea una cuenta de acceso.':'La búsqueda incluye eventos pasados. Los controles y competencias se administran desde Evaluación.'}</small>
  {editable&&draft&&<Modal title={draft.title?'Editar '+(users?'usuario':'evento'):users?'Agregar usuario':'Nuevo evento'} close={()=>void leave()}><form onInput={()=>dirty.current=true} onSubmit={e=>{
   e.preventDefault()
   const values=new FormData(e.currentTarget)
   const item={...draft,...Object.fromEntries(values),title:String(values.get('title')).trim()}
   if(!item.title)return void fail('Escribe un nombre.')
   commit(()=>{
    const data=records<RecordItem>(group)
    if(JSON.stringify(data.find(x=>x.id===draft.id))!==JSON.stringify(draft.title?draft:undefined))throw Error('El registro cambió. Recarga la lista.')
    return [[storeKey(group),JSON.stringify([item,...data.filter(x=>x.id!==draft.id)])]]
   }).then(()=>{
    if(!users)search(item.day<dateKey(now)?item.title:'')
    set(!!item.inactive);edit(undefined)
   }).catch((error:Error)=>fail('No se pudo guardar. '+error.message))
  }}>
   <label>Nombre <input required name="title" defaultValue={draft.title}/></label>
   {users?<label>Rol <select name="role" defaultValue={draft.role}>{assignable.map(r=><option key={r}>{r}</option>)}</select></label>:
    <label>Fecha <DateField required name="day" defaultValue={draft.day}/></label>}
   <label>{users?'Correo':'Lugar y hora'} <input type={users?'email':'text'} name="detail" defaultValue={draft.detail}/></label>
   <footer className="actions"><button className="soft" type="button" onClick={()=>void leave()}>Cancelar</button><button className="primary">Guardar</button></footer>
  </form></Modal>}
  <section>
   {!users&&<>
    <div className="filters">
     <input type="search" aria-label="Buscar eventos" placeholder="Buscar por nombre, tipo, lugar o fecha" value={query} onChange={e=>search(e.target.value)}/>
     {term&&<button className="soft" onClick={()=>search('')}>Limpiar</button>}
    </div>
    <PaginatedList items={events} resetKey={term} label="Eventos">{page=>page.map((e,i)=>{
     const date=new Date(e.day+'T12:00:00')
     const heading=!i||page[i-1].day.slice(0,7)!==e.day.slice(0,7)
     return <div key={e.kind+e.id}>
      {heading&&<h2 className="mt-5 capitalize">{date.toLocaleDateString('es-MX',{month:'long',year:'numeric'})}</h2>}
      <div className="flex flex-wrap items-center gap-4 border-b border-slate-200 py-4">
       <div className="stamp">{date.getDate()}<small>{date.toLocaleDateString('es-MX',{weekday:'short'})}</small></div>
       <div className="flex-1 min-w-36"><strong>{e.title}</strong><small>{e.source?['Evento',e.detail].filter(Boolean).join(' · '):e.detail}</small></div>
       {e.source?(editable&&<div className="ml-auto flex items-center gap-3"><button className="soft" onClick={()=>edit(e.source!)}>Editar</button>
        <Actions group="events" item={e.source} label={e.title} done={()=>refresh(n=>n+1)}/></div>):
        <a className="soft" href={e.kind==='Control'?'#controles':'#competencias'}>{e.kind==='Control'?'Ir a controles':'Ir a competencias'} →</a>}
      </div>
     </div>
    })}</PaginatedList>
    {!events.length&&<p className="empty">{term?'Sin coincidencias.':'Sin próximos eventos.'}</p>}
   </>}
   {users&&<Status inactive={inactive} set={set}/>}
   {users&&<PaginatedList items={items} resetKey={String(inactive)} label="Perfiles">{page=>page.map(item=><div key={item.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 py-4">
    <span>{item.title}<small>{users?item.role:item.day} · {item.detail}</small></span>
    {(!users||assignable.includes(item.role))&&<>
     <button className="soft" onClick={()=>edit(item)}>Editar</button>
     <Actions group={group} item={item} label={item.title} done={()=>refresh(n=>n+1)}/>
    </>}
   </div>)}</PaginatedList>}
   {users&&!items.length&&<p className="empty">Sin registros.</p>}
  </section>
 </main>
}
