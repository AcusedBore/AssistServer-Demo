import Modal from './Modal'
import Tabs from './Tabs'
import Categories from './Categories'
import Grants from './AcademyGrants'
import {useState} from 'react'
import {Settings2,Target,MapPin,GraduationCap} from 'lucide-react'
import {academyTheme} from './academyTheme'
import {academy,academyKey,type Place} from './academy'
import {currentRole} from './Actions'
import {rights} from './records'
import {commit} from './cloud'
import {academyFees,academyDistances,distanceRows,type DistanceRow} from './academyParameters'
import './settings.css'
export const manage=()=>rights(currentRole()).toggle
export default function Settings(){
 const [saved,set]=useState(academy)
 const [info,update]=useState(saved)
 const [distances,setDistances]=useState(()=>distanceRows(saved.distances).map(row=>({...row,id:crypto.randomUUID()})))
 function changeDistance(id:string,patch:Partial<DistanceRow>){setDistances(distances.map(row=>row.id===id?{...row,...patch}:row))}
 const owner=rights(currentRole()).finance
 const [draft,edit]=useState<Place>()
 const [message,tell]=useState('')
 const [view,look]=useState<'general'|'deporte'|'lugares'|'becas'>('general')
 const arcum=academyTheme(academy().name)==='arcum'
 const places=saved.places
 function save(next:typeof saved){
  if(!manage())return
  commit(()=>{
   if(JSON.stringify(academy())!==JSON.stringify(saved))throw Error('Hay cambios en otro equipo o pestaña. Recarga antes de guardar.')
   return [[academyKey,JSON.stringify(next)]]
  }).then(()=>{
   if(next.places===places)update(next)
   set(next);edit(undefined);tell('Cambios guardados.')
   setDistances(distanceRows(next.distances).map(row=>({...row,id:crypto.randomUUID()})))
   window.dispatchEvent(new Event('academy'))
  }).catch((error:Error)=>tell('No se pudo guardar. '+error.message))
 }
 function change(p:Place){
  const name=p.name.trim()
  if(!name||places.some(x=>x.id!==p.id&&!x.name.localeCompare(name,'es',{sensitivity:'base'})))
   return tell('Ingresa un nombre de lugar único.')
  const item={...p,name,address:p.address.trim(),id:p.id||crypto.randomUUID()}
  const list=p.id?places.map(x=>x.id===p.id?item:x):[...places,item]
  if(!list.some(x=>x.active))return tell('Mantén al menos un lugar activo para pasar lista.')
  save({...saved,places:list})
 }
 return <main className="directory">
  <div className="heading"><h1>Configuración de academia</h1></div>
  <Tabs label="Partes de la configuración" value={view} options={[['general',arcum?<><Settings2 size={17} aria-hidden="true"/>General</>:'General'],['deporte',arcum?<><Target size={17} aria-hidden="true"/>Deporte</>:'Deporte'],['lugares',arcum?<><MapPin size={17} aria-hidden="true"/>Lugares</>:'Lugares'],['becas',arcum?<><GraduationCap size={17} aria-hidden="true"/>Becas</>:'Becas']] as const} pick={look}/>
  {message&&<p role="status" className="my-3 text-blue-800">{message}</p>}
  {view==='general'&&<section><h2>Información general</h2>
   <form onSubmit={e=>{
    e.preventDefault()
    try{
     const fees=rights(currentRole()).finance?academyFees(info.monthlyFee,info.registrationFee):{monthlyFee:saved.monthlyFee,registrationFee:saved.registrationFee}
     if(info.name.trim())save({...info,...fees,name:info.name.trim(),places,distances:saved.distances})
    }catch(error){tell((error as Error).message)}
   }}>
    <div className="settings-general-fields">
     {([['name','Nombre de la academia','text'],['address','Dirección','text'],['phone','Teléfono','tel'],['email','Correo','email']] as const).map(([k,label,type])=>
      <label key={k}>{label}<input className="block w-full" required={k==='name'} type={type} maxLength={k==='name'?100:160} disabled={k==='name'} title={k==='name'?'El nombre lo cambia el Superadministrador desde el panel general':undefined} value={info[k]} onChange={e=>update({...info,[k]:e.target.value})}/></label>)}
     <label>Mensualidad predeterminada (MXN)<input className="block w-full" disabled={!owner} type="number" min="0" max="1000000" step="0.01" required value={info.monthlyFee} onChange={e=>update({...info,monthlyFee:e.target.value})}/></label>
     <label>Inscripción predeterminada (MXN)<input className="block w-full" disabled={!owner} type="number" min="0" max="1000000" step="0.01" required value={info.registrationFee} onChange={e=>update({...info,registrationFee:e.target.value})}/></label>
    </div>
    <small className="mb-4">Estos importes se proponen al registrar nuevos alumnos. No cambian las cuotas, inscripciones ni pagos ya guardados.</small>
    <button className="primary" disabled={!!draft||!info.name.trim()}>Guardar información</button>
   </form>
  </section>}
  {view==='deporte'&&<div className={'settings-training-grid'+(!owner?' single':'')}>
  <Categories/>
  <section>
   <h2>Distancias de tiro</h2>
   <small>Configura las distancias disponibles en controles y competencias.</small>
   <form onSubmit={e=>{
    e.preventDefault()
    if(!rights(currentRole()).finance)return
    try{save({...saved,distances:academyDistances(distances)})}
    catch(error){tell((error as Error).message)}
   }}>
    <fieldset disabled={!owner} className="my-4">
     <div className="distance-row distance-row-head" aria-hidden="true"><span>Nombre opcional</span><span>Distancia</span><span>Unidad</span><span/></div>
     {distances.map((row,index)=><div key={row.id}>
      <div className="distance-row">
       <input maxLength={30} aria-label={'Nombre de distancia '+(index+1)} placeholder="Ej. Cortas" value={row.label} onChange={e=>changeDistance(row.id,{label:e.target.value})}/>
       <input type="number" min="0.01" max="1000" step="0.01" required={!row.legacy||row.label!==row.legacy} aria-label={'Cantidad de distancia '+(index+1)} placeholder="18" value={row.value} onChange={e=>changeDistance(row.id,{value:e.target.value})}/>
       <select aria-label={'Unidad de distancia '+(index+1)} value={row.unit} onChange={e=>changeDistance(row.id,{unit:e.target.value as 'm'|'yd'})}><option value="m">Metros</option><option value="yd">Yardas</option></select>
       {owner&&<button type="button" className="soft" disabled={distances.length===1} aria-label={'Quitar distancia '+(index+1)} title="Quitar distancia" onClick={()=>setDistances(distances.filter(x=>x.id!==row.id))}>×</button>}
      </div>
      {row.legacy&&!row.value&&<small className="mb-2">Distancia anterior sin medida: puedes conservarla o asignarle una cantidad.</small>}
     </div>)}
     {owner&&<footer><button type="button" className="soft" disabled={distances.length>=50} onClick={()=>setDistances([...distances,{id:crypto.randomUUID(),label:'',value:'',unit:'m'}])}>+ Agregar distancia</button><button className="primary">Guardar distancias</button></footer>}
     <small>Ejemplo: 18 metros o 40 yardas. Puedes agregar un nombre como “Cortas”. Quitar una distancia no altera los eventos ya guardados.</small>
    </fieldset>
    {!owner&&<small>El dueño y el superadministrador pueden modificar estos valores.</small>}
   </form>
  </section>
  </div>}
  {view==='lugares'&&<section>
   <div className="heading"><h2>Lugares de entrenamiento</h2>
    {!draft&&<button className="primary" onClick={()=>{tell('');edit({id:'',name:'',address:'',active:true})}}>+ Agregar lugar</button>}</div>
   <small>Desactivar un lugar conserva las asistencias anteriores. Al cambiar su nombre también se actualiza el historial.</small>
   {draft&&<Modal title={draft.id?'Editar lugar':'Nuevo lugar'} close={()=>{edit(undefined);tell('')}}><form onSubmit={e=>{e.preventDefault();change(draft)}}>
    <input autoFocus required maxLength={50} aria-label="Nombre del lugar" placeholder="Nombre del lugar" value={draft.name} onChange={e=>edit({...draft,name:e.target.value})}/>
    <input maxLength={160} aria-label="Dirección del lugar" placeholder="Dirección (opcional)" value={draft.address} onChange={e=>edit({...draft,address:e.target.value})}/>
    <footer className="actions"><button className="primary">Guardar lugar</button>
    <button className="soft" type="button" onClick={()=>{edit(undefined);tell('')}}>Cancelar</button></footer>
   </form></Modal>}
   {places.map(p=><div className="flex items-center flex-wrap gap-3 border-t border-slate-200 py-4" key={p.id}>
    <div className="flex-1 break-words"><strong>{p.name}</strong><p>{p.address}</p></div>
    <span className={p.active?'text-emerald-700':'text-slate-500'}>{p.active?'Activo':'Inactivo'}</span>
    {!draft&&<><button className="soft" onClick={()=>{tell('');edit(p)}}>Editar</button>
     <button className="soft" onClick={()=>change({...p,active:!p.active})}>{p.active?'Desactivar':'Activar'}</button></>}
   </div>)}
  </section>}
  {view==='becas'&&<Grants/>}
 </main>
}
