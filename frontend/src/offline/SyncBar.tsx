// Avisos sobre la aplicación normal: sin conexión, pendientes y lo que hay que decidir.
import {useEffect,useState} from 'react'
import {ask} from '../popup'
import {conflicts,drop,kit as readKit,pending,sync} from './outbox'
import {describe,money} from './describe'
import type {Kit} from './kit'
import type {Op} from './ops'

export default function SyncBar({user,capture}:{user:string,capture:()=>void}){
 const [ops,setOps]=useState<Op[]>([])
 const [kit,setKit]=useState<Kit>()
 const [offline,set]=useState(!navigator.onLine)
 useEffect(()=>{
  const reload=()=>{pending(user).then(setOps);readKit().then(setKit)}
  const send=()=>{set(false);sync(user).then(out=>{
   if(out.expired)location.reload()
   if(out.sent)window.dispatchEvent(new Event('uploaded'))
  }).catch(()=>{})}
  const lost=()=>set(true),found=()=>set(false)
  reload();send()
  window.addEventListener('outbox',reload);window.addEventListener('online',send);window.addEventListener('focus',send)
  window.addEventListener('offline',lost);window.addEventListener('unreachable',lost);window.addEventListener('reachable',found)
  return ()=>{window.removeEventListener('outbox',reload);window.removeEventListener('online',send);window.removeEventListener('focus',send)
   window.removeEventListener('offline',lost);window.removeEventListener('unreachable',lost);window.removeEventListener('reachable',found)}
 },[user])
 const resolve=async(id:string)=>{const out=await sync(user,new Set([id]));if(out.sent)window.dispatchEvent(new Event('uploaded'))}
 return <>
  {offline&&<div role="alert" className="flex flex-wrap items-center justify-center gap-3 bg-amber-100 px-4 py-2 text-sm text-amber-900">
   Sin conexión<button className="font-semibold underline" onClick={capture}>Capturar sin internet</button>
  </div>}
  {!!ops.length&&<div className="bg-sky-50 px-4 py-2 text-sm text-sky-900">
   <p>{ops.length} {ops.length===1?'captura':'capturas'} por subir
    <button className="ml-3 font-semibold underline" onClick={()=>sync(user).then(out=>{if(out.sent)window.dispatchEvent(new Event('uploaded'))})}>Subir ahora</button></p>
   {ops.flatMap(op=>{
    const conflict=conflicts.find(c=>c.id===op.id)
    if(!conflict)return []
    const payment=op.kind==='payment'
    return [<div key={op.id} className="mt-2 flex flex-wrap items-center gap-3 border-t border-sky-200 pt-2">
     <span className="min-w-0 flex-1 break-words">{describe(op,kit)}. <strong>{conflict.reason}</strong></span>
     {(!payment||!!conflict.due)&&<button className="underline" onClick={()=>resolve(op.id)}>{payment?'Registrar solo '+money(conflict.due!):'Usar la mía'}</button>}
     <button className="underline" onClick={async()=>{if(await ask('¿Descartar esta captura? '+describe(op,kit)))drop(user,op.id)}}>{payment?'Descartar':'Quedarme con la de la base'}</button>
    </div>]
   })}
  </div>}
 </>
}
