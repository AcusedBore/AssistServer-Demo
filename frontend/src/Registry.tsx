import {useState} from 'react'
import {Actions,Status,demoRole} from './Actions'
import {records,storeKey,roles,rights,type Entry} from './records'
import {dateKey} from './attendance'

type RecordItem=Entry & {title:string,detail:string,day:string,role:string}
export function localEvents(date:Date){
 const start=new Date(date.getFullYear(),date.getMonth(),date.getDate())
 return records<RecordItem>('events').map(e=>({...e,days:Math.round((+new Date(e.day+'T00:00:00')-+start)/86400000)}))
}
export default function Registry({users}:{users:boolean}){
 const [inactive,set]=useState(false)
 const [draft,edit]=useState<RecordItem>()
 const [,refresh]=useState(0)
 const group=users?'users':'events'
 const items=records<RecordItem>(group).filter(x=>!!x.inactive===inactive).sort((a,b)=>a.day.localeCompare(b.day))
 const role=demoRole()
 if(users&&!rights(role).toggle)return <p>Usuarios requiere un perfil de administración.</p>
 const assignable=role==='Administrador'?['Entrenador']:roles.slice(1)
 return <main className="directory" id={users?'usuarios':'calendario'}>
  <div className="heading"><h1>{users?'Usuarios':'Eventos'}</h1>
   {!draft&&<button className="primary" onClick={()=>edit({id:crypto.randomUUID(),title:'',detail:'',day:dateKey(new Date()),role:'Entrenador'})}>{users?'Agregar usuario de prueba':'Nuevo evento'}</button>}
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
   set(!!item.inactive);edit(undefined)
  }}>
   <label>Nombre <input required name="title" defaultValue={draft.title}/></label>
   {users?<label>Rol <select name="role" defaultValue={draft.role}>{assignable.map(r=><option key={r}>{r}</option>)}</select></label>:
    <label>Fecha <input required type="date" name="day" defaultValue={draft.day}/></label>}
   <label>{users?'Correo de prueba':'Lugar y hora'} <input type={users?'email':'text'} name="detail" defaultValue={draft.detail}/></label>
   <footer><button className="soft" type="button" onClick={()=>edit(undefined)}>Cancelar</button><button className="primary">Guardar</button></footer>
  </form></section>:<section>
   {users&&<Status inactive={inactive} set={set}/>}
   {items.map(item=><div key={item.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 py-4">
    <span>{item.title}<small>{users?item.role:item.day} · {item.detail}</small></span>
    {(!users||assignable.includes(item.role))&&<>
     <button className="soft" onClick={()=>edit(item)}>Editar</button>
     <Actions group={group} item={item} label={item.title} done={()=>refresh(n=>n+1)}/>
    </>}
   </div>)}
   {!items.length&&<p className="empty">Sin registros.</p>}
  </section>}
 </main>
}
