type InstallEvent=Event&{prompt:()=>Promise<void>,userChoice:Promise<{outcome:string}>}
type PwaState={installed:boolean,installable:boolean,update:boolean,error:boolean}
const standalone=()=>matchMedia('(display-mode: standalone)').matches||Boolean((navigator as Navigator&{standalone?:boolean}).standalone)
let state:PwaState={installed:standalone(),installable:false,update:false,error:false}
let prompt:InstallEvent|undefined
let registration:ServiceWorkerRegistration|undefined
let reloadRequested=false,started=false,lastCheck=0
const listeners=new Set<()=>void>()
const change=(patch:Partial<PwaState>)=>{state={...state,...patch};listeners.forEach(fn=>fn())}
export const getPwaState=()=>state
export const subscribePwa=(fn:()=>void)=>{listeners.add(fn);return ()=>{listeners.delete(fn)}}

export async function installPwa(){
 const event=prompt
 if(!event)return false
 prompt=undefined
 change({installable:false})
 try{await event.prompt();await event.userChoice}catch{/* Se puede volver a instalar desde el menú del navegador. */}
 return true
}
export function applyPwaUpdate(){
 if(registration?.waiting){
  reloadRequested=true
  registration.waiting.postMessage({type:'SKIP_WAITING'})
 }else location.reload()
}
export function startPwa(){
 if(started)return
 started=true
 window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();prompt=event as InstallEvent;change({installable:true})
 })
 window.addEventListener('appinstalled',()=>{prompt=undefined;change({installed:true,installable:false})})
 matchMedia('(display-mode: standalone)').addEventListener('change',()=>change({installed:standalone()}))
 if(!('serviceWorker' in navigator))return
 let controlled=Boolean(navigator.serviceWorker.controller)
 navigator.serviceWorker.addEventListener('controllerchange',()=>{
  if(reloadRequested){location.reload();return}
  // Otra pestaña puede actualizar. Esta conserva sus formularios hasta que su usuario recargue.
  if(controlled)change({update:true})
  controlled=true
 })
 const register=async()=>{
  try{
   registration=await navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'})
   if(registration.waiting)change({update:true})
   const watch=()=>{
    const worker=registration?.installing
    worker?.addEventListener('statechange',()=>{
     if(worker.state==='installed'&&navigator.serviceWorker.controller)change({update:true})
    })
   }
   registration.addEventListener('updatefound',watch)
   watch()
  }catch{change({error:true})}
 }
 if(document.readyState==='complete')void register()
 else window.addEventListener('load',()=>void register(),{once:true})
 const check=()=>{
  if(!registration||!navigator.onLine||Date.now()-lastCheck<60000)return
  lastCheck=Date.now()
  void registration.update().catch(()=>{})
 }
 window.addEventListener('focus',check)
 window.addEventListener('online',check)
}
