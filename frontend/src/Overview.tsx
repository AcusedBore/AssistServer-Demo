// Vista general del perfil Consulta: todo lo de la academia, sin un solo botón que cambie datos.
import DateField from './DateField'
import {useEffect,useState,type ReactNode} from 'react'
import {api} from './api'
import {academy} from './academy'
import {age,read,upcoming,type Archer,type Fields} from './archers/model'
import {dateKey,keyFor,recordedDays,tally,visitsOn} from './attendance'
import {base} from './scope'
import {store} from './memory'
import {monthlyAccount,type Payment} from './fees'
import {grants} from './grants'
import {categories,category} from './Categories'
import {readCoaches} from './Coaches'
import {localEvents} from './Registry'
import {meets,type Kind,type Meet} from './sports/model'
import Evaluations from './sports/Evaluations'
import Birthdays from './Birthdays'
import WeekChart from './WeekChart'
import {readStock,SalesDay} from './StockPages'
import Debts from './Debts'
import MonthReport from './MonthReport'
import {has} from './features'

const tabs=['Resumen','Arqueros','Controles','Competencias','Evaluaciones','Asistencia','Pagos','Inventario','Más'] as const
type Tab=typeof tabs[number]
const money=(n:number)=>(n/100).toLocaleString('es-MX',{style:'currency',currency:'MXN'})
const full=(x:Fields)=>x.Nombre+' '+x.Apellidos
const clean=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
const shortDay=(day:string)=>day.split('-').reverse().join('/')
const byName=(a:Archer,b:Archer)=>full(a.info).localeCompare(full(b.info),'es')
const labels:Record<string,string>={Nacimiento:'Fecha de nacimiento',SinCobro:'Meses sin cobro',Cuotas:'Montos ajustados',
 BecaDescuento:'Descuento de beca (%)',Semana:'Días por semana',Mes:'Días al mes',Mensualidad:'Mensualidad (MXN)',Inscripción:'Inscripción (MXN)'}
const label=(key:string)=>labels[key]??key.replace(/^Extra · /,'').replace(/^Disparador · /,'Soltador · ')
const payments=():Payment[]=>JSON.parse(store.getItem(base+'payments.v1')??'[]')
const placeName=(id:string)=>academy().places.find(p=>p.id===id)?.name??id

// Las horas extra se guardan como texto técnico en la ficha; aquí se muestran legibles.
const shown=([k,v]:[string,string]):[string,string]=>{
 if(!k.startsWith('HorasExtra · '))return [k,v]
 try{const {hours,price}=JSON.parse(v);return ['Horas extra '+k.slice(13),hours+' h × '+money(Math.round(price*100))]}catch{return [k,v]}
}
function Data({values}:{values:Fields}){
 const filled=Object.entries(values).filter(([,v])=>v).map(shown)
 if(!filled.length)return <small>Sin datos capturados.</small>
 return <dl className="my-3 grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
  {filled.map(([k,v])=><div key={k} className="min-w-0 break-words"><dt className="text-sm text-slate-500">{label(k)}</dt><dd>{v}</dd></div>)}
 </dl>
}
function Table({head,rows,empty}:{head:string[],rows:ReactNode[][],empty:string}){
 if(!rows.length)return <p className="empty">{empty}</p>
 return <div className="overflow-x-auto"><table className="w-full text-left text-[15px]">
  <thead><tr>{head.map(h=><th key={h} className="border-b border-slate-200 py-2 pr-4 font-semibold">{h}</th>)}</tr></thead>
  <tbody>{rows.map((r,i)=><tr key={i}>{r.map((c,j)=><td key={j} className="border-b border-slate-100 py-2 pr-4 align-top">{c}</td>)}</tr>)}</tbody>
 </table></div>
}
const Tiles=({items}:{items:[string,ReactNode,string?][]})=><div className="tiles mt-5">
 {items.map(([name,value,note])=><div key={name} className="rounded-2xl border border-slate-200 bg-white p-5">
  <span className="text-slate-600">{name}</span><p className="text-3xl font-semibold">{value}</p>{note&&<small>{note}</small>}</div>)}
</div>

function monthRows(month:string){
 const all=payments(),today=dateKey(new Date())
 return read().map(a=>{
  const history=all.filter(p=>p.id===a.id&&p.month===month)
  return {a,history,...monthlyAccount(a.info,month,today,history)}
 }).filter(x=>!x.a.inactive||x.history.length||x.skip).sort((x,y)=>byName(x.a,y.a))
}
const totals=(rows:ReturnType<typeof monthRows>)=>({
 collected:rows.reduce((s,x)=>s+x.paid,0),owed:rows.reduce((s,x)=>s+x.due,0),debtors:rows.filter(x=>x.due).length
})

