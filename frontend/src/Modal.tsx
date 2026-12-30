// Ventana al centro para capturar algo sin perder de vista de qué se trata.
import type {ReactNode} from 'react'

export default function Modal({title,close,wide,children}:{title:string,close:()=>void,wide?:boolean,children:ReactNode}){
 return <dialog className={'popup form-popup'+(wide?' wide':'')} aria-label={title} ref={node=>{if(node&&!node.open)node.showModal()}} onCancel={e=>{e.preventDefault();close()}}>
  <h2>{title}</h2>
  {children}
 </dialog>
}
