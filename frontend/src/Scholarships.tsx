import {useState} from 'react'
import type {Archer} from './archers/model'
import {saveArchers} from './archers/remote'
import {netFee} from './fees'
import {grants,grantOptions,isExempt} from './grants'

const money=(fee:string)=>Number(fee).toLocaleString('es-MX',{style:'currency',currency:'MXN'})
const name=(a:Archer)=>a.info.Nombre+' '+a.info.Apellidos
const none='Sin beca'
const has=(a:Archer)=>!!a.info.Beca&&a.info.Beca!==none
// Las becas antiguas no guardaban porcentaje: dejaban la mensualidad en cero.
const percent=(a:Archer)=>a.info.BecaDescuento||(a.info.Mensualidad==='0'?'100':'0')
type Draft={id:string,type:string,pct:string,fee:string,isNew:boolean}

export default function Scholarships({all,done}:{all:Archer[],done:(message:string)=>void}){
 const [draft,edit]=useState<Draft>()
 const [busy,wait]=useState(false)
 const holders=all.filter(a=>has(a)&&!a.inactive)
 const free=all.filter(a=>!has(a)&&!a.inactive)
 // La lista de becas la define el Dueño en Configuración; aquí solo se asignan.
 const items=grants().items
 const first=grantOptions(items)[1]
 const discount=(type:string)=>isExempt(items,type)?'100':'0'
 const open=(a:Archer,isNew:boolean)=>{
  const type=isNew?draft?.type||first:a.info.Beca
  edit({id:a.id,type,pct:isNew?discount(type):percent(a),fee:Number(a.info.Mensualidad)>0?a.info.Mensualidad:'1200',isNew})
 }

 async function store(a:Archer,info:Record<string,string>,message:string){
  wait(true)
  try{await saveArchers([{...a,info:{...a.info,...info}}],all);edit(undefined);done(message)}
  catch(error){done((error as Error).message)}
  finally{wait(false)}
 }
 function submit(){
  const a=all.find(x=>x.id===draft?.id)
  if(!draft||!a)return done('Elige un arquero.')
  if(!draft.type||draft.type===none)return done('Elige una beca.')
  store(a,{Beca:draft.type,BecaDescuento:isExempt(items,draft.type)?'100':draft.pct,Mensualidad:draft.fee},'Beca de '+name(a)+' guardada.')
 }
 function remove(a:Archer){
  const fee=Number(a.info.Mensualidad)>0?a.info.Mensualidad:'1200'
  if(confirm('¿Quitar la beca de '+name(a)+'? Pagará '+money(fee)+' al mes.'))store(a,{Beca:none,BecaDescuento:'',Mensualidad:fee},'Beca eliminada.')
 }
 const exempt=!!draft&&isExempt(items,draft.type)
 const result=draft&&netFee({Mensualidad:draft.fee,BecaDescuento:exempt?'100':draft.pct})

 return <section>
  <div className="heading"><h2>Becas ({holders.length})</h2>
   {!draft&&!!first&&!!free.length&&<button className="primary" onClick={()=>edit({id:'',type:first,pct:discount(first),fee:'1200',isNew:true})}>+ Agregar beca</button>}
  </div>
  {draft&&<form className="filters" onSubmit={e=>{e.preventDefault();submit()}}>
   {draft.isNew?<label>Arquero <select required autoFocus value={draft.id} onChange={e=>{const a=free.find(x=>x.id===e.target.value);if(a)open(a,true)}}>
    <option value="">Selecciona</option>{free.map(a=><option key={a.id} value={a.id}>{name(a)}</option>)}</select></label>
    :<strong>{name(all.find(a=>a.id===draft.id)!)}</strong>}
   <label>Beca <select value={draft.type} onChange={e=>edit({...draft,type:e.target.value,pct:discount(e.target.value)})}>
    {grantOptions(items,draft.type).slice(1).map(g=><option key={g}>{g}</option>)}</select></label>
   <label>Descuento (%) <input required type="number" min="0" max="100" step="1" disabled={exempt} value={exempt?'100':draft.pct} onChange={e=>edit({...draft,pct:e.target.value})}/></label>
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
  {!first&&<small>No hay becas activas. El Dueño las agrega en Configuración de academia.</small>}
  {!holders.length&&!draft&&<p className="empty">Todavía no hay arqueros con beca.</p>}
 </section>
}
