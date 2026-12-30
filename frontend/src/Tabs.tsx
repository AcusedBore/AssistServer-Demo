// Las mismas pestañas en todas las páginas que tienen varias secciones.
import type {CSSProperties,ReactNode} from 'react'
import './tabs.css'

export default function Tabs<T extends string>({label,value,options,pick}:{label:string,value:T,options:readonly (readonly [T,ReactNode])[],pick:(value:T)=>void}){
 return <div className="shop-tabs" role="tablist" aria-label={label} style={{'--tabs':options.length,'--at':options.findIndex(([id])=>id===value)} as CSSProperties}>
  <span className="tab-slider" aria-hidden="true"/>
  {options.map(([id,name])=><button key={id} type="button" role="tab" aria-selected={value===id} onClick={()=>pick(id)}>{name}</button>)}
 </div>
}
