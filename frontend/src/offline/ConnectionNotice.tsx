// Aviso al centro cuando se pierde la conexión y cuando vuelve.
import {useEffect,useRef,useState} from 'react'
import {Shot} from '../PopupHost'
import '../popup.css'

type Props={
 online:boolean,
 // Avisar también si ya se abre sin conexión.
 announce?:boolean,
 capture?:()=>void,
 back?:()=>void
}

export default function ConnectionNotice({online,announce,capture,back}:Props){
 const before=useRef(announce?true:online)
 const [kind,show]=useState<'lost'|'back'>()
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{
  if(online===before.current)return
  before.current=online
  show(online?'back':'lost')
 },[online])
 useEffect(()=>{if(kind&&!ref.current?.open)ref.current?.showModal()},[kind])
 if(!kind)return null
 const lost=kind==='lost',close=()=>show(undefined)
 const main=lost?capture:back
 return <dialog ref={ref} className="popup" role="alertdialog" aria-labelledby="connection-title" aria-describedby="connection-text" onClose={close}>
  <Shot key={kind} state={lost?'miss':'fired'}/>
  <h2 id="connection-title" className="mt-3 justify-center text-xl">{lost?'Se perdió la conexión':'Se restableció la conexión'}</h2>
  <p id="connection-text">{lost?'Puedes seguir anotando: se guarda en este equipo y se sube solo cuando vuelva el internet.':'Ya puedes seguir. Lo que hayas anotado sin internet se sube solo.'}</p>
  <div className="actions">
   {main?<>
    <button type="button" className="soft" onClick={close}>{lost?'Seguir aquí':'Seguir capturando'}</button>
    <button type="button" className="primary" autoFocus onClick={()=>{close();main()}}>{lost?'Capturar sin internet':'Volver a la página de antes'}</button>
   </>:<button type="button" className="primary" autoFocus onClick={close}>{lost?'Entendido':'Continuar'}</button>}
  </div>
 </dialog>
}