function Summary(){
 const now=new Date(),today=dateKey(now),list=read(),data=meets()
 const {yes,total}=tally(list,visitsOn(today))
 const inactive=list.filter(a=>a.inactive).length
 const fees=totals(monthRows(today.slice(0,7)))
 return <>
  <Tiles items={[
   ['Arqueros activos',list.length-inactive,inactive+' inactivos'],
   ['Asistencia de hoy',yes.length+'/'+total],
   ['Controles',data.filter(e=>e.kind==='Control').length],
   ['Competencias',data.filter(e=>e.kind==='Competencia').length],
   ['Cobrado del mes',money(fees.collected)],
   ['Falta por cobrar',money(fees.owed),fees.debtors+' arqueros deben'],
   ['Entrenadores',readCoaches().filter(c=>!c.inactive).length]
  ]}/>
  <WeekChart date={now}/>
 </>
}

function Profile({a,close}:{a:Archer,close:()=>void}){
 const x=a.info,now=new Date()
 const events=meets().flatMap(e=>e.rows.filter(r=>r.id===a.id).map(row=>({e,row}))).sort((p,q)=>q.e.day.localeCompare(p.e.day))
 const attended=recordedDays(Array.from({length:store.length},(_,i)=>store.key(i)!),base).flatMap(day=>visitsOn(day).filter(v=>v.archerId===a.id).map(v=>[shortDay(day),placeName(v.field)]))
 const paid=payments().filter(p=>p.id===a.id).sort((p,q)=>q.date.localeCompare(p.date))
 const month=dateKey(now).slice(0,7)
 const bill=monthlyAccount(x,month,dateKey(now),paid.filter(p=>p.month===month))
 return <>
  <button className="soft mt-4" onClick={close}>← Todos los arqueros</button>
  <section>
   <h2>{full(x)}{a.inactive?' (inactivo)':''}</h2>
   <small>{x.Nacimiento?age(x.Nacimiento,now)+' años · ':''}{x.Categoría??category(x.Nacimiento,now.getFullYear())}</small>
   <Data values={x}/>
  </section>
  <section>
   <h2>Arcos y flechas</h2>
   {!a.kits.length&&<p className="empty">Sin equipo registrado.</p>}
   {a.kits.map((kit,i)=><div key={i} className="border-t border-slate-100 py-3">
    <strong>{i===a.primary?'★ ':''}{kit.mode}{kit.name?' · '+kit.name:''}</strong>
    <Data values={kit.data}/>
    {kit.history.map((v,j)=><details key={j}><summary className="cursor-pointer text-blue-800">Cambio del {v.date} · {v.mode}</summary><Data values={v.data}/></details>)}
   </div>)}
  </section>
  <section>
   <h2>Controles y competencias</h2>
   <Table empty="No ha sido convocado." head={['Fecha','Evento','Tipo','Modalidad','Distancia','Puntos','Lugar']}
    rows={events.map(({e,row})=>[shortDay(e.day),e.title,e.kind,row.mode,row.distance,row.score===''?'Sin captura':row.score+' / '+row.max,row.place||'—'])}/>
  </section>
  <section>
   <h2>Asistencias ({attended.length})</h2>
   <div className="max-h-72 overflow-auto"><Table empty="Sin asistencias registradas." head={['Fecha','Lugar']} rows={attended}/></div>
  </section>
  <section>
   <h2>Pagos</h2>
   <p>Este mes: <strong>{bill.status}</strong>{bill.due?' · debe '+money(bill.due):''}</p>
   <Table empty="Sin pagos registrados." head={['Fecha','Mes','Forma','Tipo','Monto']}
    rows={paid.map(p=>[shortDay(p.date),p.month,p.method,(p.partial?'Abono':'Pago')+(p.kind==='extra'?' de horas extra':''),money(p.amount)])}/>
  </section>
 </>
}

function Archers(){
 const [id,open]=useState('')
 const [query,search]=useState('')
 const list=read(),chosen=list.find(a=>a.id===id)
 if(chosen)return <Profile a={chosen} close={()=>open('')}/>
 const shown=list.filter(a=>clean(full(a.info)).includes(clean(query))).sort(byName)
 return <section>
  <div className="filters"><input type="search" aria-label="Buscar arquero" placeholder="Buscar por nombre o apellidos" value={query} onChange={e=>search(e.target.value)}/></div>
  {shown.slice(0,100).map(a=><button key={a.id} className="person" onClick={()=>open(a.id)}>
   <span><strong>{full(a.info)}</strong><small>{a.kits[a.primary]?.mode||a.info.Modalidad||'Sin modalidad'}{a.inactive?' · Inactivo':''}</small></span>
   <span>{category(a.info.Nacimiento,new Date().getFullYear())}</span>
  </button>)}
  {shown.length>100&&<small>Se muestran 100 de {shown.length}. Usa el buscador para encontrar a los demás.</small>}
  {!shown.length&&<p className="empty">{list.length?'No hay coincidencias.':'Aún no hay arqueros.'}</p>}
 </section>
}

