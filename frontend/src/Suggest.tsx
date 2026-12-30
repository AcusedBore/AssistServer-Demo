// Campo de texto con sus sugerencias como botones, en lugar de la lista del navegador.
import type {InputHTMLAttributes} from 'react'

const clean=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()

export default function Suggest({options,value,pick,...input}:{options:string[],value:string,pick:(value:string)=>void}&Omit<InputHTMLAttributes<HTMLInputElement>,'value'|'onChange'>){
 const exact=options.includes(value)
 const shown=options.filter(x=>exact||clean(x).includes(clean(value))).slice(0,8)
 return <span className="suggest">
  <input {...input} value={value} onChange={e=>pick(e.target.value)} autoComplete="off"/>
  {!!shown.length&&<div>{shown.map(x=><button type="button" key={x} aria-pressed={x===value} onClick={()=>pick(x)}>{x}</button>)}</div>}
 </span>
}
