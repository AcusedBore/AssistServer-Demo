import {useState} from 'react'
import type {Archer} from './archers/model'
import {saveArchers} from './archers/remote'
import {grants,netFee} from './fees'

const money=(fee:string)=>Number(fee).toLocaleString('es-MX',{style:'currency',currency:'MXN'})
const name=(a:Archer)=>a.info.Nombre+' '+a.info.Apellidos
const has=(a:Archer)=>!!a.info.Beca&&a.info.Beca!==grants[0]
// Las becas antiguas no guardaban porcentaje: dejaban la mensualidad en cero.
const percent=(a:Archer)=>a.info.BecaDescuento||(a.info.Mensualidad==='0'?'100':'0')
type Draft={id:string,type:string,pct:string,fee:string,isNew:boolean}

export default function Scholarships({all,done}:{all:Archer[],done:(message:string)=>void}){
 const [draft,edit]=useState<Draft>()
 const [busy,wait]=useState(false)
 const holders=all.filter(a=>has(a)&&!a.inactive)
 const free=all.filter(a=>!has(a)&&!a.inactive)
 const open=(a:Archer,isNew:boolean)=>edit({id:a.id,type:isNew?grants[1]:a.info.Beca,pct:isNew?'100':percent(a),
  fee:Number(a.info.Mensualidad)>0?a.info.Mensualidad:'1200',isNew})

 async function store(a:Archer,info:Record<string,string>,message:string){
  wait(true)
  try{await saveArchers([{...a,info:{...a.info,...info}}],all);edit(undefined);done(message)}
  catch(error){done((error as Error).message)}
  finally{wait(false)}
 }
 function submit(){
  const a=all.find(x=>x.id===draft?.id)
  if(!draft||!a)return done('Elige un arquero.')
  const type=draft.type.trim()
  if(!type||type===grants[0])return done('Escribe el nombre de la beca.')
  store(a,{Beca:type,BecaDescuento:draft.pct,Mensualidad:draft.fee},'Beca de '+name(a)+' guardada.')
 }
 function remove(a:Archer){
  const fee=Number(a.info.Mensualidad)>0?a.info.Mensualidad:'1200'
  if(confirm('¿Quitar la beca de '+name(a)+'? Pagará '+money(fee)+' al mes.'))store(a,{Beca:grants[0],BecaDescuento:'',Mensualidad:fee},'Beca eliminada.')
 }
 const result=draft&&netFee({Mensualidad:draft.fee,BecaDescuento:draft.pct})

 return <section>
  <div className="heading"><h2>Becas ({holders.length})</h2>
   {!draft&&!!free.length&&<button className="primary" onClick={()=>edit({id:'',type:grants[1],pct:'100',fee:'1200',isNew:true})}>+ Agregar beca</button>}
  </div>
  {draft&&<form className="filters" onSubmit={e=>{e.preventDefault();submit()}}>
   {draft.isNew?<label>Arquero <select required autoFocus value={draft.id} onChange={e=>{const a=free.find(x=>x.id===e.target.value);if(a)open(a,true)}}>
    <option value="">Selecciona</option>{free.map(a=><option key={a.id} value={a.id}>{name(a)}</option>)}</select></label>
    :<strong>{name(all.find(a=>a.id===draft.id)!)}</strong>}
   <label>Beca <input required maxLength={60} list="grant-names" value={draft.type} onChange={e=>edit({...draft,type:e.target.value})}/></label>
   <datalist id="grant-names">{grants.slice(1).map(g=><option key={g} value={g}/>)}</datalist>
   <label>Descuento (%) <input required type="number" min="0" max="100" step="1" value={draft.pct} onChange={e=>edit({...draft,pct:e.target.value})}/></label>
   <label>Mensualidad sin beca <input required type="number" min="0" step="0.01" value={draft.fee} onChange={e=>edit({...draft,fee:e.target.value})}/></label>
   <button className="primary" disabled={busy}>Guardar beca</button>
   <button type="button" className="soft" onClick={()=>edit(undefined)}>Cancelar</button>
   <small>Pagará {money(result||'0')} al mes.</small>
  </form>}
  {holders.map(a=><div key={a.id} className="flex flex-wrap items-center gap-3 border-t border-slate-200 py-3">
   <div className="min-w-0 flex-1"><strong>{name(a)}</strong>
    <p className="text-sm text-slate-500">{a.info.Beca} · {percent(a)}% de descuento · paga {money(netFee(a.info)||'0')}</p></div>
   <button type="button" className="soft" onClick={()=>open(a,false)}>Editar</button>
   <button type="button" className="text-red-700" disabled={busy} onClick={()=>remove(a)}>Quitar</button>
  </div>)}
  {!holders.length&&!draft&&<p className="empty">Todavía no hay arqueros con beca.</p>}
 </section>
}
