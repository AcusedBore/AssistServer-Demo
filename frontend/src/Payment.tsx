// Cobro: forma de pago y, en efectivo, lo recibido y el cambio.
import {useState} from 'react'
import {cents} from './stock'
import {changeFor} from './shop'
import {money,ways} from './shopData'

const bills=[20,50,100,200,500,1000]

export default function Payment({total,busy,close,charge}:{total:number,busy:boolean,close:()=>void,charge:(method:string)=>void}){
 const [method,pay]=useState(ways[0])
 const [text,type]=useState('')
 const cash=method==='Efectivo'
 const received=cash&&text?cents(text):undefined
 const change=changeFor(total,received)
 const add=(bill:number)=>type(String((Math.round(Number(text||0)*100)+bill*100)/100))
 return <dialog className="popup pay-popup" aria-label="Cobrar" ref={node=>{if(node&&!node.open)node.showModal()}} onCancel={e=>{e.preventDefault();if(!busy)close()}}>
  <form onSubmit={e=>{e.preventDefault();if(change>=0&&!busy)charge(method)}}>
   <div className="pay-summary">
    <div><span>Total</span><p>{money(total)}</p></div>
    {cash&&<div className={change<0?'short':''}><span>{change<0?'Falta':'Cambio'}</span><p aria-live="polite">{money(Math.abs(change))}</p></div>}
   </div>
   <div className="chips" role="group" aria-label="Forma de pago">{ways.map(w=><button type="button" key={w} aria-pressed={method===w} onClick={()=>pay(w)}>{w}</button>)}</div>
   {cash&&<>
    <label className="pay-received">Efectivo recibido<input type="number" min="0" step="0.01" inputMode="decimal" placeholder="Exacto" value={text} onChange={e=>type(e.target.value)}/></label>
    <div className="bills">
     {bills.map(b=><button type="button" key={b} onClick={()=>add(b)}>+${b}</button>)}
     <button type="button" onClick={()=>type(String(total/100))}>Exacto</button>
     <button type="button" onClick={()=>type('')}>Borrar</button>
    </div>
   </>}
   <div className="actions"><button type="button" className="soft" disabled={busy} onClick={close}>Cancelar</button><button className="primary" disabled={busy||change<0}>{busy?'Guardando…':'Cobrar'}</button></div>
  </form>
 </dialog>
}
