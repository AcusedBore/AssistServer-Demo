import {ask,fail} from './popup'
import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from 'react'
import {api,ApiError,profile,type Me} from './api'
import {setRole} from './Actions'
import Dashboard from './Dashboard'
import {loadArchers,uploadLocal} from './archers/remote'
import {read} from './archers/model'
import {base} from './scope'
import {isDemo,seed,purge} from './demoData'
import {loadGrants} from './grants'
import {connect,refresh} from './cloud'
import {setMedicalPrivacyReady} from './medical'
import {createDataLoader,emptyDataStates,pageResources,resources,resourceLabels,resetDataAccess,setDataAccess,sessionExpired,type DataStates,type Resource} from './sessionData'

const labels={superadmin:'Superadministrador',owner:'Dueño',admin:'Administrador',coach:'Entrenador'}
const idle=30*60*1000
const Current=createContext<Me|null>(null)
const Data=createContext<{states:DataStates,retry:(keys:Resource[])=>void}|null>(null)

export function DataWarnings(){
 const data=useContext(Data)
 if(!data)return null
 const failed=resources.filter(key=>data.states[key].phase==='error')
 if(!failed.length)return null
 return <div role="alert" className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-950">
  <p className="font-semibold">Tu sesión sigue abierta. Algunos datos no se pudieron actualizar.</p>
  {failed.map(key=><p key={key} className="mt-2">{resourceLabels[key]}: {data.states[key].message}</p>)}
  <button className="mt-3 font-semibold underline" onClick={()=>data.retry(failed)}>Reintentar</button>
 </div>
}
export function SectionDataGuard({page,children}:{page:string,children:ReactNode}){
 const data=useContext(Data)
 if(!data)return null
 const required=pageResources(page),missing=required.filter(key=>!data.states[key].ready)
 const failed=missing.some(key=>data.states[key].phase==='error')
 return <>{missing.length>0&&<p role="status" className="mb-4 rounded-lg bg-slate-100 p-4">{failed?'Esta sección está pausada hasta actualizar sus datos. Puedes usar las demás secciones.':'Cargando datos de esta sección…'}</p>}
  {required.every(key=>data.states[key].hasData)&&<div inert={missing.length>0} className={missing.length?'opacity-50':undefined}>{children}</div>}
 </>
}

// Las claves del navegador se calculan al cargar la página, así que cambiar de academia la recarga.
function scoped(me:Me){
 const id=me.academy?.id??''
 const name=me.academy?.name??''
 if((sessionStorage.getItem('assist.academy')??'')===id){sessionStorage.setItem('assist.academy.name',name);return true}
 sessionStorage.setItem('assist.academy',id)
 sessionStorage.setItem('assist.academy.name',name)
 location.reload()
 return false
}
async function leave(){
 try{await api('logout','POST')}catch{/* la sesión caduca sola en el servidor */}
 sessionStorage.clear()
 location.hash=''
 location.reload()
}
export async function enter(academyId:string|null){
 try{
  const me=await profile('context','POST',{academyId})
  location.hash=''
  scoped(me)
 }catch(error){fail((error as Error).message)}
}

