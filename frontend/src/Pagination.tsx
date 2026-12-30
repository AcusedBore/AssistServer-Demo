import {useRef,useState,type ReactNode} from 'react'
import {ChevronLeft,ChevronRight} from 'lucide-react'
import {pageSizes,pageWindow} from './pageWindow'
import './pagination.css'

// Filtrar y ordenar siempre sucede antes de limitar la vista.
export default function PaginatedList<T>({items,resetKey='',label='Registros',disabled=false,compact=false,children}:{compact?:boolean,items:T[],resetKey?:string,label?:string,disabled?:boolean,children:(visible:T[],offset:number)=>ReactNode}){
 const [state,set]=useState({key:resetKey,page:1,size:10})
 const anchor=useRef<HTMLDivElement>(null)
 const current=pageWindow(items.length,state.key===resetKey?state.page:1,state.size)
 if(state.key!==resetKey||state.page!==current.page)set({...state,key:resetKey,page:current.page})
 const change=(page:number,size=current.size)=>{
  set({key:resetKey,page,size})
  if(anchor.current&&anchor.current.getBoundingClientRect().top<0)anchor.current.scrollIntoView({block:'start'})
 }
 // compact: solo abajo, y solo cuando hace falta paginar.
 const controls=(position:'arriba'|'abajo')=>(compact?position==='abajo'&&items.length>pageSizes[0]:items.length>0)&&<nav className={'list-pagination'+(position==='arriba'?' pagination-top':'')} aria-label={'Paginación de '+label.toLowerCase()+' ('+position+')'}>
   <span className="pagination-summary" role={position==='abajo'?'status':undefined}>{current.start}–{current.end} de <strong>{current.total}</strong></span>
   <label>Por página<select aria-label={'Registros por página: '+label+' ('+position+')'} disabled={disabled} value={current.size} onChange={e=>change(1,Number(e.target.value))}>{pageSizes.map(size=><option key={size} value={size}>{size}</option>)}</select></label>
   <div className="pagination-navigation"><button type="button" aria-label={'Página anterior: '+label+' ('+position+')'} disabled={disabled||current.page===1} onClick={()=>change(current.page-1)}><ChevronLeft size={16}/><span>Anterior</span></button><span className="pagination-current">{current.page} / {current.pages}</span><button type="button" aria-label={'Página siguiente: '+label+' ('+position+')'} disabled={disabled||current.page===current.pages} onClick={()=>change(current.page+1)}><span>Siguiente</span><ChevronRight size={16}/></button></div>
  </nav>
 return <div ref={anchor} className="paginated-list">
  {controls('arriba')}
  {children(items.slice(current.offset,current.end),current.offset)}
  {controls('abajo')}
 </div>
}
