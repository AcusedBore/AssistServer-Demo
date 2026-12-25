import {academy} from './academy'
import {useState} from 'react'
import {read,type Archer} from './archers/model'
import {saveArchers} from './archers/remote'
import {dateKey} from './attendance'
import {base} from './records'
import {canBill} from './archers/Archers'

const key=base+'payments.v1'
type Payment={id:string,month:string,date:string,amount:number,method:string,rate:number}
const money=(n:number)=>(n/100).toLocaleString('es-MX',{style:'currency',currency:'MXN'})
const name=(a:Archer)=>a.info.Nombre+' '+a.info.Apellidos
const norm=(s:string)=>s.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
function rate(month:string,date:string){
 const day=date.slice(0,7)<month?0:date.slice(0,7)>month?16:Number(date.slice(-2))
 return day<=5?0:day<=10?20:day<=15?30:50
}
export default function Billing({families}:{families:boolean}){
 const today=dateKey(new Date())
 const [month,period]=useState(today.slice(0,7))
 const [date,when]=useState(today)
 const [method,via]=useState('Efectivo')
 const [query,search]=useState('')
 const [filter,select]=useState('')
 const [editing,edit]=useState<string|null>(null)
 const [title,rename]=useState('')
 const [ids,pick]=useState<string[]>([])
 const [message,notice]=useState('')
 const [,refresh]=useState(0)
 const all=read()
 const groups=[...new Set(all.map(a=>a.info.Familia).filter(Boolean))].sort()
 const raw=localStorage.getItem(key)
 let payments:Payment[]
 try{
  payments=JSON.parse(raw??'[]')
  if(!Array.isArray(payments))throw Error()
 }catch{return <main>No se pudo leer el historial de pagos.</main>}
 function write(k:string,value:unknown,msg:string){
  if(!canBill())return
  try{
   if(localStorage.getItem(key)!==raw)throw Error()
   localStorage.setItem(k,JSON.stringify(value))
   edit(null);notice(msg);refresh(n=>n+1)
  }catch{notice('No se guardó. Recarga y verifica los datos y el espacio disponible.')}
 }
 function start(group:string){
  edit(group);rename(group);notice('')
  pick(group?all.filter(a=>a.info.Familia===group).map(a=>a.id):[])
 }
 function save(remove=false){
  const group=remove?'':title.trim()
  if(!remove&&(!group||!ids.length||groups.some(g=>g!==editing&&norm(g)===norm(group))))
   return notice('Escribe un nombre único y selecciona al menos un integrante.')
  if(remove&&!confirm('¿Desagrupar a los integrantes de '+editing+'? Se conservarán sus fichas y pagos.'))return
  const changed=all.flatMap(a=>{
   const next=ids.includes(a.id)&&!remove?group:editing&&a.info.Familia===editing?'':undefined
   return next===undefined||next===(a.info.Familia??'')?[]:[{...a,info:{...a.info,Familia:next}}]
  })
  saveArchers(changed,all).then(()=>{edit(null);notice('Familias actualizadas.')})
   .catch((error:Error)=>notice(error.message))
 }
 const rows=all.map(a=>{
  const paid=payments.find(p=>p.id===a.id&&p.month===month)
  const fee=a.info.Mensualidad
  const cents=Math.round(Number(fee)*100)
  const r=rate(month,date)
  const due=paid?0:Math.round(cents*(100+r)/100)
  const status=paid?'Pagada':!fee||!Number.isFinite(cents)||cents<0?'Sin cuota':!cents?'Exenta':'Pendiente'
  return {a,paid,status,r,due:status==='Pendiente'?due:0}
 }).filter(x=>!x.a.inactive||x.paid)
 const matches=(s:string)=>norm(s).includes(norm(query))
 const shown=rows.filter(x=>(!filter||filter===x.status)&&matches(name(x.a)+' '+(x.a.info.Familia||'')))
 const visible=groups.filter(g=>matches(g)||all.some(a=>a.info.Familia===g&&matches(name(a))))
 return <main className="directory">
  <div className="heading"><h1>{families?'Familias':'Mensualidades'}</h1>
   {families&&editing===null&&<button className="primary" onClick={()=>start('')}>+ Nueva familia</button>}
  </div>
  <small>{academy().name} · Importes en MXN</small>
  {message&&<p role="status" className="my-3 font-medium">{message}</p>}
  {families&&editing!==null?<section>
   <h2>{editing?'Editar familia':'Nueva familia'}</h2>
   <input aria-label="Nombre de familia" placeholder="Nombre de familia" value={title} onChange={e=>rename(e.target.value)}/>
   <p className="my-3">Integrantes</p>
   {all.map(a=><label key={a.id} className="flex items-center gap-3 py-2">
    <input type="checkbox" checked={ids.includes(a.id)} disabled={!!a.info.Familia&&a.info.Familia!==editing}
     onChange={e=>pick(e.target.checked?[...ids,a.id]:ids.filter(id=>id!==a.id))}/>
    {name(a)} {a.inactive?'· Inactivo':''} {a.info.Familia&&a.info.Familia!==editing?'· '+a.info.Familia:''}
   </label>)}
   {!all.length&&<a href="#arqueros">Agrega primero un arquero →</a>}
   <footer><button className="primary" onClick={()=>save()}>Guardar familia</button>
    <button className="soft" onClick={()=>{edit(null);notice('')}}>Cancelar</button>
    {editing&&<button className="text-red-700" onClick={()=>save(true)}>Desagrupar familia</button>}</footer>
  </section>:<>
   <section>
    <div className="filters">
     <label>Periodo <input type="month" value={month} onChange={e=>{if(e.target.value)period(e.target.value)}}/></label>
     <label>Fecha de pago <input type="date" max={today} value={date} onChange={e=>when(e.target.value&&e.target.value<=today?e.target.value:today)}/></label>
     {!families&&<select aria-label="Método de pago" value={method} onChange={e=>via(e.target.value)}>{['Efectivo','Transferencia','Tarjeta','Otro'].map(m=><option key={m}>{m}</option>)}</select>}
    </div>
    <small>Recargo según fecha de pago · 1–5 sin recargo · 6–10 +20% · 11–15 +30% · desde el 16 +50%</small>
    <div className="filters"><input type="search" placeholder="Buscar arquero o familia" aria-label="Buscar arquero o familia" value={query} onChange={e=>search(e.target.value)}/>
     {!families&&<select aria-label="Estado de pago" value={filter} onChange={e=>select(e.target.value)}><option value="">Todos los estados</option>{['Pendiente','Pagada','Exenta','Sin cuota'].map(s=><option key={s}>{s}</option>)}</select>}
    </div>
   </section>
   {families?visible.map(g=>{
    const members=rows.filter(x=>x.a.info.Familia===g)
    return <section key={g}><div className="heading"><h2>{g}</h2><button className="soft" onClick={()=>start(g)}>Editar familia</button></div>
     {members.map(x=><p className="py-2" key={x.a.id}>{name(x.a)} · {x.status} {x.paid?money(x.paid.amount):x.due?money(x.due):''}</p>)}
     <strong>Pendiente · {money(members.reduce((sum,x)=>sum+x.due,0))}</strong>
     {members.some(x=>x.status==='Sin cuota')&&<small> · Faltan cuotas por definir</small>}
    </section>
   }):<section>
    <div className="heading"><h2>Cobrado · {money(shown.reduce((s,x)=>s+(x.paid?.amount||0),0))}</h2><h2>Pendiente · {money(shown.reduce((s,x)=>s+x.due,0))}</h2></div>
    {shown.map(({a,paid,status,r,due})=><div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 py-4" key={a.id}>
     <div><strong>{name(a)}</strong><p className="text-sm text-slate-500">{a.info.Familia||'Individual'} · {status} {paid?paid.date+' · '+paid.method:status==='Pendiente'?'· '+money(Math.round(+a.info.Mensualidad*100))+' + '+r+'%':a.info.Beca||''}</p></div>
     {paid?<div className="flex items-center gap-3"><strong className="text-emerald-700">{money(paid.amount)}</strong>
      <button className="soft" onClick={()=>{if(confirm('¿Anular el pago de '+name(a)+' de '+month+' por '+money(paid.amount)+'?'))write(key,payments.filter(p=>p!==paid),'Pago anulado.')}}>Anular</button></div>:
      due?<button className="primary" onClick={()=>{
       if(confirm('¿Registrar '+money(due)+' de '+name(a)+' para '+month+'? '+date+' · '+method))
        write(key,[...payments,{id:a.id,month,date,amount:due,method,rate:r}],'Pago registrado para '+name(a))
      }}>Liquidar {money(due)}</button>:status==='Sin cuota'?<a href="#arqueros" className="soft">Definir en Arqueros</a>:<strong>$0.00</strong>}
    </div>)}
   </section>}
   {!(families?visible:shown).length&&<section>{query||filter?'Sin coincidencias.':families?'Todavía no hay familias. Selecciona Nueva familia para agrupar arqueros.':'No hay arqueros para este periodo.'}</section>}
  </>}
 </main>
}
