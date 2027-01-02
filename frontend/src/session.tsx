import {ask,fail} from './popup'
import {createContext,useContext,useEffect,useState,type ReactNode} from 'react'
import {api,ApiError,profile,type Me} from './api'
import {setRole} from './Actions'
import {setOff} from './features'
import {setExtra} from './records'
import Dashboard from './Dashboard'
import {loadArchers,uploadLocal} from './archers/remote'
import {read} from './archers/model'
import {base} from './scope'
import {isDemo,seed} from './demoData'
import {connect} from './cloud'
import {keepOffline} from './data'
import {captures,forget,leftOffline,pending,remember,setLeftOffline,sync,who,type Who} from './offline/outbox'
import {usable} from './offline/kit'
import {setMedicalPrivacyReady} from './medical'
import {resetDataAccess} from './sessionData'
import {academyTheme} from './academyTheme'
import ThemeSelect from './ThemeSelect'
import {InstallApp} from './PwaControls'
import ArcmLogo from './ArcmLogo'
import OfflineCapture from './offline/OfflineCapture'
import SyncBar from './offline/SyncBar'
import ConnectionNotice from './offline/ConnectionNotice'

const labels={superadmin:'Superadministrador',owner:'Dueño',admin:'Administrador',coach:'Entrenador',seller:'Tienda',viewer:'Consulta'}
const idle=30*60*1000
const Current=createContext<Me|null>(null)
const Exit=createContext<(()=>unknown)|null>(null)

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
 // Los nombres guardados se borran; lo pendiente espera cifrado a esta misma cuenta.
 await forget().catch(()=>{})
 try{await api('logout','POST')}catch{await setLeftOffline(true).catch(()=>{})}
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
 const [offline,go]=useState<Who>()
 const [online,connected]=useState(navigator.onLine)
 // El atributo también alcanza los diálogos que se dibujan fuera del panel.
 // Se retira al salir de ARCUM, volver a ARCM o cambiar de academia.
 useEffect(()=>{
  const root=document.documentElement,theme=academyTheme(me?.academy?.name)
  if(theme)root.dataset.academyTheme=theme
  else delete root.dataset.academyTheme
  return ()=>{delete root.dataset.academyTheme}
 },[me?.academy?.name])
 async function accept(next:Me){
  resetDataAccess()
  setMedicalPrivacyReady(next.medicalPrivacy===true)
  setRole(labels[next.role])
  setExtra(next.permissions??[])
  setOff(next.academy?.off??[])
  if(!scoped(next))return
  const keeper=captures(next)&&!isDemo(next.academy!.name)?next:null
  try{
   await setLeftOffline(false)
   if(keeper){await remember(keeper);await sync(keeper.id)}
   else await forget()
  }catch{/* el navegador no permite guardar: se trabaja solo con internet */}
  if(next.academy)try{
   if(!['coach','seller','viewer'].includes(next.role))await uploadLocal()
   await connect(next.role,isDemo(next.academy.name))
   // Las academias de prueba se llenan en memoria con datos ficticios.
   if(isDemo(next.academy.name)){await loadArchers(next.role==='coach');seed(base,read())}
   // La lista para capturar sin internet se baja aparte; si falla, la aplicación sigue igual.
   keepOffline(!!keeper).catch(()=>{})
  }catch(error){tell((error as Error).message);return set(null)}
  set(next)
 }
 // Sin conexión se abre solo la captura, y nada más durante un día desde el último acceso.
 async function alone(error:ApiError){
  const saved=await who().catch(()=>undefined)
  if(saved&&usable(saved,Date.now())){connected(false);go(saved);return}
  if(saved)await forget()
  set(null);tell(error.message)
 }
 async function start(){
  tell('')
  try{
   if(await leftOffline().catch(()=>false)){await api('logout','POST');await setLeftOffline(false)}
   await accept(await profile('me'))
  }catch(error){
   const failed=error as ApiError
   if(!failed.status)return alone(failed)
   // Si el servidor falla, la sesión sigue: se puede reintentar sin volver a escribir la contraseña.
   if(failed.status>=500)return tell(failed.message)
   set(null);if(failed.status!==401)tell(failed.message)
  }
 }
 useEffect(()=>{start()},[])
 // Capturando sin internet: se revisa si volvió y, si sí, se sube lo pendiente.
 useEffect(()=>{
  if(!offline)return
  const check=()=>{profile('me').then(()=>{connected(true);return sync(offline.id)}).catch((error:ApiError)=>{
   // Se recarga para que nada de la sesión anterior quede en memoria.
   if(error.status===401)location.reload()
   else connected(false)
  })}
  const lost=()=>connected(false)
  const timer=setInterval(check,8000)
  window.addEventListener('online',check);window.addEventListener('offline',lost)
  check()
  return ()=>{clearInterval(timer);window.removeEventListener('online',check);window.removeEventListener('offline',lost)}
 },[offline])
 useEffect(()=>{
  if(!me)return
  let last=Date.now(),sent=last
  const act=()=>{last=Date.now()}
  const events=['pointerdown','keydown','scroll'] as const
  events.forEach(e=>window.addEventListener(e,act,{passive:true}))
  const timer=setInterval(()=>{
   // Sin internet no se cierra sola: se perdería el acceso a lo capturado.
   if(Date.now()-last>=idle&&navigator.onLine)return void leave()
   if(last<=sent)return
   sent=Date.now()
   profile('me').catch((error:ApiError)=>{if(error.status===401)location.reload()})
  },60000)
  return ()=>{clearInterval(timer);events.forEach(e=>window.removeEventListener(e,act))}
 },[me])
 async function quit(user:string){
  const waiting=(await pending(user).catch(()=>[])).length
  if(await ask(waiting?'Tienes '+waiting+' capturas por subir. Se quedan cifradas en este equipo hasta que vuelvas a entrar con esta cuenta. ¿Cerrar sesión?':'¿Cerrar sesión? Se perderán los cambios sin guardar.'))leave()
 }
 if(offline){
  const back=()=>{go(undefined);if(!me)start()}
  return <><ConnectionNotice online={online} announce={!me} back={back}/><OfflineCapture who={offline} online={online} back={back} logout={()=>quit(offline.id)}/></>
 }
 if(me===undefined)return <main className="p-6">{problem?<><h1>No se pudo comprobar la sesión</h1><p role="alert">{problem}</p><button className="mt-4 underline" onClick={()=>void start()}>Reintentar</button></>:<p>Cargando…</p>}</main>
 if(!me)return <Login key={problem} done={accept} problem={problem}/>
 if(!me.academy)return <Current.Provider value={me}>{me.role==='superadmin'?<Dashboard/>:<p className="p-6">Tu cuenta no tiene academia.</p>}</Current.Provider>
 // El Superadministrador sale de la academia desde la barra, junto a su nombre.
 return <Current.Provider value={me}><Exit.Provider value={me.role==='superadmin'?()=>enter(null):null}>
  {captures(me)&&!isDemo(me.academy.name)&&<SyncBar user={me.id} capture={()=>{connected(false);go({...me,seen:Date.now()})}}/>}
  {children}
 </Exit.Provider></Current.Provider>
}

