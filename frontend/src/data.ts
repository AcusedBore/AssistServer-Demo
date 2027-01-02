import {rights} from './records'
// Carga por pantalla: pide solo lo que se va a mostrar y lo reutiliza un minuto.
import {useCallback,useEffect,useState} from 'react'
import {ApiError} from './api'
import {loadArchers} from './archers/remote'
import {loadGrants} from './grants'
import {load} from './cloud'
import {currentRole} from './Actions'
import {freshness,needs} from './screens'
import {academy} from './academy'
import {read} from './archers/model'
import {dateKey} from './attendance'
import {meets} from './sports/model'
import {category} from './Categories'
import {buildKit} from './offline/kit'
import {setDataAccess,type Resource} from './sessionData'
import {saveKit} from './offline/outbox'

const screenNeeds=(page:string)=>['','inicio'].includes(page)&&rights(currentRole()).finance?[...needs(page),'payments']:needs(page)
const cache=freshness(60000)
globalThis.addEventListener?.('uploaded',()=>cache.expire())
let line:Promise<unknown>=Promise.resolve()

let keeping=false
function keep(){
 const year=new Date().getFullYear()
 return saveKit({academy:sessionStorage.getItem('assist.academy')??undefined,...buildKit({today:dateKey(new Date()),places:academy().places,meets:meets(),
  archers:read().map(a=>({...a,category:a.info.Categoría??category(a.info.Nacimiento,year)}))})})
}
// Solo para las cuentas que capturan: baja y guarda cifrada la lista mínima.
export const keepOffline=(on:boolean)=>{keeping=on;return on?ensure('kit',true):Promise.resolve()}

export function ensure(page:string,force:boolean){
 const next=line.then(async()=>{
  const wanted=screenNeeds(page),names=force?wanted:cache.stale(wanted)
  if(!names.length)return
  const coach=currentRole()==='Entrenador'
  const docs=names.filter(n=>n!=='archers'&&n!=='grants')
  // Solo se puede guardar lo que se acaba de leer bien.
  const touched:Resource[]=[...(names.includes('archers')?['archers' as const]:[]),...(names.includes('grants')?['grants' as const]:[]),...(docs.length?['docs' as const]:[])]
  try{
   await Promise.all([
    names.includes('archers')?loadArchers(coach):null,
    names.includes('grants')&&rights(currentRole()).billing?loadGrants():null,
    docs.length?load(docs):null
   ])
  }catch(error){touched.forEach(r=>setDataAccess(r,false));throw error}
  touched.forEach(r=>setDataAccess(r,true))
  cache.mark(names)
  // Con la lista al día se actualiza lo que queda guardado para capturar sin internet.
  if(keeping&&cache.seen(needs('kit')))await keep().catch(()=>{})
  window.dispatchEvent(new Event('storage'))
 })
 line=next.catch(()=>{})
 return next
}

// Una pantalla sin permiso no carga nada: enseguida se redirige a otra.
export function useScreen(page:string,allowed:boolean){
 const [,done]=useState(0)
 const [problem,tell]=useState('')
 const [busy,wait]=useState(false)
 const run=useCallback((force:boolean)=>{
  if(force)wait(true)
  if(!allowed)return
  tell('')
  ensure(page,force).catch((error:ApiError)=>{if(error.status===401)location.reload()
   else tell(error.message)})
   .finally(()=>{wait(false);done(n=>n+1)})
 },[page,allowed])
 useEffect(()=>{
  run(false)
  // También al volver a la pestaña, para ver lo capturado en otro equipo.
  const back=()=>run(false)
  window.addEventListener('focus',back)
  // Tras subir capturas se vuelve a leer.
  const fresh=()=>run(true)
  window.addEventListener('uploaded',fresh)
  return ()=>{window.removeEventListener('focus',back);window.removeEventListener('uploaded',fresh)}
 },[run])
 return {ready:cache.seen(screenNeeds(page)),problem,busy,reload:()=>run(true)}
}
