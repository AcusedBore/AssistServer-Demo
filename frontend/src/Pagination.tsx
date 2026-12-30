import {useLayoutEffect,useRef,useState,type ReactNode} from 'react'
import {ChevronLeft,ChevronRight} from 'lucide-react'
import {fitCount,pageSizes,pageWindow} from './pageWindow'
import './pagination.css'

// Filtrar y ordenar siempre sucede antes de limitar la vista.
export default function PaginatedList<T>({items,resetKey='',label='Registros',disabled=false,compact=false,fit=false,children}:{fit?:boolean,compact?:boolean,items:T[],resetKey?:string,label?:string,disabled?:boolean,children:(visible:T[],offset:number)=>ReactNode}){
 const [state,set]=useState({key:resetKey,page:1,size:fit?0:10})
 const anchor=useRef<HTMLDivElement>(null)
 const [fits,measured]=useState(10)
 // Con fit, se muestran las filas marcadas con data-row que caben sin bajar.
 useLayoutEffect(()=>{
  if(!fit)return
  const measure=()=>{
   const box=anchor.current,rows=box?.querySelectorAll('[data-row]')
   if(!box||!rows?.length)return
   const first=rows[0].getBoundingClientRect(),end=box.getBoundingClientRect().bottom
   const main=box.closest('main')?.getBoundingClientRect().bottom??end
   const below=end-rows[rows.length-1].getBoundingClientRect().bottom+Math.min(120,Math.max(0,main-end))+16 // 16: el margen que queda fuera de la página
   // Lo que hay entre fila y fila (encabezados de grupo) también ocupa lugar.
   const between=rows[rows.length-1].getBoundingClientRect().bottom-first.top-[...rows].reduce((sum,row)=>sum+row.getBoundingClientRect().height,0)
   measured(fitCount(window.innerHeight-(first.top+window.scrollY)-below-Math.max(0,between),first.height))
  }
  measure()
  window.addEventListener('resize',measure)
  return ()=>window.removeEventListener('resize',measure)
 },[fit,items.length,resetKey])
 const current=pageWindow(items.length,state.key===resetKey?state.page:1,state.size,fits)
 if(state.key!==resetKey||state.page!==current.page)set({...state,key:resetKey,page:current.page})
 const change=(page:number,size=state.size)=>{
  set({key:resetKey,page,size})
  if(anchor.current&&anchor.current.getBoundingClientRect().top<0)anchor.current.scrollIntoView({block:'start'})
 }
 // compact: solo abajo, y solo cuando hace falta paginar.
 const controls=(position:'arriba'|'abajo')=>(compact?position==='abajo'&&items.length>pageSizes[0]:items.length>0)&&<nav className={'list-pagination'+(position==='arriba'?' pagination-top':'')} aria-label={'Paginación de '+label.toLowerCase()+' ('+position+')'}>
   <span className="pagination-summary" role={position==='abajo'?'status':undefined}>{current.start}–{current.end} de <strong>{current.total}</strong></span>
   <label>Por página<select aria-label={'Registros por página: '+label+' ('+position+')'} disabled={disabled} value={state.size} onChange={e=>change(1,Number(e.target.value))}>{fit&&<option value={0}>Auto</option>}{pageSizes.map(size=><option key={size} value={size}>{size}</option>)}</select></label>
   <div className="pagination-navigation"><button type="button" aria-label={'Página anterior: '+label+' ('+position+')'} disabled={disabled||current.page===1} onClick={()=>change(current.page-1)}><ChevronLeft size={16}/><span>Anterior</span></button><span className="pagination-current">{current.page} / {current.pages}</span><button type="button" aria-label={'Página siguiente: '+label+' ('+position+')'} disabled={disabled||current.page===current.pages} onClick={()=>change(current.page+1)}><span>Siguiente</span><ChevronRight size={16}/></button></div>
  </nav>
 return <div ref={anchor} className="paginated-list">
  {controls('arriba')}
  {children(items.slice(current.offset,current.end),current.offset)}
  {controls('abajo')}
 </div>
}