export default function Session({children}:{children:ReactNode}){
 const [me,set]=useState<Me|null>()
 const [problem,tell]=useState('')
 const [states,updateStates]=useState(emptyDataStates)
 const loader=useRef<ReturnType<typeof createDataLoader>|null>(null)
 const statesRef=useRef(states)
 const expire=()=>{
  loader.current?.dispose();resetDataAccess();setMedicalPrivacyReady(false);setRole('')
  tell('Tu sesión caducó. Inicia sesión de nuevo.');set(null)
 }
 async function accept(next:Me){
  loader.current?.dispose();resetDataAccess()
  setMedicalPrivacyReady(next.medicalPrivacy===true)
  setRole(labels[next.role])
  if(!scoped(next))return
  if(next.academy){
   const initial=emptyDataStates();statesRef.current=initial;updateStates(initial)
   const demo=isDemo(next.academy.name)
   let connected=false,uploaded=false,roster:Promise<void>|undefined
   const active=()=>controller.isActive()
   const directory=()=>roster??=loadArchers(next.role==='coach',active).then(async()=>{
    if(!uploaded&&next.role!=='coach'&&active()){await uploadLocal(active);uploaded=true}
   }).finally(()=>{roster=undefined})
   const controller=createDataLoader({
    archers:directory,
    grants:async()=>{if(next.role!=='coach')await loadGrants(active)},
    docs:async()=>{
     if(connected)await refresh(active)
     else {await connect(next.role,demo,active);connected=true}
     if(demo){await directory();if(active())seed(base,read())}
    }
   },(key,state)=>{
    setDataAccess(key,state.ready)
    statesRef.current={...statesRef.current,[key]:state};updateStates(statesRef.current)
    if(state.ready)window.dispatchEvent(new Event('storage'))
   },expire)
   loader.current=controller
   void controller.load()
  }
  if(!next.academy&&next.role==='superadmin')
   api<{id:string}[]>('academies').then(list=>purge(list.map(a=>a.id))).catch(()=>{})
  set(next)
 }
 // Al cambiar de sección se vuelve a leer, para ver lo que capturaron otros.
 useEffect(()=>{
  if(!me?.academy)return
  const sync=()=>{void loader.current?.load(resources.filter(key=>statesRef.current[key].ready))}
  // También al volver a la pestaña, para ver lo capturado en otro equipo.
  window.addEventListener('hashchange',sync);window.addEventListener('focus',sync)
  return ()=>{window.removeEventListener('hashchange',sync);window.removeEventListener('focus',sync)}
 },[me])
 async function check(){
  tell('')
  try{await accept(await profile('me'))}
  catch(error){if(sessionExpired(error))set(null);else tell((error as Error).message)}
 }
 useEffect(()=>{void check();return ()=>loader.current?.dispose()},[])
 useEffect(()=>{
  if(!me)return
  let last=Date.now(),sent=last
  const act=()=>{last=Date.now()}
  const events=['pointerdown','keydown','scroll'] as const
  events.forEach(e=>window.addEventListener(e,act,{passive:true}))
  const timer=setInterval(()=>{
   if(Date.now()-last>=idle)return void leave()
   if(last<=sent)return
   sent=Date.now()
   profile('me').catch((error:ApiError)=>{if(error.status===401)expire()})
  },60000)
  return ()=>{clearInterval(timer);events.forEach(e=>window.removeEventListener(e,act))}
 },[me])
 if(me===undefined)return <main className="p-6">{problem?<><h1>No se pudo comprobar la sesión</h1><p role="alert">{problem}</p><button className="mt-4 underline" onClick={()=>void check()}>Reintentar</button></>:<p>Cargando…</p>}</main>
 if(!me)return <Login key={problem} done={accept} problem={problem}/>
 if(!me.academy)return <Current.Provider value={me}>{me.role==='superadmin'?<Dashboard/>:<p className="p-6">Tu cuenta no tiene academia.</p>}</Current.Provider>
 return <Current.Provider value={me}>
  {me.role==='superadmin'&&<div className="flex flex-wrap items-center justify-center gap-3 bg-amber-100 px-4 py-2 text-sm text-amber-900">
   Viendo {me.academy.name} como Superadministrador
   <button className="font-semibold underline" onClick={()=>enter(null)}>Salir de la academia</button>
  </div>}
  <Data.Provider value={{states,retry:keys=>{void loader.current?.load(keys)}}}>{children}</Data.Provider>
 </Current.Provider>
}

export function Account(){
 const me=useContext(Current)
 if(!me)return null
 return <div className="ml-auto flex items-center gap-3 text-xs text-slate-600">
  <span>{me.name} · {labels[me.role]}</span>
  <button className="font-medium text-blue-800" onClick={async()=>{if(await ask('¿Cerrar sesión? Se perderán los cambios sin guardar.'))leave()}}>Cerrar sesión</button>
 </div>
}

function Login({done,problem}:{done:(me:Me)=>Promise<void>,problem:string}){
 const [message,tell]=useState(problem)
 const [busy,wait]=useState(false)
 return <main className="mx-auto mt-16 max-w-sm px-4">
  <section>
   <h1>ARCM</h1>
   <p className="mb-5 text-slate-600">Inicia sesión para continuar.</p>
   <form className="flex flex-col gap-4" onSubmit={async e=>{
    e.preventDefault()
    const data=Object.fromEntries(new FormData(e.currentTarget))
    wait(true);tell('')
    try{await done(await profile('login','POST',data))}
    catch(error){tell((error as Error).message)}
    finally{wait(false)}
   }}>
    <label>Correo<input className="mt-1 block w-full rounded-lg border border-slate-300 p-2" name="email" type="email" autoComplete="username" required/></label>
    <label>Contraseña<input className="mt-1 block w-full rounded-lg border border-slate-300 p-2" name="password" type="password" autoComplete="current-password" required/></label>
    <button className="rounded-lg bg-blue-700 px-4 py-2 font-medium text-white disabled:opacity-50" disabled={busy}>Entrar</button>
    <p role="alert" className="text-sm text-red-700">{message}</p>
   </form>
  </section>
 </main>
}