export function Account(){
 const me=useContext(Current)
 const exit=useContext(Exit)
 if(!me)return null
 return <div className="academy-account ml-auto flex flex-wrap items-center justify-end gap-3 text-xs text-slate-600">
  <span id="page-actions"/>
    <InstallApp/>
  {/* El panel general de Superadministrador se queda como está. */}
  {me.academy&&<ThemeSelect/>}
  <span className="account-person">{me.name} · {labels[me.role]}</span>
  {exit&&<button className="shrink-0 whitespace-nowrap rounded-lg bg-amber-100 px-3 py-1.5 font-semibold text-amber-900" onClick={()=>exit()}>Salir de la academia</button>}
  <button className="shrink-0 whitespace-nowrap font-medium text-blue-800" onClick={async()=>{
   const waiting=me.id?(await pending(me.id).catch(()=>[])).length:0
   if(await ask(waiting?'Tienes '+waiting+' capturas por subir. Se quedan cifradas en este equipo hasta que vuelvas a entrar con esta cuenta. ¿Cerrar sesión?':'¿Cerrar sesión? Se perderán los cambios sin guardar.'))leave()
  }}>Cerrar sesión</button>
 </div>
}

function Login({done,problem}:{done:(me:Me)=>Promise<void>,problem:string}){
 const [message,tell]=useState(problem)
 const [busy,wait]=useState(false)
 return <main className="mx-auto mt-16 max-w-sm px-4">
  <section>
   <h1 className="mb-4 flex items-center gap-3"><ArcmLogo size={56}/>ARCM</h1>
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
    <div className="mt-2 flex items-center justify-center gap-4"><InstallApp/><ThemeSelect/></div>
  </section>
 </main>
}