function Events({kind}:{kind:Kind}){
 const names=new Map(read().map(a=>[a.id,full(a.info)]))
 const coaches=new Map(readCoaches().map(c=>[c.id,full(c.info)]))
 const items=meets().filter(e=>e.kind===kind).sort((a,b)=>(b.day+b.time).localeCompare(a.day+a.time))
 const where=(e:Meet)=>[shortDay(e.day),e.time,e.site,coaches.get(e.coach)].filter(Boolean).join(' · ')
 return <section>
  {items.map(e=><details key={e.id} className="border-b border-slate-100 py-3">
   <summary className="cursor-pointer"><strong>{e.title}</strong><small className="block">{where(e)} · {e.rows.length} convocados</small></summary>
   <Table empty="Sin convocados." head={['Arquero','Modalidad','Distancia','Puntos','Lugar']}
    rows={e.rows.map(r=>[names.get(r.id)??'Sin ficha',r.mode,r.distance,r.score===''?'Sin captura':r.score+' / '+r.max,r.place||'—'])}/>
  </details>)}
  {!items.length&&<p className="empty">Sin registros por ahora.</p>}
 </section>
}

function Attendance(){
 const today=dateKey(new Date())
 const [day,pick]=useState(today)
 const visits=visitsOn(day),here=new Map(visits.map(v=>[v.archerId,v.field]))
 const {yes,no,total}=tally(read(),visits)
 const days=recordedDays(Array.from({length:store.length},(_,i)=>store.key(i)!),base).filter(d=>store.getItem(keyFor(d))!=='[]')
 return <>
  <section>
   <label>Día <DateField required value={day} max={today} onChange={e=>{if(e.target.value)pick(e.target.value)}}/></label>
   <p className="my-3"><b className="text-4xl font-semibold">{yes.length}/{total}</b> asistencias</p>
   <h2>Asistieron ({yes.length})</h2>
   <div className="max-h-96 overflow-auto"><Table empty="Nadie registrado este día." head={['Arquero','Lugar']}
    rows={yes.sort(byName).map(a=>[full(a.info),placeName(here.get(a.id)!)])}/></div>
   <details><summary className="cursor-pointer py-3 font-semibold">Faltaron ({no.length})</summary>
    <div className="max-h-96 overflow-auto"><Table empty="No falta nadie." head={['Arquero']} rows={no.sort(byName).map(a=>[full(a.info)])}/></div>
   </details>
  </section>
  <section>
   <h2>Días registrados ({days.length})</h2>
   <div className="mt-3 flex max-h-60 flex-wrap gap-2 overflow-auto">
    {days.map(d=><button key={d} aria-pressed={d===day} className={d===day?'primary':'soft'} onClick={()=>pick(d)}>{shortDay(d)} · {visitsOn(d).length}</button>)}
    {!days.length&&<p>Todavía no se ha pasado lista.</p>}
   </div>
  </section>
 </>
}

function Money(){
 const [month,period]=useState(dateKey(new Date()).slice(0,7))
 const rows=monthRows(month),{collected,owed,debtors}=totals(rows)
 const names=new Map(read().map(a=>[a.id,full(a.info)]))
 const moves=payments().filter(p=>p.month===month).sort((a,b)=>b.date.localeCompare(a.date))
 return <>
  <section><label>Periodo <DateField required type="month" value={month} onChange={e=>{if(e.target.value)period(e.target.value)}}/></label></section>
  <Tiles items={[['Cobrado del mes',money(collected)],['Falta por cobrar',money(owed),debtors+' arqueros deben']]}/>
  <section>
   <h2>Mensualidades</h2>
   <div className="max-h-[32rem] overflow-auto"><Table empty="No hay arqueros para este periodo." head={['Arquero','Familia','Beca','Estado','Pagó','Debe']}
    rows={rows.map(x=>[full(x.a.info),x.a.info.Familia||'—',x.a.info.Beca||'Sin beca',x.status,money(x.paid),money(x.due)])}/></div>
  </section>
  <section>
   <h2>Movimientos del mes ({moves.length})</h2>
   <div className="max-h-96 overflow-auto"><Table empty="Sin cobros en este mes." head={['Fecha','Arquero','Forma','Tipo','Monto']}
    rows={moves.map(p=>[shortDay(p.date),names.get(p.id)??'Sin ficha',p.method,(p.partial?'Abono':'Pago')+(p.kind==='extra'?' de horas extra':''),money(p.amount)])}/></div>
  </section>
 </>
}

