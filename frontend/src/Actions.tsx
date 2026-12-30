import {fail,flight} from './popup'
import {Shot} from './PopupHost'
import {useState,useRef} from 'react'
import {hasPage} from './features'
import {apply,prepare,rights,canChange,canVisitPage,storeKey,type Group,type Entry} from './records'
import {commit} from './cloud'
import {store} from './memory'
import {read} from './archers/model'
import {loadArchers,removeArcher,setArcherActive} from './archers/remote'

// Los arqueros viven en su propia lista; lo demás, en el almacén en memoria.
const db:Storage={
 get length(){return store.length},
 key:i=>store.key(i),
 getItem:k=>k===storeKey('archers')?JSON.stringify(read()):store.getItem(k),
 setItem:(k,v)=>{if(k!==storeKey('archers'))store.setItem(k,v)},
 removeItem:k=>store.removeItem(k),
 clear:()=>store.clear()
}
let role=''
export const setRole=(next:string)=>{role=next}
export const currentRole=()=>role
export const canEditPeople=()=>rights(currentRole()).archers
export const canEditEvents=()=>rights(currentRole()).events
export function Status({inactive,set}:{inactive:boolean,set:(n:boolean)=>void}){
 return <select aria-label="Estado" value={inactive?'1':'0'} onChange={e=>set(e.target.value==='1')}><option value="0">Activos</option><option value="1">Inactivos</option></select>
}
export function Actions({group,item,label,done}:{group:Group,item:Entry,label:string,done:()=>void}){
 const access=rights(currentRole())
 const ref=useRef<HTMLDialogElement>(null)
 const [state,set]=useState<{toggle:boolean,plan:ReturnType<typeof prepare>}>()
 const [word,type]=useState('')
 const [fired,fire]=useState(false)
 const reversible=group!=='events'&&group!=='meets'
 const action=item.inactive?'Reactivar':'Desactivar'
 function open(toggle:boolean){
  try{
   if(!toggle&&(group==='archers'||group==='coaches')){
    const events=JSON.parse(store.getItem(storeKey('meets'))??'[]') as import('./sports/model').Meet[]
    if(events.some(e=>e.closed&&(group==='archers'?e.rows.some(r=>r.id===item.id):e.coach===item.id))){
     fail('Tiene eventos cerrados. Puedes desactivar su ficha para conservar el historial.')
     return
    }
   }
   const plan=prepare(db,group,item.id,toggle)
   if(plan.original!==JSON.stringify(item))throw Error()
   set({toggle,plan});type('');fire(false);ref.current?.showModal()
  }catch{fail('No se pudo comprobar el registro. Recarga antes de continuar.')}
 }
 if(!canChange(currentRole(),group)||(!reversible&&!access.remove))return null
 return <div className="flex flex-wrap items-center gap-3 text-sm">
  {reversible&&<button className="py-2 text-blue-800" type="button" onClick={()=>open(true)}>{action}</button>}
  {access.remove&&<button type="button" className="py-2 text-red-700" onClick={()=>open(false)}>Eliminar</button>}
  <dialog ref={ref} className="m-auto whitespace-normal w-[min(92vw,460px)] rounded-2xl p-6 text-base text-slate-800 backdrop:bg-slate-900/50" aria-label="Confirmar acción">
   {state&&<>
    <Shot state={fired?'fired':'loaded'}/>
    <h2>{state.toggle?action:'Eliminar definitivamente'}</h2>
    <strong className="my-3 block break-words">{label}</strong>
    {state.toggle?<p>Se conservará todo el historial. Puedes revertir el cambio desde el filtro de estado.</p>:<>
     <p>{state.plan.details.join(' · ')}</p>
     <p className="my-3 text-red-800">Esta acción no se puede deshacer. No hay papelera.</p>
     <label>Escribe ELIMINAR para confirmar<input className="mt-2 w-full" value={word} autoComplete="off" onChange={e=>type(e.target.value)}/></label>
    </>}
    <div className="mt-5 flex flex-wrap justify-end gap-3">
     <button type="button" className="soft" disabled={fired} onClick={()=>ref.current?.close()}>Cancelar</button>
     <button type="button" disabled={fired||(!state.toggle&&word!=='ELIMINAR')} className={'rounded-lg px-3 py-2 text-white disabled:opacity-40 '+(state.toggle?'bg-blue-700':'bg-red-700')} onClick={async()=>{
      fire(true)
      await new Promise(done=>setTimeout(done,flight()))
      try{
       if(group==='archers'){
        if(state.toggle)await setArcherActive(item.id,!!item.inactive)
        else await removeArcher(item.id)
       }
       await commit(()=>{
        // Los cambios se juntan y se guardan de una sola vez en la base.
        const changes=new Map<string,string>()
        apply({...db,get length(){return db.length},getItem:k=>changes.get(k)??db.getItem(k),
         setItem:(k,v)=>{if(k!==storeKey('archers'))changes.set(k,v)}},group,item.id,state.toggle,currentRole(),state.plan)
        return [...changes]
       })
       if(group==='archers')await loadArchers(false)
      }catch(error){fire(false);fail('No se confirmó el cambio. '+(error as Error).message);return}
      ref.current?.close();done()
     }}>{state.toggle?action:'Eliminar definitivamente'}</button>
    </div>
   </>}
  </dialog>
 </div>
}

export function canVisit(page:string){
 if(!hasPage(page))return false
// Consulta solo tiene la Vista general.
 const role=currentRole()
 if(role==='Consulta'||page==='vista')return role==='Consulta'&&page==='vista'
 return canVisitPage(role,page)
}
