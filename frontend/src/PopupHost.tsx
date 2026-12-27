import {useEffect,useRef,useState,useSyncExternalStore} from 'react'
import {answer,current,dismissAll,explain,fail,release,subscribe,type Popup} from './popup'
import './popup.css'

// loaded: arco tensado esperando; fired: suelta y acierta; miss: algo salió mal y falla.
export function Shot({state}:{state:'loaded'|'fired'|'miss'}){
 return <svg className={'shot '+state} viewBox="0 0 300 120" aria-hidden="true">
  <line className="ground" x1="8" y1="112" x2="292" y2="112"/>
  <g className="target">
   <path className="stand" d="M178 60 L156 112 M178 60 L200 112"/>
   {[['#fff',42],['#1f2933',34],['#2f7fd6',26],['#d93636',17],['#ffd23f',8]].map(([color,r])=><circle key={r} cx="178" cy="60" r={r} fill={String(color)}/>)}
  </g>
  <path className="bow" d="M40 22 Q74 60 40 98"/>
  <path className="string drawn" d="M40 22 L16 60 L40 98"/>
  <path className="string loose" d="M40 22 L40 98"/>
  <g className="arrow">
   <path className="shaft" d="M-48 0 H0"/>
   <path className="head" d="M5 0 L-6 -5 L-6 5 Z"/>
   <path className="feather" d="M-48 0 L-56 -7 H-46 L-38 0 L-46 7 H-56 Z"/>
  </g>
 </svg>
}

function View({popup}:{popup:Popup}){
 const ref=useRef<HTMLDialogElement>(null)
 const hit=popup.kind==='confirm'
 const [fired,fire]=useState(false)
 useEffect(()=>{ref.current?.showModal()},[])
 return <dialog ref={ref} className="popup" role="alertdialog" aria-label={hit?'Confirmar':'Aviso'} aria-describedby="popup-text"
  onCancel={e=>{e.preventDefault();if(!fired)answer(false)}} onClose={()=>answer(false)}>
  <Shot state={!hit?'miss':fired?'fired':'loaded'}/>
  <p id="popup-text">{popup.text}</p>
  <div className="actions">
   {hit?<>
    <button type="button" className="soft" autoFocus disabled={fired} onClick={()=>answer(false)}>Cancelar</button>
    <button type="button" className="primary" disabled={fired} onClick={()=>{fire(true);release(popup)}}>Aceptar</button>
   </>:<button type="button" className="primary" autoFocus onClick={()=>answer(false)}>Entendido</button>}
  </div>
 </dialog>
}

type Field=HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement
const labelOf=(field:Field)=>field.getAttribute('aria-label')
 ||[...field.closest('label')?.childNodes??[]].filter(n=>n.nodeType===Node.TEXT_NODE).map(n=>n.textContent).join('').trim()
 ||field.getAttribute('placeholder')||field.name

let shown=0
export default function PopupHost(){
 const popup=useSyncExternalStore(subscribe,current)
 const last=useRef<Popup>(undefined)
 if(popup!==last.current){last.current=popup;shown++}
 useEffect(()=>{
  // El navegador muestra su propio globo cuando falta un campo; se cambia por la ventana de la página.
  function invalid(event:Event){
   event.preventDefault()
   if(current())return
   const field=event.target as Field
   for(let box=field.closest('details');box;box=box.parentElement?.closest('details')??null)box.open=true
   fail(explain(field.validity,labelOf(field),field as HTMLInputElement)).then(()=>field.focus())
  }
  document.addEventListener('invalid',invalid,true)
  window.addEventListener('hashchange',dismissAll)
  return ()=>{document.removeEventListener('invalid',invalid,true);window.removeEventListener('hashchange',dismissAll)}
 },[])
 return popup?<View key={shown} popup={popup}/>:null
}
