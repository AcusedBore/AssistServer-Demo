// Menú de tres puntos. Va fijo en la pantalla para que la tabla no lo recorte.
import {useEffect,useState} from 'react'
import {EllipsisVertical} from 'lucide-react'

export default function RowMenu({label,items}:{label:string,items:{text:string,danger?:boolean,run:()=>void}[]}){
 const [at,set]=useState<{right:number,top?:number,bottom?:number}>()
 useEffect(()=>{
  if(!at)return
  const close=()=>set(undefined)
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape')close()}
  addEventListener('keydown',key);addEventListener('resize',close);addEventListener('scroll',close,true)
  return ()=>{removeEventListener('keydown',key);removeEventListener('resize',close);removeEventListener('scroll',close,true)}
 },[at])
 return <>
  <button type="button" className="dots" aria-label={label} aria-haspopup="menu" aria-expanded={!!at} onClick={e=>{
   const box=e.currentTarget.getBoundingClientRect()
   const right=Math.max(8,innerWidth-box.right)
   // Si abajo no cabe, se abre hacia arriba.
   set(innerHeight-box.bottom<60+items.length*44?{right,bottom:innerHeight-box.top+6}:{right,top:box.bottom+6})
  }}><EllipsisVertical/></button>
  {at&&<>
   <div className="menuShade" onClick={()=>set(undefined)}/>
   <ul className="rowMenu" role="menu" style={at}>{items.map((item,i)=><li key={item.text} role="none">
    <button type="button" role="menuitem" autoFocus={!i} className={item.danger?'danger':''} onClick={()=>{set(undefined);item.run()}}>{item.text}</button>
   </li>)}</ul>
  </>}
 </>
}
