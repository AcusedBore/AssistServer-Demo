import {useState,useSyncExternalStore} from 'react'
import {Download} from 'lucide-react'
import Modal from './Modal'
import {applyPwaUpdate,getPwaState,installPwa,subscribePwa} from './pwa'
import './pwa.css'

export function InstallApp(){
 const state=useSyncExternalStore(subscribePwa,getPwaState)
 const [help,setHelp]=useState(false)
 if(state.installed)return null
 return <>
  <button className="install-app" onClick={async()=>{if(!await installPwa())setHelp(true)}}><Download size={16}/>Instalar app</button>
  {help&&<Modal title="Instalar ARCM" close={()=>setHelp(false)}>
   <p>Abre tu academia desde un icono, en su propia ventana.</p>
   <div className="pwa-instructions">
    <section><h3>iPhone o iPad</h3><p>Abre esta página en Safari. Toca <b>Compartir</b> y después <b>Agregar a inicio</b>. Activa «Abrir como app web» si aparece y confirma.</p></section>
    <section><h3>Android</h3><p>En Chrome, abre el menú ⋮ y elige <b>Instalar aplicación</b> o <b>Agregar a la pantalla principal</b>.</p></section>
    <section><h3>Computadora</h3><p>En Chrome o Edge, usa el icono de instalación de la barra de direcciones o la opción <b>Instalar ARCM</b> del menú del navegador.</p></section>
   </div>
   <p className="pwa-note">Necesitas internet para entrar y cargar tus datos. La captura sin conexión conserva sus opciones y permisos actuales.</p>
   {state.error&&<p role="alert">No se pudo preparar la instalación. Revisa la conexión y vuelve a abrir la página.</p>}
   <div className="buttons"><button className="primary" onClick={()=>setHelp(false)}>Entendido</button></div>
  </Modal>}
 </>
}
export function PwaUpdate(){
 const state=useSyncExternalStore(subscribePwa,getPwaState)
 const [dismissed,setDismissed]=useState(false)
 if(!state.update||dismissed)return null
 return <aside className="pwa-update" role="status" aria-label="Actualización disponible">
  <div><strong>Hay una nueva versión de ARCM</strong><p>Guarda tus cambios antes de actualizar.</p></div>
  <button className="primary" onClick={applyPwaUpdate}>Actualizar app</button>
  <button className="soft" onClick={()=>setDismissed(true)}>Más tarde</button>
 </aside>
}
