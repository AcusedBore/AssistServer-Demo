import {meets} from './sports/model'
import {useState,useEffect} from 'react'
import {Actions,Status,demoRole} from './Actions'
import {records,storeKey,roles,rights,type Entry} from './records'
import {dateKey} from './attendance'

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
 const [month,selectMonth]=useState('')
 useEffect(()=>{
  if(users)return
  const timer=setInterval(()=>refresh(n=>n+1),60000)
  return ()=>clearInterval(timer)
 },[users])
 const now=new Date()
 const events=users?[]:localEvents(now).filter(e=>month?e.day.startsWith(month):e.days>=0)
 const group=users?'users':'events'
 const items=users?records<RecordItem>(group).filter(x=>!!x.inactive===inactive).sort((a,b)=>a.day.localeCompare(b.day)):[]
 const role=demoRole()
 if(users&&!rights(role).toggle)return <p>Usuarios requiere un perfil de administración.</p>
 const assignable=role==='Administrador'?['Entrenador']:roles.slice(1)
 return <main className="directory" id={users?'usuarios':'calendario'}>
  <div className="heading"><h1>{users?'Usuarios':'Eventos'}</h1>
   {!draft&&<button className="primary" onClick={()=>edit({id:crypto.randomUUID(),title:'',detail:'',day:month&&!dateKey(now).startsWith(month)?month+'-01':dateKey(now),role:'Entrenador'})}>{users?'Agregar usuario de prueba':'Nuevo evento'}</button>}
  </div>
  <small>{users?'Simulación local. Estos perfiles no crean accesos, no envían correos ni modifican cuentas reales.':'Los controles y competencias se administran desde Evaluación.'}</small>
  {draft?<section><form className="flex flex-col gap-4" onSubmit={e=>{
   e.preventDefault()
   const data=records<RecordItem>(group)
   if(JSON.stringify(data.find(x=>x.id===draft.id))!==JSON.stringify(draft.title?draft:undefined))return alert('El registro cambió. Recarga la lista.')
   const values=new FormData(e.currentTarget)
   const item={...draft,...Object.fromEntries(values),title:String(values.get('title')).trim()}
   if(!item.title)return alert('Escribe un nombre.')
   try{localStorage.setItem(storeKey(group),JSON.stringify([item,...data.filter(x=>x.id!==draft.id)]))}
   catch{return alert('No se pudo guardar.')}
   if(!users&&(month||item.day<dateKey(now)))selectMonth(item.day.slice(0,7))
   set(!!item.inactive);edit(undefined)
  }}>
   <label>Nombre <input required name="title" defaultValue={draft.title}/></label>
   {users?<label>Rol <select name="role" defaultValue={draft.role}>{assignable.map(r=><option key={r}>{r}</option>)}</select></label>:
    <label>Fecha <input required type="date" name="day" defaultValue={draft.day}/></label>}
   <label>{users?'Correo de prueba':'Lugar y hora'} <input type={users?'email':'text'} name="detail" defaultValue={draft.detail}/></label>
   <footer><button className="soft" type="button" onClick={()=>edit(undefined)}>Cancelar</button><button className="primary">Guardar</button></footer>
  </form></section>:<section>
   {!users&&<>
    <div className="filters">
     <button className={month?'soft':'primary'} onClick={()=>selectMonth('')}>Próximos</button>
     <label>Consultar mes <input type="month" value={month} onChange={e=>selectMonth(e.target.value)}/></label>
    </div>
    {events.map((e,i)=>{
     const date=new Date(e.day+'T12:00:00')
     const heading=!i||events[i-1].day.slice(0,7)!==e.day.slice(0,7)
     return <div key={e.kind+e.id}>
      {heading&&<h2 className="mt-5 capitalize">{date.toLocaleDateString('es-MX',{month:'long',year:'numeric'})}</h2>}
      <div className="flex flex-wrap items-center gap-4 border-b border-slate-200 py-4">
       <div className="stamp">{date.getDate()}<small>{date.toLocaleDateString('es-MX',{weekday:'short'})}</small></div>
       <div className="flex-1 min-w-36"><strong>{e.title}</strong><small>{e.source?['Evento',e.detail].filter(Boolean).join(' · '):e.detail}</small></div>
       {e.source?<><button className="soft" onClick={()=>edit(e.source!)}>Editar</button>
        <Actions group="events" item={e.source} label={e.title} done={()=>refresh(n=>n+1)}/></>:
        <a className="soft" href={e.kind==='Control'?'#controles':'#competencias'}>{e.kind==='Control'?'Ir a controles':'Ir a competencias'} →</a>}
      </div>
     </div>
    })}
    {!events.length&&<p className="empty">{month?'Sin eventos en este mes.':'Sin próximos eventos.'}</p>}
   </>}
   {users&&<Status inactive={inactive} set={set}/>}
   {items.map(item=><div key={item.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 py-4">
    <span>{item.title}<small>{users?item.role:item.day} · {item.detail}</small></span>
    {(!users||assignable.includes(item.role))&&<>
     <button className="soft" onClick={()=>edit(item)}>Editar</button>
     <Actions group={group} item={item} label={item.title} done={()=>refresh(n=>n+1)}/>
    </>}
   </div>)}
   {users&&!items.length&&<p className="empty">Sin registros.</p>}
  </section>}
 </main>
}
