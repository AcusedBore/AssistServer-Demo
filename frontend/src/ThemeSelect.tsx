import {useState,useSyncExternalStore} from 'react'
import {Moon,Sun} from 'lucide-react'
import {choose,setTheme,themeFrom} from './theme'

const dark=()=>matchMedia('(prefers-color-scheme: dark)')
const watch=(changed:()=>void)=>{const query=dark();query.addEventListener('change',changed);return ()=>query.removeEventListener('change',changed)}

// Interruptor de sol y luna: se pique donde se pique, cambia. Sin elegir nada sigue al dispositivo.
export default function ThemeSelect(){
 const [theme,set]=useState(()=>themeFrom(document.cookie))
 const systemDark=useSyncExternalStore(watch,()=>dark().matches)
 const night=theme==='auto'?systemDark:theme==='dark'
 // La envoltura evita que las reglas de los botones de la barra lo deformen.
 return <span className="theme-box"><button type="button" role="switch" aria-checked={night} aria-label="Modo oscuro" className="theme-switch"
  title={night?'Cambiar a modo claro':'Cambiar a modo oscuro'}
  onClick={()=>{const next=choose(night?'light':'dark',systemDark);setTheme(next);set(next)}}>
  <span className="theme-knob" aria-hidden="true"/>
  <Sun size={15} aria-hidden="true"/><Moon size={15} aria-hidden="true"/>
 </button></span>
}
