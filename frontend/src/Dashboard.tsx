import {ask} from './popup'
import {useEffect,useState} from 'react'
import {api} from './api'
import {Account,enter} from './session'
import './houses.css'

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

function Bars({house,title,items,unit}:{house:string,title:string,items:{name:string,total:number}[],unit:string}){
 const limit=Math.max(1,...items.map(i=>i.total))
 return <section className={house}>
  <h2 className="mb-3">{title}</h2>
  {!items.some(i=>i.total)?<p className="text-slate-500">Todavía no hay datos.</p>:
   <ul className="flex flex-col gap-0.5">{items.map((i,n)=>
    <li key={n} className="flex items-center gap-3 rounded px-1 py-1 text-sm hover:bg-slate-100" title={i.name+': '+i.total+' '+unit}>
     <span className="w-32 shrink-0 truncate text-slate-600">{i.name}</span>
     <span className="flex flex-1 items-center gap-2">
      <span className="bar h-4 rounded-r" style={{width:`calc((100% - 3rem) * ${i.total/limit})`}}/>
      <span className="tabular-nums">{i.total}</span>
     </span>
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
 const load=()=>api<Data>('dashboard').then(set).catch((error:Error)=>tell(error.message))
 useEffect(()=>{load()},[])
 const data=demo??real
 const sum=(key:'archers'|'users')=>data?.academies.reduce((s,a)=>s+a[key],0)??0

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

 return <main className="houses"><div>
  <div className="top">
   <h1>Panel general</h1>
   <button className="demo" aria-pressed={!!demo} onClick={()=>{tell('');edit(undefined);erase(undefined);setDemo(demo?undefined:sample())}}>
    {demo?'Volver a mis datos':'Ver con datos de muestra'}</button>
   <Account/>
  </div>
  {demo&&<p className="rounded-lg bg-violet-100 px-4 py-2 text-sm text-violet-900">Demostración: estos datos son inventados. Puedes modificarlos; nada se guarda.</p>}
  <p role="status">{message}</p>
  {!data?<p>Cargando cifras…</p>:<>
   <div className="pennants">
    {([['gryffindor','Academias activas',data.academies.filter(a=>a.active).length,'de '+data.academies.length+' registradas'],
      ['slytherin','Arqueros activos',sum('archers'),'registrados'],['ravenclaw','Cuentas de academia',sum('users'),'sin contar la tuya'],
      ['hufflepuff','Dadas de baja',data.academies.filter(a=>!a.active).length,'sin acceso']] as const).map(([house,label,value,note])=>
     <div key={label} className={'pennant '+house}><span>{label}</span><strong>{value}</strong><small>{note}</small></div>)}
   </div>
   <div className="charts">
    <Bars house="gryffindor" title="Arqueros por academia" unit="arqueros" items={data.academies.map(a=>({name:a.name,total:a.archers})).sort((a,b)=>b.total-a.total)}/>
    <Bars house="ravenclaw" title="Arqueros por categoría" unit="arqueros" items={data.categories.filter(c=>c.name!=='Sin categoría'||c.total)}/>
    <Bars house="slytherin" title="Cuentas por perfil" unit="cuentas" items={[{name:'Dueños',total:data.roles.owner},{name:'Administradores',total:data.roles.admin},{name:'Entrenadores',total:data.roles.coach},{name:'Consulta',total:data.roles.viewer??0}]}/>
   </div>
   <section className="hufflepuff">
    <h2 className="mb-3">Academias</h2>
    <form className="mb-3 flex flex-wrap gap-3" onSubmit={async e=>{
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
     <table className="w-full text-left text-sm">
      <thead className="text-slate-500"><tr>{['Academia','Estado','Alta','Arqueros','Cuentas','Último acceso','Acciones'].map(h=><th key={h} className="p-2 font-medium">{h}</th>)}</tr></thead>
      <tbody>{data.academies.map(a=><tr key={a.id} className="border-t border-slate-200">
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
       <td className="p-2 whitespace-nowrap">
        {!demo&&<button className="mr-3 text-blue-800" onClick={()=>enter(a.id)}>Entrar</button>}
        <button className="mr-3 text-blue-800" onClick={()=>{tell('');edit({id:a.id,name:a.name})}}>Cambiar nombre</button>
        <button className={a.active?'text-red-700':'text-emerald-700'} onClick={()=>toggle(a)}>{a.active?'Dar de baja':'Reactivar'}</button>
        {!a.active&&<button className="ml-3 text-red-700" onClick={()=>{tell('');erase({id:a.id,text:''})}}>Eliminar</button>}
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
    {!data.academies.length&&<p className="text-slate-500">Todavía no hay academias.</p>}
   </section>
  </>}
 </div></main>
}
