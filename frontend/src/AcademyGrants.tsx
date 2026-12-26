import {useEffect,useState} from 'react'
import {currentRole} from './Actions'
import {loadGrants,saveGrants,type Grants as Data} from './grants'

export default function Grants(){
 const owner=['Dueño','Superadministrador'].includes(currentRole())
 const [data,set]=useState<Data>()
 const [name,rename]=useState('')
 const [exempt,exempted]=useState(false)
 const [busy,wait]=useState(false)
 const [message,tell]=useState('')
 async function load(){
  wait(true);tell('')
  try{set(await loadGrants())}catch(error){tell((error as Error).message)}finally{wait(false)}
 }
 useEffect(()=>{void load()},[])
 async function save(next:Data){
  if(!owner||busy)return
  wait(true);tell('')
  try{set(await saveGrants(next));rename('');exempted(false);tell('Becas guardadas.')}
  catch(error){tell((error as Error).message)}finally{wait(false)}
 }
 return <section>
  <div className="heading"><h2>Becas</h2><button type="button" className="soft" disabled={busy} onClick={()=>void load()}>Recargar becas</button></div>
  <p>Solo el dueño y el superadministrador pueden modificar las becas de esta academia. Desactivar una beca conserva la asignación de quienes ya la tienen.</p>
  <small>Los nombres se conservan para mantener el historial. La exención se aplica al guardar la ficha del arquero; no modifica pagos registrados. Se asignan en Mensualidades o en la ficha; en las que no exentan, ahí se pone el porcentaje de descuento.</small>
  {data?.items.map((item,i)=><div key={item.name} className="flex flex-wrap items-center gap-3 border-t border-slate-200 py-4">
   <strong className="flex-1">{item.name}</strong>
   <label><input type="checkbox" checked={item.exempt} disabled={!owner||busy} onChange={e=>void save({...data,items:data.items.map((x,j)=>j===i?{...x,exempt:e.target.checked}:x)})}/> Exenta mensualidad</label>
   <span>{item.active?'Activa':'Inactiva'}</span>
   {owner&&<button type="button" className="soft" disabled={busy} onClick={()=>void save({...data,items:data.items.map((x,j)=>j===i?{...x,active:!x.active}:x)})}>{item.active?'Desactivar':'Activar'}</button>}
  </div>)}
  {owner&&data&&<form className="filters" onSubmit={e=>{
   e.preventDefault()
   const value=name.trim(),normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
   if(!value||['Sin beca',...data.items.map(x=>x.name)].some(x=>normalize(x)===normalize(value)))return tell('Escribe un nombre de beca único.')
   void save({...data,items:[...data.items,{name:value,exempt,active:true}]})
  }}>
   <label>Nombre de la beca<input required maxLength={80} value={name} disabled={busy} onChange={e=>rename(e.target.value)}/></label>
   <label><input type="checkbox" checked={exempt} disabled={busy} onChange={e=>exempted(e.target.checked)}/> Exenta mensualidad</label>
   <button className="primary" disabled={busy||data.items.length>=100}>Agregar beca</button>
  </form>}
  <p role="status">{busy?'Cargando…':message}</p>
 </section>
}
