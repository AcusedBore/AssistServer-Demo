import {useState,useRef} from 'react'
import {apply,prepare,rights,roles,type Group,type Entry} from './records'
export const demoRole=()=>sessionStorage.getItem('assist.demo.role')||roles[0]
export function Role(){
 return <label className="ml-auto text-xs text-slate-600">Vista
  <select className="ml-1 max-w-32" aria-label="Vista por rol" value={demoRole()} onChange={e=>{
   if(!confirm('Cambiar de vista recargará la página. Se perderán los cambios sin guardar. ¿Continuar?'))return
   sessionStorage.setItem('assist.demo.role',e.target.value);location.reload()
  }}>{roles.map(r=><option key={r}>{r}</option>)}</select>
 </label>
}
export function Status({inactive,set}:{inactive:boolean,set:(n:boolean)=>void}){
 return <select aria-label="Estado" value={inactive?'1':'0'} onChange={e=>set(e.target.value==='1')}><option value="0">Activos</option><option value="1">Inactivos</option></select>
}
export function Actions({group,item,label,done}:{group:Group,item:Entry,label:string,done:()=>void}){
 const access=rights(demoRole())
 const ref=useRef<HTMLDialogElement>(null)
 const [state,set]=useState<{toggle:boolean,plan:ReturnType<typeof prepare>}>()
 const [word,type]=useState('')
 const reversible=group!=='events'&&group!=='meets'
 const action=item.inactive?'Reactivar':'Desactivar'
 function open(toggle:boolean){
  try{
   const plan=prepare(localStorage,group,item.id,toggle)
   if(plan.original!==JSON.stringify(item))throw Error()
   set({toggle,plan});type('');ref.current?.showModal()
  }catch{alert('No se pudo comprobar el registro. Recarga antes de continuar.')}
 }
 if(!access.toggle||(!reversible&&!access.remove))return null
 return <div className="flex flex-wrap items-center gap-3 text-sm">
  {reversible&&<button className="py-2 text-blue-800" type="button" onClick={()=>open(true)}>{action}</button>}
  {access.remove&&<button type="button" className="py-2 text-red-700" onClick={()=>open(false)}>Eliminar</button>}
  <dialog ref={ref} className="m-auto whitespace-normal w-[min(92vw,460px)] rounded-2xl p-6 text-base text-slate-800 backdrop:bg-slate-900/50" aria-label="Confirmar acción">
   {state&&<>
    <h2>{state.toggle?action:'Eliminar definitivamente'}</h2>
    <strong className="my-3 block break-words">{label}</strong>
    {state.toggle?<p>Se conservará todo el historial. Puedes revertir el cambio desde el filtro de estado.</p>:<>
     <p>{state.plan.details.join(' · ')}</p>
     <p className="my-3 text-red-800">Esta acción no se puede deshacer. No hay papelera.</p>
     <label>Escribe ELIMINAR para confirmar<input className="mt-2 w-full" value={word} autoComplete="off" onChange={e=>type(e.target.value)}/></label>
    </>}
    <div className="mt-5 flex flex-wrap justify-end gap-3">
     <button type="button" className="soft" onClick={()=>ref.current?.close()}>Cancelar</button>
     <button type="button" disabled={!state.toggle&&word!=='ELIMINAR'} className={'rounded-lg px-3 py-2 text-white disabled:opacity-40 '+(state.toggle?'bg-blue-700':'bg-red-700')} onClick={()=>{
      try{apply(localStorage,group,item.id,state.toggle,demoRole(),state.plan)}
      catch{alert('No se confirmó el cambio. Revisa los datos y recarga la página.');return}
      ref.current?.close();done()
     }}>{state.toggle?action:'Eliminar definitivamente'}</button>
    </div>
   </>}
  </dialog>
 </div>
}

export function canVisit(page:string){
 const role=demoRole()
 if(page==='usuarios')return role==='Dueño'||role==='Superadministrador'
 return rights(role).toggle||['asistencia','semana','controles','competencias','evaluaciones'].includes(page)
}
