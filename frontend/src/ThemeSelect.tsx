import {useState} from 'react'
import {setTheme,themeFrom,type Theme} from './theme'

export default function ThemeSelect(){
 const [theme,set]=useState(()=>themeFrom(document.cookie))
 return <select className="theme-select" aria-label="Tema de colores" value={theme}
  onChange={e=>{const next=e.target.value as Theme;setTheme(next);set(next)}}>
  <option value="auto">Según el dispositivo</option>
  <option value="light">Claro</option>
  <option value="dark">Oscuro</option>
 </select>
}
