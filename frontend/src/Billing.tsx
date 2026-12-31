import FamilyPicker from './FamilyPicker'
import Tabs from './Tabs'
import {ask} from './popup'
import Modal from './Modal'
import DateField from './DateField'
import PaginatedList from './Pagination'
import {academy} from './academy'
import {academyTheme} from './academyTheme'
import {Fragment,useState} from 'react'
import {billingType} from './billingTypes'
import './billingTypes.css'
import {read,type Archer} from './archers/model'
import {saveArchers} from './archers/remote'
import {dateKey} from './attendance'
import {base,rights} from './records'
import {commit} from './cloud'
import {store} from './memory'
import {currentRole} from './Actions'
import {canBill} from './archers/Archers'
import {monthlyAccount,payMonth,setExtraHours,setMonthAmount,toggleSkip,type Payment} from './fees'
import {Plus,UsersRound,Search,ChartNoAxesCombined,CalendarDays,CheckCircle2,Clock3,Pencil,UserRound} from 'lucide-react'
import './families.css'

const key=base+'payments.v1'
const money=(n:number)=>(n/100).toLocaleString('es-MX',{style:'currency',currency:'MXN'})
const name=(a:Archer)=>a.info.Nombre+' '+a.info.Apellidos
const norm=(s:string)=>s.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
const ways=['Efectivo','Transferencia','Tarjeta de débito','Tarjeta de crédito','Otro']
export default function Billing({families}:{families:boolean}){
 const arcum=academyTheme(academy().name)==='arcum'
 const today=dateKey(new Date())
 // Agrupar familias cambia fichas: hace falta poder editar arqueros.
 const {finance,archers:organize}=rights(currentRole())
 const [month,setMonth]=useState(today.slice(0,7))
 const [date,when]=useState(today)
 const [query,search]=useState('')
 const [filter,select]=useState('')
 const [typeFilter,setTypeFilter]=useState('')
 // Resumen y lista por separado: cada uno cabe en pantalla.
 const [view,look]=useState<'resumen'|'alumnos'>('resumen')
 const [editing,edit]=useState<string|null>(null)
 const [title,rename]=useState('')
 const [ids,pick]=useState<string[]>([])
 const [partial,setPartial]=useState<{id:string,all:boolean,text:string,method:string}|null>(null)
 const [message,notice]=useState('')
 const [adjust,setAdjust]=useState<{id:string,total:string}|null>(null)
 const [extra,setExtra]=useState<{id:string,hours:string,price:string}|null>(null)
 const [saving,setSaving]=useState(false)
 function period(value:string){if(saving)return;setMonth(value);setAdjust(null);setExtra(null);setPartial(null);notice('')}
 const [,refresh]=useState(0)
 const all=read()
 const groups=[...new Set(all.map(a=>a.info.Familia).filter(Boolean))].sort()
 const raw=store.getItem(key)
 let payments:Payment[]
 try{
  payments=JSON.parse(raw??'[]')
  if(!Array.isArray(payments))throw Error()
 }catch{return <main>No se pudo leer el historial de pagos.</main>}
 function write(k:string,value:unknown,msg:string){
  if(!canBill())return
  notice('Guardando…')
  commit(()=>{
   if(store.getItem(key)!==raw)throw Error('Los pagos cambiaron. Revisa e inténtalo de nuevo.')
   return [[k,JSON.stringify(value)]]
  }).then(()=>{edit(null);setPartial(null);notice(msg);refresh(n=>n+1)})
   .catch((error:Error)=>{setPartial(null);notice('No se guardó. '+error.message)})
 }
 function start(group:string){
  edit(group);rename(group);notice('')
  pick(group?all.filter(a=>a.info.Familia===group).map(a=>a.id):[])
 }
 async function save(remove=false){
  const group=remove?'':title.trim()
  if(!remove&&(!group||!ids.length||groups.some(g=>g!==editing&&norm(g)===norm(group))))
   return notice('Escribe un nombre único y selecciona al menos un integrante.')
  if(remove&&!await ask('¿Desagrupar a los integrantes de '+editing+'? Se conservarán sus fichas y pagos.'))return
  const changed=all.flatMap(a=>{
   const next=ids.includes(a.id)&&!remove?group:editing&&a.info.Familia===editing?'':undefined
   return next===undefined||next===(a.info.Familia??'')?[]:[{...a,info:{...a.info,Familia:next}}]
  })
  saveArchers(changed,all).then(()=>{edit(null);notice('Familias actualizadas.')})
   .catch((error:Error)=>notice(error.message))
 }
 const rows=all.map(a=>{
  const history=payments.filter(p=>p.id===a.id&&p.month===month)
  return {a,history,type:billingType(a.info,month),...monthlyAccount(a.info,month,date,history)}
 }).filter(x=>!x.a.inactive||x.history.length||x.skip||x.extraTotal)
 const total=(list:number[])=>list.reduce((s,n)=>s+n,0)
 const collected=total(rows.map(x=>x.paid)),owed=total(rows.map(x=>x.due))
 const progress=collected+owed?Math.round(100*collected/(collected+owed)):0
 const count=(s:string)=>rows.filter(x=>x.status===s).length
 const ofMonth=payments.filter(p=>p.month===month)
 const methods=[...ways,'Tarjeta'].map(m=>({m,sum:total(ofMonth.filter(p=>p.method===m).map(p=>p.amount))})).filter(x=>x.sum)
 const received=total(payments.filter(p=>p.date===date).map(p=>p.amount))
 const history=Array.from({length:6},(_,i)=>{
  const [y,m]=month.split('-').map(Number),d=new Date(y,m-6+i,1),value=dateKey(d).slice(0,7)
  return {value,label:d.toLocaleDateString('es-MX',{month:'short'}).replace('.',''),sum:total(payments.filter(p=>p.month===value).map(p=>p.amount))}
 })
 const top=Math.max(1,...history.map(h=>h.sum))
 const debtors=rows.filter(x=>x.due).sort((a,b)=>b.due-a.due).slice(0,5)
 const matches=(s:string)=>norm(s).includes(norm(query))
 const types=[...new Map(rows.map(x=>[x.type.id,x.type])).values()].sort((a,b)=>a.order-b.order||a.label.localeCompare(b.label,'es'))
 const typeCount=(id:string)=>rows.filter(x=>x.type.id===id).length
 const shown=rows.filter(x=>(!typeFilter||typeFilter===x.type.id)&&(!filter||filter===x.status)&&matches(name(x.a)+' '+(x.a.info.Familia||'')))
  .sort((a,b)=>types.findIndex(t=>t.id===a.type.id)-types.findIndex(t=>t.id===b.type.id)||name(a.a).localeCompare(name(b.a),'es'))
 const visible=groups.filter(g=>matches(g)||all.some(a=>a.info.Familia===g&&matches(name(a))))
 async function excuse(x:typeof rows[number]){
  const question=x.skip?'¿Volver a cobrar la mensualidad de '+month+' a '+name(x.a)+'?'
   :'¿No cobrar la mensualidad de '+month+' a '+name(x.a)+'? Las horas extra se conservan y se cobran aparte.'+(x.paid?' Lo que ya pagó se conserva.':'')
  if(!canBill()||!await ask(question))return
  saveArchers([{...x.a,info:{...x.a.info,SinCobro:toggleSkip(x.a.info,month)}}],all)
   .then(()=>{setPartial(null);notice(x.skip?'Se volverá a cobrar '+month+'.':'No se cobrará '+month+' a '+name(x.a)+'.');refresh(n=>n+1)})
   .catch((error:Error)=>notice(error.message))
 }
 // Abonar y Liquidar abren el mismo formulario, que pregunta cómo pagó.
 function charge(id:string,all:boolean){
  notice('');setAdjust(null);setExtra(null)
  setPartial(partial?.id===id&&partial.all===all?null:{id,all,text:'',method:''})
 }
 function startAdjust(x:typeof rows[number]){
  notice('');setPartial(null);setExtra(null)
  setAdjust(adjust?.id===x.a.id?null:{id:x.a.id,total:((x.monthlyPaid+x.monthlyDue)/100).toString()})
 }
 // El saldo se calcula a partir del monto del mes y los pagos registrados.
 function saveAmount(x:typeof rows[number],amount?:string){
  if(!rights(currentRole()).finance||saving)return
  if(amount!==undefined&&(!Number.isFinite(Number(amount))||Number(amount)<x.monthlyPaid/100))return notice('El monto no puede ser menor a la mensualidad ya pagada.')
  setSaving(true)
  saveArchers([{...x.a,info:{...x.a.info,Cuotas:setMonthAmount(x.a.info,month,amount)}}],all)
   .then(()=>{setAdjust(null);notice(amount===undefined?'Se restauró la cuota normal de '+month+'.':'Monto de '+month+' actualizado para '+name(x.a)+'.');refresh(n=>n+1)})
   .catch((error:Error)=>notice(error.message)).finally(()=>setSaving(false))
 }
 function startExtra(x:typeof rows[number]){
  notice('');setPartial(null);setAdjust(null)
  setExtra(extra?.id===x.a.id?null:{id:x.a.id,hours:String(x.extra.hours),price:String(x.extra.price)})
 }
 async function saveExtra(x:typeof rows[number]){
  if(!rights(currentRole()).finance||!extra||saving)return
  try{
   const info=setExtraHours(x.a.info,month,Number(extra.hours),Number(extra.price),x.extraPaid)
   setSaving(true)
   await saveArchers([{...x.a,info}],all)
   setExtra(null);notice('Horas extra de '+month+' guardadas para '+name(x.a)+'.');refresh(n=>n+1)
  }catch(error){notice('No se guardó. '+(error as Error).message)}finally{setSaving(false)}
 }
 async function record(x:typeof rows[number],amount:number,method:string){
  if(!method)return notice('Elige cómo pagó.')
  const movements=payMonth(x.a.id,x.a.info,month,date,method,x.history,amount)
  if(!movements)return notice('Escribe una cantidad mayor a cero y que no pase de '+money(x.due)+'.')
  const isPartial=amount<x.due,what=isPartial?'abono':'pago'
  if(await ask('¿Registrar '+what+' de '+money(amount)+' de '+name(x.a)+' para '+month+'? '+date+' · '+method))
   write(key,[...payments,...movements],(isPartial?'Abono':'Pago')+' registrado para '+name(x.a)+(isPartial?'. Falta '+money(x.due-amount)+'.':'. Mes liquidado.'))
 }
 const tones={Pagada:'bg-emerald-100 text-emerald-800',Abonada:'bg-amber-100 text-amber-900',Pendiente:'bg-rose-100 text-rose-800',Exenta:'bg-slate-100 text-slate-700','No se cobra':'bg-sky-100 text-sky-800','Sin cuota':'bg-slate-100 text-slate-700'}
 return <main className={'directory'+(families?' families-directory':' billing-directory')}>
  <div className="heading"><h1>{families?'Familias':'Mensualidades'}</h1>
   {families&&organize&&editing===null&&<button className="primary" onClick={()=>start('')}><Plus size={17}/>Nueva familia</button>}
  </div>
  <small>{academy().name} · Importes en MXN</small>
  {message&&<p role="status" className="my-3 font-medium">{message}</p>}
  {!families&&<Tabs label="Partes de mensualidades" value={view} options={[['resumen',arcum?<><ChartNoAxesCombined size={17} aria-hidden="true"/>Resumen</>:'Resumen'],['alumnos',arcum?<><UsersRound size={17} aria-hidden="true"/>Alumnos</>:'Alumnos']] as const} pick={look}/>}
  {!families&&view==='resumen'&&<section className="billing-types" aria-label="Tipos de alumnos">
   <div className="heading"><div><h2>Tipos de alumnos</h2></div><span>{rows.length} alumnos en este periodo</span></div>
   <p className="mt-2 text-sm text-slate-600">Selecciona un grupo para ver su lista. Cada alumno aparece una sola vez; las becas exentas conservan su nombre.</p>
   <div className="billing-type-grid">
    <button type="button" className="billing-type-card total" aria-pressed={!typeFilter} onClick={()=>{setTypeFilter('');look('alumnos')}}><span className="type-name">Todos los alumnos</span><strong className="type-count">{rows.length}</strong><small>Vista completa de la academia</small></button>
    {types.map(t=><button type="button" key={t.id} className="billing-type-card" aria-pressed={typeFilter===t.id} onClick={()=>{setTypeFilter(typeFilter===t.id?'':t.id);look('alumnos')}}>
     <span className={'billing-type-dot '+t.tone}/><strong className="type-count">{typeCount(t.id)}</strong><span className="type-name">{t.label}</span><small>{t.description}</small>
    </button>)}
   </div>
   <small className="mt-3">La exención es de la mensualidad. Las horas extra pueden quedar pendientes incluso en alumnos exentos.</small>
  </section>}
  {families&&editing!==null&&<Modal title={editing?'Editar familia':'Nueva familia'} close={()=>{edit(null);notice('')}}>
   <form onSubmit={e=>{e.preventDefault();save()}}>
    <label>Nombre de familia<input autoFocus maxLength={100} placeholder="Ej. Familia García" value={title} onChange={e=>rename(e.target.value)}/></label>
    {all.length?<FamilyPicker all={all} ids={ids} editing={editing} pick={pick}/>:<a href="#arqueros">Agrega primero un arquero →</a>}
    {message&&<p role="alert" className="text-red-700">{message}</p>}
    <footer className="actions">
     {editing&&<button type="button" className="family-ungroup" onClick={()=>save(true)}>Desagrupar familia</button>}
     <button type="button" className="soft" onClick={()=>{edit(null);notice('')}}>Cancelar</button>
     <button className="primary">Guardar familia</button>
    </footer>
   </form>
  </Modal>}
  <>
   {!families&&finance&&view==='resumen'&&<>
    <div className="billing-metrics tiles mt-5">
     {([['Cobrado del mes',money(collected),progress+'% de '+money(collected+owed),'text-emerald-700'],
       ['Falta por cobrar',money(owed),rows.filter(x=>x.due).length+' arqueros deben','text-rose-700'],
       ['Recibido el '+date.slice(8)+'/'+date.slice(5,7),money(received),'Todos los meses','text-slate-900'],
       ['Al corriente',count('Pagada')+' de '+(rows.length-count('Exenta')-count('Sin cuota')-count('No se cobra')),count('Abonada')+' con abonos · '+count('Exenta')+' exentos','text-slate-900']] as const).map(([label,value,note,tone])=>
      <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5"><span className="text-slate-600">{label}</span><p className={'text-3xl font-semibold '+tone}>{value}</p><small>{note}</small></div>)}
    </div>
    <div className="billing-progress mt-3 h-3 overflow-hidden rounded-full bg-rose-100" role="progressbar" aria-label="Avance de cobro" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-emerald-600" style={{width:progress+'%'}}/></div>
    <div className="billing-charts charts">
     <section><h2>Cobrado por mes</h2>
      <div className="mt-4 flex items-end gap-2">{history.map(h=><button key={h.value} type="button" aria-pressed={h.value===month} aria-label={h.label+': '+money(h.sum)} onClick={()=>period(h.value)} className="flex flex-1 flex-col items-center gap-1 text-xs text-slate-600">
       <span>{h.sum?'$'+Math.round(h.sum/100).toLocaleString('es-MX'):'$0'}</span>
       <span className={'w-8 rounded-t '+(h.value===month?'bg-brand-500':'bg-slate-300')} style={{height:4+90*h.sum/top}}/>
       <span>{h.label}</span>
      </button>)}</div>
     </section>
     <section><h2>Quién debe más</h2>
      {debtors.map(x=><button type="button" key={x.a.id} className="flex w-full justify-between gap-3 border-t border-slate-100 py-2 text-left" onClick={()=>{look('alumnos');search(name(x.a));select('');setTypeFilter('')}}><span>{name(x.a)}</span><strong className="text-rose-700">{money(x.due)}</strong></button>)}
      {!debtors.length&&<p className="empty">Nadie debe este mes.</p>}
     </section>
     <section><h2>Cómo pagaron</h2>
      {methods.map(x=><p key={x.m} className="flex justify-between gap-3 border-t border-slate-100 py-2"><span>{x.m}</span><strong>{money(x.sum)}</strong></p>)}
      {!methods.length&&<p className="empty">Sin cobros en este mes.</p>}
     </section>
    </div>
   </>}
   {families&&<div className="family-overview">
    <div className="family-overview-intro"><span className="family-overview-icon"><UsersRound size={24}/></span><div><h2>La academia, en familia</h2><p>Consulta a los integrantes y su situación del mes en un solo lugar.</p></div></div>
    <div className="family-overview-metrics"><div><strong>{groups.length}</strong><span>Familias</span></div><div><strong>{all.filter(a=>a.info.Familia).length}</strong><span>Integrantes</span></div><div><strong>{all.filter(a=>a.info.Familia&&!a.inactive).length}</strong><span>Arqueros activos</span></div></div>
   </div>}
   {!families&&view==='alumnos'&&<section className="billing-filters">
    <div className="filters">
     <label>Periodo <DateField required type="month" disabled={saving} value={month} onChange={e=>{if(e.target.value)period(e.target.value)}}/></label>
     <label>Fecha de pago <DateField required max={today} value={date} onChange={e=>when(e.target.value&&e.target.value<=today?e.target.value:today)}/></label>
    </div>
    <small>Recargo según fecha de pago · 1–5 sin recargo · 6–10 +20% · 11–15 +30% · desde el 16 +50%</small>
    <div className="filters"><input type="search" placeholder="Buscar arquero o familia" aria-label="Buscar arquero o familia" value={query} onChange={e=>search(e.target.value)}/>
     {!families&&<select aria-label="Estado de pago" value={filter} onChange={e=>select(e.target.value)}><option value="">Todos ({rows.length})</option>{(['Pendiente','Abonada','Pagada','Exenta','No se cobra','Sin cuota'] as const).map(s=><option key={s} value={s}>{s} ({count(s)})</option>)}</select>}
    </div>
   </section>}
   {families?<section className="family-filters">
    <label className="family-search"><Search size={18}/><input type="search" placeholder="Buscar familia o integrante…" aria-label="Buscar arquero o familia" value={query} onChange={e=>search(e.target.value)}/></label>
    <label className="family-period"><CalendarDays size={17}/><span>Periodo</span><DateField required type="month" disabled={saving} value={month} onChange={e=>{if(e.target.value)period(e.target.value)}}/></label>
    <span className="family-matches">{visible.length} {visible.length===1?'familia':'familias'}</span>
   </section>:null}
   {families?<PaginatedList items={visible} resetKey={JSON.stringify([query,month])} label="Familias">{page=><div className="family-card-grid">{page.map(g=>{
    const members=rows.filter(x=>x.a.info.Familia===g)
    const assigned=all.filter(a=>a.info.Familia===g),paid=total(members.map(x=>x.paid)),due=total(members.map(x=>x.due))
    const review=members.some(x=>x.status==='Sin cuota')
    return <section key={g} className="family-card" data-balance={arcum&&finance?(due?'due':review?'review':'clear'):undefined}>
     <div className="family-card-header"><span className="family-card-icon"><UsersRound size={21}/></span><div><h2>{g}</h2><p>{assigned.length} {assigned.length===1?'integrante':'integrantes'}</p>
      {arcum&&finance&&<span className="family-balance">{due?'Saldo pendiente':review?'Cuotas por definir':members.length?'Sin saldo pendiente':'Sin cargos en este mes'}</span>}
     </div>{organize&&<button type="button" className="family-edit" aria-label={'Editar familia '+g} onClick={()=>start(g)}><Pencil size={15}/><span>Editar</span></button>}</div>
     <div className="family-card-members">{assigned.map(a=>{
      const account=members.find(x=>x.a.id===a.id)
      return <div className="family-member" key={a.id}><span className="family-member-avatar" aria-hidden="true">{a.info.Nombre.trim().slice(0,1)||<UserRound size={16}/>}</span><div className="family-member-info"><strong>{name(a)}</strong><div><span className={'family-member-status '+(account?tones[account.status]:'bg-slate-100 text-slate-500')}>{account?.status||'Inactivo'}</span>{a.inactive&&account&&<span className="family-inactive">Inactivo</span>}</div></div><div className="family-member-amount">{account?.due?<><strong className="family-due">{money(account.due)}</strong><span>Pendiente</span></>:account?.paid?<><strong>{money(account.paid)}</strong><span>Pagado</span></>:null}</div></div>
     })}</div>
     {finance&&<div className="family-card-totals"><div><span><CheckCircle2 size={13}/>Cobrado</span><strong>{money(paid)}</strong></div><div><span><Clock3 size={13}/>Pendiente</span><strong className={due?'family-due':undefined}>{money(due)}</strong></div></div>}
     {members.some(x=>x.status==='Sin cuota')&&<p className="family-card-note">Hay integrantes con cuota pendiente de definir.</p>}
    </section>
   })}</div>}</PaginatedList>:view==='alumnos'&&<section className="billing-students">
    <div className="heading"><h2>{types.find(t=>t.id===typeFilter)?.label||'Arqueros por tipo de mensualidad'}</h2><span>{shown.length} coincidencias</span></div>
    {(typeFilter||query||filter)&&<button type="button" className="soft mt-3" onClick={()=>{setTypeFilter('');search('');select('')}}>Ver todos los alumnos</button>}
    <PaginatedList items={shown} resetKey={JSON.stringify([query,filter,typeFilter,month])} disabled={saving} label="Mensualidades">{page=>page.map((x,index)=><Fragment key={x.a.id}>
     {(index===0||page[index-1].type.id!==x.type.id)&&<div className={'billing-group-title '+x.type.tone}><div><h3>{x.type.label}</h3><small>{x.type.description}</small></div><strong>{shown.filter(row=>row.type.id===x.type.id).length}</strong></div>}
     <div className="billing-student border-t border-slate-200 py-4">
     <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-56 flex-1">
       <strong>{name(x.a)}</strong> <span className={'ml-2 rounded-full px-2 py-0.5 text-xs font-medium '+tones[x.status]}>{x.status}</span>
       <div className="mt-2"><span className={'billing-type-badge '+x.type.tone}>{x.type.label}</span>{x.type.exempt&&x.type.tone!=='exempt'&&<span className="billing-type-badge exempt">Mensualidad exenta</span>}</div>
       <p className="text-sm text-slate-500">{x.a.info.Familia||'Individual'}{x.a.info.Beca&&x.a.info.Beca!=='Sin beca'?' · '+x.a.info.Beca:''}{x.paid?' · pagó '+money(x.paid):''}{x.monthlyDue&&x.rate?' · incluye '+x.rate+'% de recargo':''}{x.fixed!==undefined&&!x.skip?' · monto ajustado':''}</p>
      </div>
      {x.skip&&finance&&<button className="soft" onClick={()=>excuse(x)}>Volver a cobrar mensualidad</button>}
      {x.due?<div className="flex flex-wrap items-center gap-3">
       <strong className="text-rose-700">Debe {money(x.due)}</strong>
       <button className="soft" aria-expanded={partial?.id===x.a.id&&!partial.all} onClick={()=>charge(x.a.id,false)}>Abonar</button>
       <button className="primary" aria-expanded={partial?.id===x.a.id&&partial.all} onClick={()=>charge(x.a.id,true)}>Liquidar</button>
       {finance&&!x.skip&&<button className="text-slate-600 underline" onClick={()=>excuse(x)}>No cobrar mensualidad este mes</button>}
      </div>:x.status==='Sin cuota'?<a href="#arqueros" className="soft">Definir en Arqueros</a>:null}
      {finance&&!x.skip&&<button className="soft" aria-expanded={adjust?.id===x.a.id} onClick={()=>startAdjust(x)}>Editar monto</button>}
      {finance&&<button className="soft" disabled={saving} aria-expanded={extra?.id===x.a.id} onClick={()=>startExtra(x)}>Horas extra</button>}
     </div>
     {(x.extraTotal>0||x.extra.hours>0)&&<p className="mt-2 text-sm text-slate-600">Horas extra de {month}: {x.extra.hours} h × {money(Math.round(x.extra.price*100))} = {money(x.extraTotal)} · pagado {money(x.extraPaid)} · pendiente {money(x.extraDue)}</p>}
     {x.skip&&x.extraDue>0&&<small>No se cobra la mensualidad; las horas extra se pagan por separado.</small>}
     {extra?.id===x.a.id&&<form className="filters" onSubmit={e=>{e.preventDefault();void saveExtra(x)}}>
      <fieldset disabled={saving} className="filters"><legend>Horas extra de {month}</legend>
       <label>Total de horas del mes <input autoFocus required type="number" min="0" max="744" step="0.01" value={extra.hours} onChange={e=>setExtra({...extra,hours:e.target.value})}/></label>
       <label>Precio por hora (MXN) <input required type="number" min={Number(extra.hours)>0?'0.01':'0'} max="1000000" step="0.01" value={extra.price} onChange={e=>setExtra({...extra,price:e.target.value})}/></label>
       <p>Total: {money(Math.round(Number(extra.hours)*Math.round(Number(extra.price)*100))||0)}</p>
       <button className="primary">{saving?'Guardando…':'Guardar horas extra'}</button>
       <button type="button" className="soft" onClick={()=>setExtra(null)}>Cancelar</button>
       <small>Actualiza el total de horas de este mes. No lleva recargo ni descuento de beca. Los abonos cubren primero la mensualidad y después las horas extra. Para retirar el cargo, indica 0 horas; no puede quedar por debajo de lo ya pagado.</small>
      </fieldset>
     </form>}
     {adjust?.id===x.a.id&&!x.skip&&<form className="filters" onSubmit={e=>{e.preventDefault();saveAmount(x,String(Math.round(Number(adjust.total)*100)/100))}}>
      <label>Mensualidad a cobrar en {month} <input autoFocus required disabled={saving} type="number" min={x.monthlyPaid/100} step="0.01" value={adjust.total}
       onChange={e=>setAdjust({id:x.a.id,total:e.target.value})}/></label>
      <button className="primary" disabled={saving}>Guardar monto</button>
      {x.fixed!==undefined&&<button type="button" className="soft" onClick={()=>saveAmount(x)}>Volver a la cuota normal</button>}
      <button type="button" className="soft" onClick={()=>setAdjust(null)}>Cancelar</button>
      <small>El monto que escribas se cobra tal cual, sin recargo. Las horas extra se calculan aparte.{x.monthlyPaid?' Ya pagó '+money(x.monthlyPaid)+' de mensualidad.':''}</small>
     </form>}
     {partial?.id===x.a.id&&!!x.due&&<Modal title={(partial.all?'Pago de ':'Abono de ')+name(x.a)} close={()=>setPartial(null)}>
      <form key={partial.all?'all':'part'} onSubmit={e=>{e.preventDefault();record(x,partial.all?x.due:Math.round(Number(partial.text)*100),partial.method)}}>
       <p className="owed">{partial.all?'Va a pagar':'Debe de '+month}<strong>{money(x.due)}</strong></p>
       {!partial.all&&<label>¿Cuánto abonó?<input className="amount" autoFocus required type="number" inputMode="decimal" placeholder="0.00" min="0.01" step="0.01" max={x.due/100} value={partial.text} onChange={e=>setPartial({...partial,text:e.target.value})}/></label>}
       {!partial.all&&Number(partial.text)>0&&Math.round(Number(partial.text)*100)<=x.due&&<p className="after" aria-live="polite">{Math.round(Number(partial.text)*100)<x.due?'Quedará debiendo '+money(x.due-Math.round(Number(partial.text)*100)):'Con esto queda pagado el mes'}</p>}
       <div className="chips" role="group" aria-label="Cómo pagó">{ways.map(w=><button type="button" key={w} aria-pressed={partial.method===w} onClick={()=>setPartial({...partial,method:w})}>{w}</button>)}</div>
       <div className="actions"><button type="button" className="soft" onClick={()=>setPartial(null)}>Cancelar</button><button className="primary" disabled={!partial.method}>{partial.all?'Registrar pago':'Registrar abono'}</button></div>
      </form>
     </Modal>}
     {x.history.map((p,i)=><div key={i} className="mt-2 flex flex-wrap items-center gap-3 text-sm text-slate-600">
      <span>{p.date} · {p.method} · {p.partial?'Abono':'Pago'}{p.kind==='extra'?' de horas extra':''} <strong className="text-emerald-700">{money(p.amount)}</strong></span>
      {finance&&<button className="text-red-700" onClick={async()=>{
       if(p.partial&&x.history.some(q=>q.kind===p.kind&&!q.partial))return notice('Para anular este abono, anula primero el pago que liquidó ese concepto.')
       if(await ask('¿Anular '+money(p.amount)+' de '+name(x.a)+' del '+p.date+'?'))write(key,payments.filter(q=>q!==p),'Movimiento anulado.')
      }}>Anular</button>}
     </div>)}
    </div></Fragment>)}</PaginatedList>
   </section>}
   {(families||view==='alumnos')&&!(families?visible:shown).length&&<section>{query||filter?'Sin coincidencias.':families?'Todavía no hay familias. Selecciona Nueva familia para agrupar arqueros.':'No hay arqueros para este periodo.'}</section>}
  </>
 </main>
}
