import {ask} from './popup'
import {useEffect,useState} from 'react'
import {api} from './api'
import {Account,enter} from './session'
import {Activity,House,LayoutGrid,UsersRound,Layers,ChartNoAxesColumn,Settings,LogOut,Eye,IdCard,UserRoundX,CalendarDays} from 'lucide-react'
import './houses.css'
import AcademyFeatures from './AcademyFeatures'
import RowMenu from './RowMenu'

const symbols={schools:Layers,health:Activity,accounts:IdCard,inactive:UserRoundX}
const charts={schools:Layers,categories:ChartNoAxesColumn,profiles:UsersRound}
const links=[['general','Panel general',House],['academias','Academias',LayoutGrid],['schools','Atletas por academia',UsersRound],['altas','Fechas de alta y acceso',CalendarDays],['categories','Atletas por categoría',ChartNoAxesColumn],['profiles','Cuentas por perfil',IdCard],['gestion','Gestionar academias',Settings]] as const
function Rail({reset}:{reset:()=>void}){
 const [selected,select]=useState('general')
 return <nav className="adminRail" aria-label="Panel de superadministración">
  <svg className="adminMark" viewBox="0 0 64 64" aria-hidden="true">
   <defs><linearGradient id="steel" x2=".7" y2="1"><stop stopColor="#fff"/><stop offset=".6" stopColor="#e2e3e8"/><stop offset="1" stopColor="#747888"/></linearGradient></defs>
   <path d="M3 58 32 3 61 58H53L32 15 11 58Z" fill="url(#steel)"/>
   <path d="M3 58Q20 30 55 43Q25 37 11 58Z" fill="#f7be50" stroke="#ffdd8a"/>
  </svg>
  {links.map(([id,label,Icon])=><button key={id} title={label} aria-label={label} aria-pressed={selected===id} onClick={()=>{
   select(id)
   if(['general','academias','gestion','altas'].includes(id))reset()
   requestAnimationFrame(()=>{
   document.getElementById(id)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
   if(id==='gestion')document.querySelector<HTMLInputElement>('#gestion input')?.focus({preventScroll:true})
   })
  }}><Icon/></button>)}
  <button title="Cerrar sesión" aria-label="Cerrar sesión" onClick={()=>document.querySelector<HTMLButtonElement>('.houses .top>div button')?.click()}><LogOut/></button>
 </nav>
}

type Academy={id:string,name:string,active:boolean,createdAt:string,archers:number,users:number,lastLogin:string|null}
type Data={academies:Academy[],roles:{owner:number,admin:number,coach:number,viewer?:number},categories:{name:string,total:number}[]}

// Datos inventados para enseñar el panel. Viven solo en memoria y nunca se envían al servidor.
const sample=():Data=>{
 const rows:[string,number,number,boolean][]=[['Flecha Norte',48,6,true],['Diana del Golfo',35,4,true],['Arqueros Huasteca',27,3,true],['Centro Tiro Azul',19,3,true],['Club Saeta',8,2,false]]
 return {
  academies:rows.map(([name,archers,users,active],i)=>({id:'muestra-'+i,name,archers,users,active,createdAt:new Date(2026,i*2,12).toISOString(),lastLogin:active?new Date(2026,11,24-i*3).toISOString():null})),
  roles:{owner:5,admin:6,coach:7},
  categories:['Sub 13','Sub 15','Sub 18','Sub 21','Sub 24','Mayor','Máster'].map((name,i)=>({name,total:[22,31,28,19,12,17,8][i]}))
 }
}
const day=(iso:string|null)=>iso?new Date(iso).toLocaleDateString('es-MX',{dateStyle:'medium'}):'Nunca'

function Bars({house,title,items,unit}:{house:keyof typeof charts,title:string,items:{name:string,total:number}[],unit:string}){
 const Icon=charts[house]
 const limit=Math.max(1,...items.map(i=>i.total))
 return <section id={house} className={house}>
  <h2 className="mb-3"><Icon/>{title}</h2>
  {!items.some(i=>i.total)?<p className="text-slate-500">Todavía no hay datos.</p>:
   <ul className="flex flex-col gap-0.5">{items.map((i,n)=>
    <li key={n} className="flex items-center gap-3 rounded px-1 py-1 text-sm hover:bg-slate-100" title={i.name+': '+i.total+' '+unit}>
     <span className="w-32 shrink-0 truncate text-slate-600">{i.name}</span>
     <span className="track"><span className="bar" style={{width:100*i.total/limit+'%'}}/></span>
     <b>{i.total}</b>
    </li>)}
   </ul>}
 </section>
}