type User={id:string,name:string,email:string,role:string}
const roleNames:Record<string,string>={owner:'Dueño',admin:'Administrador',coach:'Entrenador',seller:'Tienda',viewer:'Consulta'}
function Rest(){
 const [users,set]=useState<User[]>([])
 const [problem,tell]=useState('')
 useEffect(()=>{api<User[]>('users').then(set).catch((error:Error)=>tell(error.message))},[])
 const here=academy(),coaches=readCoaches(),events=localEvents(new Date())
 return <>
  <section>
   <h2>Entrenadores ({coaches.length})</h2>
   {coaches.map(c=><details key={c.id} className="border-b border-slate-100 py-3">
    <summary className="cursor-pointer">{full(c.info)}{c.inactive?' (inactivo)':''}</summary><Data values={c.info}/></details>)}
   {!coaches.length&&<p className="empty">Sin entrenadores registrados.</p>}
  </section>
  <section>
   <h2>Eventos</h2>
   <div className="max-h-96 overflow-auto"><Table empty="Sin eventos." head={['Fecha','Evento','Detalle']}
    rows={events.map(e=>[shortDay(e.day),e.title,e.detail])}/></div>
  </section>
  <Birthdays/>
  <section>
   <h2>Academia</h2>
   <Data values={{Nombre:here.name,Domicilio:here.address,Teléfono:here.phone,Correo:here.email,
    Lugares:here.places.map(p=>p.name+(p.active?'':' (inactivo)')).join(', '),
    Categorías:categories().map(c=>c.name+' desde '+c.min+' años').join(', '),
    Becas:grants().items.map(g=>g.name+(g.exempt?' (exenta)':'')+(g.active?'':' (inactiva)')).join(', ')}}/>
  </section>
  <section>
   <h2>Cuentas</h2>
   {problem&&<p role="status">{problem}</p>}
   <Table empty="Sin cuentas." head={['Nombre','Perfil','Correo']} rows={users.map(u=>[u.name,roleNames[u.role]??u.role,u.email])}/>
  </section>
 </>
}

// Apartados que dependen de una función de la academia.
const needsOf:Partial<Record<Tab,()=>boolean>>={Controles:()=>has('controles'),Competencias:()=>has('competencias'),Evaluaciones:()=>has('evaluaciones'),
 Asistencia:()=>has('asistencia'),Pagos:()=>has('mensualidades'),Inventario:()=>has('inventario')||has('tienda')}

function Stores(){
 const [day,show]=useState(dateKey(new Date()))
 const list=(title:string,group:'inventory'|'products')=>{
  const {items}=readStock(group)
  return <section>
   <h2>{title} ({items.length})</h2>
   <div className="max-h-[32rem] overflow-auto"><Table empty="Nada registrado." head={['ID','Nombre','Categoría','Cantidad','Precio','Datos extra']}
    rows={items.map(x=>[x.code,x.name,x.category||'—',x.unlimited?'—':x.quantity,money(x.price),x.extra.map(e=>(e.label||'Dato')+': '+e.value).join(' · ')||'—'])}/></div>
  </section>
 }
 return <>
  {has('inventario')&&list('Cosas de la academia','inventory')}
  {has('tienda')&&<>
  {list('Productos de la tienda','products')}
  {has('cuentas')&&<Debts owner={false} readOnly/>}
  {has('reporte')&&<MonthReport/>}
  <section>
   <div className="heading"><h2>Ventas del {shortDay(day)}</h2><label>Día <DateField required value={day} onChange={e=>{if(e.target.value)show(e.target.value)}}/></label></div>
   <SalesDay day={day}/>
  </section>
  </>}
 </>
}

export default function Overview(){
 const [tab,show]=useState<Tab>('Resumen')
 return <div className="directory">
  <div className="heading"><h1>Vista general</h1><span>Solo consulta</span></div>
  <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Apartados">
   {tabs.filter(t=>needsOf[t]?.()??true).map(t=><button key={t} aria-pressed={tab===t} className={tab===t?'primary':'soft'} onClick={()=>show(t)}>{t}</button>)}
  </div>
  {tab==='Resumen'&&<Summary/>}
  {tab==='Arqueros'&&<Archers/>}
  {(tab==='Controles'||tab==='Competencias')&&<Events key={tab} kind={tab==='Controles'?'Control':'Competencia'}/>}
  {tab==='Evaluaciones'&&<Evaluations list={read().sort(byName)} data={meets()}/>}
  {tab==='Asistencia'&&<Attendance/>}
  {tab==='Pagos'&&<Money/>}
  {tab==='Inventario'&&<Stores/>}
  {tab==='Más'&&<Rest/>}
 </div>
}
