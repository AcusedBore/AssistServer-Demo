import Categories from './Categories'
import Grants from './AcademyGrants'
import {useState} from 'react'
import {academy,academyKey,type Place} from './academy'
import {currentRole} from './Actions'
import {rights} from './records'
import {commit} from './cloud'
export const manage=()=>rights(currentRole()).toggle
export default function Settings(){
 const [saved,set]=useState(academy)
 const [info,update]=useState(saved)
 const [draft,edit]=useState<Place>()
 const [message,tell]=useState('')
 const places=saved.places
 function save(next:typeof saved){
  if(!manage())return
  commit(()=>{
   if(JSON.stringify(academy())!==JSON.stringify(saved))throw Error('Hay cambios en otro equipo o pestaña. Recarga antes de guardar.')
   return [[academyKey,JSON.stringify(next)]]
  }).then(()=>{
   if(next.places===places)update(next)
   set(next);edit(undefined);tell('Cambios guardados.')
   window.dispatchEvent(new Event('academy'))
  }).catch((error:Error)=>tell('No se pudo guardar. '+error.message))
 }
 function change(p:Place){
  const name=p.name.trim()
  if(!name||places.some(x=>x.id!==p.id&&!x.name.localeCompare(name,'es',{sensitivity:'base'})))
   return tell('Ingresa un nombre de lugar único.')
  const item={...p,name,address:p.address.trim(),id:p.id||crypto.randomUUID()}
  const list=p.id?places.map(x=>x.id===p.id?item:x):[...places,item]
  if(!list.some(x=>x.active))return tell('Mantén al menos un lugar activo para pasar lista.')
  save({...saved,places:list})
 }
 return <main className="directory">
  <h1>Configuración de academia</h1>
  <section><h2>Información general</h2>
   <form onSubmit={e=>{e.preventDefault();if(info.name.trim())save({...info,name:info.name.trim(),places})}}>
    <div className="grid gap-4 sm:grid-cols-2 my-4">
     {([['name','Nombre de la academia','text'],['address','Dirección','text'],['phone','Teléfono','tel'],['email','Correo','email']] as const).map(([k,label,type])=>
      <label key={k}>{label}<input className="block w-full" required={k==='name'} type={type} maxLength={k==='name'?100:160} disabled={k==='name'} title={k==='name'?'El nombre lo cambia el Superadministrador desde el panel general':undefined} value={info[k]} onChange={e=>update({...info,[k]:e.target.value})}/></label>)}
    </div>
    <button className="primary" disabled={!!draft||!info.name.trim()}>Guardar información</button>
   </form>
  </section>
  <section>
   <div className="heading"><h2>Lugares de entrenamiento</h2>
    {!draft&&<button className="primary" onClick={()=>{tell('');edit({id:'',name:'',address:'',active:true})}}>+ Agregar lugar</button>}</div>
   <small>Desactivar un lugar conserva las asistencias anteriores. Al cambiar su nombre también se actualiza el historial.</small>
   {draft&&<form className="filters" onSubmit={e=>{e.preventDefault();change(draft)}}>
    <input autoFocus required maxLength={50} aria-label="Nombre del lugar" placeholder="Nombre del lugar" value={draft.name} onChange={e=>edit({...draft,name:e.target.value})}/>
    <input maxLength={160} aria-label="Dirección del lugar" placeholder="Dirección (opcional)" value={draft.address} onChange={e=>edit({...draft,address:e.target.value})}/>
    <button className="primary">Guardar lugar</button>
    <button className="soft" type="button" onClick={()=>{edit(undefined);tell('')}}>Cancelar</button>
   </form>}
   <p role="status" className="my-3 text-blue-800">{message}</p>
   {places.map(p=><div className="flex items-center flex-wrap gap-3 border-t border-slate-200 py-4" key={p.id}>
    <div className="flex-1 break-words"><strong>{p.name}</strong><p>{p.address}</p></div>
    <span className={p.active?'text-emerald-700':'text-slate-500'}>{p.active?'Activo':'Inactivo'}</span>
    {!draft&&<><button className="soft" onClick={()=>{tell('');edit(p)}}>Editar</button>
     <button className="soft" onClick={()=>change({...p,active:!p.active})}>{p.active?'Desactivar':'Activar'}</button></>}
   </div>)}
  </section>
  <Categories/>
  <Grants/>
 </main>
}