export default function Dashboard(){
 const [real,set]=useState<Data>()
 const [demo,setDemo]=useState<Data>()
 const [message,tell]=useState('')
 const [editing,edit]=useState<{id:string,name:string}>()
 const [deleting,erase]=useState<{id:string,text:string}>()
 const [choosing,pick]=useState('')
 const [samples,keep]=useState<Record<string,string[]>>({})
 const load=()=>api<Data>('dashboard').then(set).catch((error:Error)=>tell(error.message))
 useEffect(()=>{load()},[])
 const data=demo??real
 const [detail,select]=useState<keyof typeof symbols>()
 const [health,report]=useState('Verificando…')
 const [refresh,recheck]=useState(0)
 useEffect(()=>{
  if(demo)return
  let current=true
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),8000)
  report('Verificando…')
  fetch('/api/health',{signal:controller.signal,cache:'no-store'}).then(async r=>{
   if(!r.ok)return r.status>=500?'Error del servidor':'Sin verificar'
   return (await r.json()).status==='ok'?'Saludable':'Sin verificar'
  }).catch(()=>controller.signal.aborted?'Tiempo agotado':'Sin conexión').then(value=>{
   clearTimeout(timer)
   if(current)report(value)
  })
  return ()=>{current=false;clearTimeout(timer);controller.abort()}
 },[demo,refresh])
 const status=demo?'Saludable':health
 const visible=data?.academies.filter(a=>detail==='schools'?a.active:detail==='inactive'?!a.active:true)??[]
 const directoryTitle=detail==='schools'?'Academias activas':detail==='inactive'?'Academias dadas de baja':'Academias'
 const filtered=detail==='schools'||detail==='inactive'
 const directory=data&&(   <section id="academias" className="directoryAdmin">
    <h2 className="mb-3"><LayoutGrid/>{directoryTitle}</h2>
    <form id="gestion" hidden={detail==="inactive"} style={detail==="inactive"?{display:"none"}:undefined} className="mb-3 flex flex-wrap gap-3" onSubmit={async e=>{
     e.preventDefault()
     const form=e.currentTarget
     const name=String(new FormData(form).get('name')).trim()
     if(!name)return
     try{await create(name);form.reset();tell('Academia creada.')}
     catch(error){tell((error as Error).message)}
    }}>
     <input className="flex-1 rounded-lg border border-slate-300 p-2" name="name" aria-label="Nombre de la academia" placeholder="Nombre de la nueva academia" maxLength={100} required/>
     <button className="create">Dar de alta</button>
    </form>
    <div className="overflow-x-auto">
     <table id="altas" className="w-full text-left text-sm">
      <thead className="text-slate-500"><tr>{['Academia','Estado','Alta','Arqueros','Cuentas','Último acceso','Acciones'].map(h=><th key={h} className="p-2 font-medium">{h}</th>)}</tr></thead>
      <tbody>{visible.map(a=><tr key={a.id} className="border-t border-slate-200">
       <td className="p-2 font-semibold">{editing?.id!==a.id?a.name:
        <form className="flex flex-wrap items-center gap-2" onSubmit={e=>{e.preventDefault();rename()}}>
         <input className="min-w-48 rounded-lg border border-slate-300 p-1.5 font-normal" autoFocus required maxLength={100} aria-label={'Nuevo nombre de '+a.name} value={editing.name} onChange={e=>edit({id:a.id,name:e.target.value})}/>
         <button className="text-blue-800">Guardar</button>
         <button type="button" className="font-normal text-slate-600" onClick={()=>edit(undefined)}>Cancelar</button>
        </form>}</td>
       <td className={'p-2 '+(a.active?'text-emerald-700':'text-slate-500')}>{a.active?'✓ Activa':'Dada de baja'}</td>
       <td className="p-2">{day(a.createdAt)}</td>
       <td className="p-2 tabular-nums">{a.archers}</td>
       <td className="p-2 tabular-nums">{a.users}</td>
       <td className="p-2">{day(a.lastLogin)}</td>
       <td className="p-2">
        <div className="rowActions">
         <button type="button" className="enter" onClick={()=>demo?tell('En la demostración no se puede entrar a una academia.'):enter(a.id)}>Entrar</button>
         <RowMenu label={'Opciones de '+a.name} items={[
          {text:'Editar funciones',run:()=>{tell('');pick(a.id)}},
          {text:'Cambiar nombre',run:()=>{tell('');edit({id:a.id,name:a.name})}},
          {text:a.active?'Dar de baja':'Reactivar',danger:a.active,run:()=>void toggle(a)},
          ...a.active?[]:[{text:'Eliminar',danger:true,run:()=>{tell('');erase({id:a.id,text:''})}}]]}/>
        </div>
       </td>
      </tr>)}</tbody>
     </table>
    </div>
    {data.academies.filter(a=>a.id===deleting?.id&&!a.active).map(a=><form key={a.id} className="mt-4 rounded-xl border border-red-300 bg-red-50 p-4" onSubmit={e=>{e.preventDefault();remove(a)}}>
     <h3 className="font-semibold text-red-800">Eliminar definitivamente «{a.name}»</h3>
     <p className="my-2 text-sm text-red-900">Se borran sus {a.archers} arqueros y {a.users} cuentas. No se puede deshacer. Si solo quieres que no puedan entrar, con la baja basta.</p>
     <label className="text-sm">Escribe el nombre de la academia para confirmar
      <input className="mt-1 block w-full max-w-md rounded-lg border border-slate-300 bg-white p-2" autoFocus autoComplete="off" value={deleting!.text} onChange={e=>erase({id:a.id,text:e.target.value})}/></label>
     <div className="mt-3 flex gap-3">
      <button className="rounded-lg bg-red-700 px-4 py-2 font-medium text-white disabled:opacity-40" disabled={deleting!.text.trim()!==a.name}>Eliminar para siempre</button>
      <button type="button" onClick={()=>erase(undefined)}>Cancelar</button>
     </div>
    </form>)}
    {!visible.length&&<p className="text-slate-500">No hay academias en esta sección.</p>}
   </section>)
 function choose(next?:keyof typeof symbols){
  select(next);edit(undefined);erase(undefined);tell('')
  if(next==='health')recheck(n=>n+1)
 }
 async function create(name:string){
  if(demo)return setDemo({...demo,academies:[...demo.academies,{id:crypto.randomUUID(),name,active:true,createdAt:new Date().toISOString(),archers:0,users:0,lastLogin:null}]})
  await api('academies','POST',{name})
  await load()
 }
 async function toggle(a:Academy){
  if(!await ask(a.active?'¿Dar de baja '+a.name+'? Sus usuarios no podrán entrar. No se borra nada y puedes reactivarla.':'¿Reactivar '+a.name+'?'))return
  if(demo)return setDemo({...demo,academies:demo.academies.map(x=>x.id===a.id?{...x,active:!x.active}:x)})
  try{await api('academies/'+a.id+'/active','PATCH',{active:!a.active});await load()}
  catch(error){tell((error as Error).message)}
 }

 async function rename(){
  const name=editing?.name.trim()
  if(!editing||!name)return
  if(demo){setDemo({...demo,academies:demo.academies.map(x=>x.id===editing.id?{...x,name}:x)});return edit(undefined)}
  try{await api('academies/'+editing.id+'/name','PATCH',{name});await load();edit(undefined);tell('Nombre actualizado.')}
  catch(error){tell((error as Error).message)}
 }

 async function remove(a:Academy){
  if(deleting?.text.trim()!==a.name)return
  if(demo){setDemo({...demo,academies:demo.academies.filter(x=>x.id!==a.id)});return erase(undefined)}
  try{
   await api('academies/'+a.id,'DELETE',{name:a.name})
   // Asistencia, pagos y eventos de esa academia que quedaban en este navegador.
   Object.keys(localStorage).filter(k=>k.startsWith('assistserver.'+a.id+'.')).forEach(k=>localStorage.removeItem(k))
   erase(undefined);await load();tell('Academia eliminada.')
  }catch(error){tell((error as Error).message)}
 }

 return <main id="general" className="houses"><Rail reset={()=>choose()}/><div>
  <div className="top">
   <div className="adminTitle"><h1>Panel general</h1><p>Gestión de academias y disciplinas</p></div>
   <button className="demo" aria-pressed={!!demo} onClick={()=>{tell('');edit(undefined);erase(undefined);setDemo(demo?undefined:sample())}}>
    <Eye size={19}/>{demo?'Volver a mis datos':'Ver con datos de muestra'}</button>
   <Account/>
  </div>
  {demo&&<p className="rounded-lg bg-violet-100 px-4 py-2 text-sm text-violet-900">Demostración: estos datos son inventados. Puedes modificarlos; nada se guarda.</p>}
  <p role="status">{message}</p>
  {!data?<p>{message?'Estatus del servidor · '+status:'Cargando cifras…'}</p>:<>
   <div className="pennants">
    {([['schools','Academias activas',data.academies.filter(a=>a.active).length,'de '+data.academies.length+' registradas'],
      ['health','Estatus de las academias',status,'Servidor compartido'],['accounts','Cuentas por academia',null,''],
      ['inactive','Dadas de baja',data.academies.filter(a=>!a.active).length,'sin acceso']] as const).map(([house,label,value,note])=>{
     const Icon=symbols[house]
     return <button key={label} type="button" aria-pressed={detail===house} className={'pennant '+house} onClick={()=>choose(detail===house?undefined:house)}>
      <span className="medal"><Icon/></span><span className="cardText"><span>{label}</span>
      {house==='accounts'?<span className="miniAccounts">
       {data.academies.slice(0,2).map(a=><span key={a.id}><span>{a.name}</span><b>{a.users}</b></span>)}
       <small>{data.academies.length>2?'Ver todas':data.academies.length?'Ver detalle':'Sin academias'}</small>
      </span>:<><strong className={house==='health'?(status==='Saludable'?'serverState ok':'serverState'):''}>{value}</strong><small>{note}</small></>}
      </span><span className="detailArrow" aria-hidden="true">{detail===house?'⌃':'⌄'}</span></button>
    })}
   </div>
   {filtered&&directory}
   {detail==='accounts'&&<section className="metricList">
    <h2><IdCard/>Cuentas por academia</h2>
    {data.academies.map(a=><div className="metricRow" key={a.id}><div><b>{a.name}</b><small>{a.active?'Activa':'Dada de baja'}</small></div><span>{a.users} {a.users===1?'cuenta':'cuentas'}</span></div>)}
    {!data.academies.length&&<p>Sin academias registradas.</p>}
   </section>}
   {detail==='health'&&<section className="metricList">
    <h2><Activity/>Estatus de las academias</h2>
    <p>Servidor y base de datos compartidos. {demo?'Estado simulado.':'La comprobación es general para todas las academias.'}
     {!demo&&<button className="retry" disabled={health==='Verificando…'} onClick={()=>recheck(n=>n+1)}>Verificar ahora</button>}
    </p>
    {data.academies.filter(a=>a.active).map(a=><div className="metricRow" key={a.id}><b>{a.name}</b><span className={status==='Saludable'?'ok':''}>● {status}</span></div>)}
    {!data.academies.some(a=>a.active)&&<p>No hay academias activas.</p>}
   </section>}
   <div className="charts">
    <Bars house="schools" title="Atletas por academia" unit="arqueros" items={data.academies.map(a=>({name:a.name,total:a.archers})).sort((a,b)=>b.total-a.total)}/>
    <Bars house="categories" title="Atletas por categoría" unit="arqueros" items={data.categories.filter(c=>c.name!=='Sin categoría'||c.total)}/>
    <Bars house="profiles" title="Cuentas por perfil" unit="cuentas" items={[{name:'Dueños',total:data.roles.owner},{name:'Administradores',total:data.roles.admin},{name:'Entrenadores',total:data.roles.coach},{name:'Consulta',total:data.roles.viewer??0}]}/>
   </div>

  {!filtered&&directory}
   {data.academies.filter(a=>a.id===choosing).map(a=><AcademyFeatures key={a.id} academy={a} close={()=>pick('')}
    sample={demo?{off:samples[a.id]??[],keep:off=>keep({...samples,[a.id]:off})}:undefined}/>)}
  </>}
 </div></main>
}
