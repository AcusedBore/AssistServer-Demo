// Ventana del Superadministrador: qué funciones usa una academia.
import {useEffect,useState} from 'react'
import {X} from 'lucide-react'
import {api} from './api'
import {enabled,features} from './features'

export default function AcademyFeatures({academy,sample,close}:{academy:{id:string,name:string},sample?:{off:string[],keep:(off:string[])=>void},close:()=>void}){
 const [off,set]=useState<string[]|undefined>(sample?.off)
 const [message,tell]=useState('')
 // Un cambio a la vez: cada envío lleva la lista completa y el anterior podría pisar al nuevo.
 const [saving,wait]=useState(false)
 const demo=!!sample
 useEffect(()=>{
  if(demo)return
  let current=true
  api<{off:string[]}>('academies/'+academy.id+'/features').then(r=>{if(current)set(r.off)}).catch((error:Error)=>{if(current)tell(error.message)})
  return ()=>{current=false}
 },[academy.id,demo])
 async function toggle(key:string,on:boolean){
  if(!off||saving)return
  const next=on?off.filter(x=>x!==key):[...off,key]
  set(next)
  if(sample){sample.keep(next);return tell('Demostración: nada se guarda.')}
  tell('Guardando…');wait(true)
  try{await api('academies/'+academy.id+'/features','PUT',{off:next});tell('Guardado. Se aplica cuando la academia recargue la página.')}
  catch(error){set(off);tell((error as Error).message)}
  finally{wait(false)}
 }
 return <dialog className="featureDialog" aria-label={'Funciones de '+academy.name} ref={node=>{if(node&&!node.open)node.showModal()}} onCancel={e=>{e.preventDefault();close()}}>
  <header><div><h2>Funciones</h2><p>{academy.name}</p></div><button type="button" aria-label="Cerrar" onClick={close}><X/></button></header>
  <p className="hint">Apagar una función la oculta y no deja guardar en ella. No borra datos.</p>
  {!off?<p className="hint">{message||'Cargando…'}</p>:<ul>{features.map(([key,label,parent])=>{
   const blocked=!!parent&&!enabled(off,parent)
   return <li key={key} className={parent?'inside':''}><label className={blocked?'blocked':''}>
    <span>{label}{parent&&<small>dentro de {features.find(f=>f[0]===parent)![1]}</small>}</span>
    <input type="checkbox" role="switch" disabled={blocked||saving} checked={enabled(off,key)} onChange={e=>toggle(key,e.target.checked)}/>
   </label></li>
  })}</ul>}
  {off&&<p role="status">{message}</p>}
 </dialog>
}
