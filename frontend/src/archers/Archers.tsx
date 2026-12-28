import {ask,fail} from '../popup'
import {categories,category as division} from '../Categories'
import {currentRole,canEditPeople} from '../Actions'
import {rights} from '../records'
export const canBill=()=>rights(currentRole()).billing
import {Actions,Status} from '../Actions'
import { Fragment,useRef, useState, useEffect } from 'react'
import PaginatedList from '../Pagination'
import {byDivision,sportsDivision} from '../sports/divisions'
import { Plus, ChevronRight, X,Target } from 'lucide-react'
import { modes, age, read, kit, gearFields, type Archer, type Fields } from './model'
import './archers.css'
import {saveArchers} from './remote'
import {netFee} from '../fees'
import {grants,grantOptions,isExempt} from '../grants'
import {academy} from '../academy'
import MedicalFields from '../MedicalFields'
import {medicalInfo} from '../medical'
import PersonSheet from '../PersonSheet'

const full=(x:Fields)=>x.Nombre+' '+x.Apellidos
const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
export default function Archers(){
 const editable=canEditPeople()
 const [list,setList]=useState(read)
 useEffect(()=>{
  const update=()=>setList(read())
  window.addEventListener('storage',update)
  return ()=>window.removeEventListener('storage',update)
 },[])
 const [editing,edit]=useState<Archer>()
 const [viewing,view]=useState<Archer>()
 const [query,search]=useState('')
 const ranges=categories()
 const divisions=[...(ranges[0].min||list.some(a=>!a.info.Nacimiento)?['Sin categoría']:[]),...ranges.map(c=>c.name)]
 const [mode,setMode]=useState('')
 const [filter,filterBy]=useState('')
 const [message,setMessage]=useState('')
 const [next,project]=useState(false)
 const year=new Date().getFullYear(), target=year+Number(next)
 const cat=(a:Archer,y=target)=>sportsDivision(a.info,y,ranges)
 const [inactive,setInactive]=useState(false)
 const visible=list.filter(p=>!!p.inactive===inactive)
 const shown=byDivision(visible.filter(a=>normalize(full(a.info)).includes(normalize(query))&&(!mode||(a.kits[a.primary]?.mode||a.info.Modalidad||modes[0])===mode)&&(!filter||cat(a)===filter)),target,ranges)
 async function save(a:Archer){
  if(!editable)return
  let duplicated=false
  try{duplicated=await saveArchers([a],list)}
  catch(error){return void fail((error as Error).message)}
  setInactive(!!a.inactive);setList(read());edit(undefined);search('');filterBy('');setMode('');setMessage(full(a.info)+' · Guardado'+(duplicated?' · Revisa: ya había otro arquero con el mismo nombre y fecha de nacimiento':''))
 }
 const families=!canBill()?[]:[...new Set(list.map(a=>a.info.Familia).filter(Boolean))]
 return <main id="arqueros" className="directory">
  <div className="heading"><h1>Arqueros</h1>
  {editable&&<div className="flex flex-wrap gap-2"><a className="soft" href="#importar">Importar Excel</a>
  <button className="primary" onClick={()=>edit(newArcher())}><Plus size={18}/>Agregar arquero</button></div>}</div>
  {!editable&&<small>Consulta las fichas personales, deportivas y médicas. Tu perfil no permite modificar arqueros.</small>}
  
  {message&&<p role="status">{message}</p>}
  <section aria-label="Arqueros por categoría">
   <div className="heading"><h2><Target/>Arqueros por categoría</h2><span>{visible.length} {inactive?'inactivos':'activos'} · {target}</span></div>
   <div className="counts">
    <button type="button" aria-pressed={!filter} onClick={()=>filterBy('')}><span>Todas las categorías</span><small>{target}</small><b>{visible.length}</b><small>{inactive?'Arqueros inactivos':'Arqueros activos'}</small></button>
    {divisions.map(d=><button type="button" key={d} aria-pressed={filter===d} onClick={()=>filterBy(filter===d?'':d)}>
     {d}<small>{target}</small><b>{visible.filter(a=>cat(a)===d).length}</b><small>{target+1} · {visible.filter(a=>cat(a,target+1)===d).length}</small>
    </button>)}
   </div>
   <small>Selecciona una categoría para filtrar la lista. Pulsa de nuevo para quitar el filtro. Los totales corresponden a los arqueros {inactive?'inactivos':'activos'} de la academia.</small>
  </section>
  <section>
   <div className="filters"><Status inactive={inactive} set={setInactive}/>
    <input type="search" placeholder="Buscar por nombre o apellidos" aria-label="Buscar arquero" value={query} onChange={e=>search(e.target.value)}/>
    <select aria-label="Modalidad" value={mode} onChange={e=>setMode(e.target.value)}><option value="">Todas las modalidades</option>{modes.map(m=><option key={m}>{m}</option>)}</select>
    <select aria-label="División" value={filter} onChange={e=>filterBy(e.target.value)}><option value="">Todas las divisiones</option>{divisions.map(d=><option key={d}>{d}</option>)}</select>
    
    <select aria-label="Año de división" value={target} onChange={e=>project(+e.target.value!==year)}><option>{year}</option><option>{year+1}</option></select>
   </div>
   {filter&&<button className="soft" onClick={()=>filterBy('')}>{filter} ×</button>}
   <PaginatedList items={shown} resetKey={JSON.stringify([query,mode,filter,target,inactive])} label="Arqueros">{page=>page.map((a,index)=><Fragment key={a.id}>
    {(index===0||cat(page[index-1])!==cat(a))&&<div className="archer-category-heading"><h3>{cat(a)}</h3><span>{shown.filter(p=>cat(p)===cat(a)).length} alumnos · {target}</span></div>}
    <div className="flex flex-wrap items-center gap-3 border-b border-slate-100"><button type="button" style={{flex:"1 1 220px"}} className="person" aria-label={'Ver ficha de '+full(a.info)} onClick={()=>view(structuredClone(a))}>
    <span><strong>{full(a.info)}</strong><small>{(a.kits[a.primary]?.mode||a.info.Modalidad||modes[0])} · {a.info.Perfil}</small></span>
    <span>{cat(a)}<small>{a.info.Nacimiento?age(a.info.Nacimiento,new Date())+' años':'Sin fecha'}</small></span><ChevronRight size={18}/></button><Actions group="archers" item={a} label={full(a.info)} done={()=>{setList(read());setMessage("Directorio actualizado")}}/></div></Fragment>)}</PaginatedList>
   {!shown.length&&<p className="empty">{list.length?'No hay coincidencias.':'Aún no hay arqueros. Usa “Agregar arquero” para registrar el primero.'}</p>}
  </section>
  {editable&&editing&&<Editor initial={editing} close={()=>edit(undefined)} save={save} families={families}/>}
  {viewing&&<PersonSheet person={viewing} kind="Arquero" close={()=>view(undefined)} onEdit={editable?()=>{
   const current=read().find(a=>a.id===viewing.id)
   if(!current){view(undefined);fail('El arquero ya no está disponible. Actualiza el directorio.');return}
   view(undefined);edit(structuredClone(current))
  }:undefined}/>}
 </main>
}

export function newArcher():Archer{
 return {id:crypto.randomUUID(),info:{Perfil:'Regular',...(canBill()?{Mensualidad:academy().monthlyFee,Inscripción:academy().registrationFee,Beca:'Sin beca'}:{})},kits:[kit()],primary:0}
}

export function Editor({initial,close,save,families}:{initial:Archer,close:()=>void,save:(a:Archer)=>void,families:string[]}){
 const dialog=useRef<HTMLDialogElement>(null)
 const [a,set]=useState(()=>structuredClone(initial))
 const originals=useRef(a.kits.slice())
 const [idx,choose]=useState(a.primary)
 const [dirty,touch]=useState(false)
 const x=a.info,k=a.kits[idx],today=new Date(),year=today.getFullYear()
 const minor=x.Nacimiento&&age(x.Nacimiento,today)<18
 const billing=canBill()
 const granted=!!x.Beca&&x.Beca!=='Sin beca'
 const free=billing&&isExempt(grants().items,x.Beca)
 useEffect(()=>{dialog.current?.showModal()},[])
 function update(){touch(true);set({...a})}
 async function cancel(){if(!dirty||await ask('¿Descartar los cambios sin guardar?'))close()}
 function field(label:string,options:string[]|string='text',key=label,obj=x,required=false,max?:number|string){
  const props={required,value:obj[key]||'',onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement>)=>{
    obj[key]=e.target.value;update()
  }}
  return <label key={key}>{label}{required?' *':''}
   {Array.isArray(options)?<select {...props}>{options.map(v=><option key={v} value={v}>{v||'Selecciona'}</option>)}</select>:
    options==='area'?<textarea {...props} rows={2}/>:<input {...props} type={options} min={options==='number'?0:undefined} max={max}
      list={key==='Familia'?'families':undefined} step={['Mensualidad','Inscripción'].includes(key)?'0.01':undefined} pattern={required&&options==='text'?'.*\\S.*':undefined}/>}
  </label>
 }
 function submit(){
  x.Nombre=x.Nombre.trim();x.Apellidos=x.Apellidos.trim()
  if(!x.Nombre||!x.Apellidos)return void fail('Escribe nombre y apellidos.')
  if(billing&&x.Familia)x.Familia=families.find(n=>normalize(n)===normalize(x.Familia))||x.Familia.trim()
  const result=structuredClone(a)
  if(!minor)for(const key in result.info)if(/^(Padre|Madre) · /.test(key))delete result.info[key]
  if(!granted)delete result.info.BecaDescuento
  else if(free)result.info.BecaDescuento='100'
  result.kits.forEach((item,i)=>{
    const old=initial.kits[originals.current.indexOf(a.kits[i])]
    if(old&&(old.mode!==item.mode||old.name!==item.name||JSON.stringify(old.data)!==JSON.stringify(item.data))&&initial.info.Nombre){
      item.history.unshift({date:new Date().toLocaleString('es-MX'),mode:old.mode,name:old.name,data:old.data})
    }
  })
  if(!billing){
    for(const key of ['Inscripción','Mensualidad','Beca','BecaDescuento','Familia','Semana','Mes','Padre · Responsable de mensualidades','Madre · Responsable de mensualidades']){
      if(key in initial.info)result.info[key]=initial.info[key]
      else delete result.info[key]
    }
  }
  try{save({...result,info:medicalInfo(result.info)})}
  catch(error){fail((error as Error).message)}
 }
 return <dialog className="editor" ref={dialog} onCancel={e=>{e.preventDefault();cancel()}}>
  <form autoComplete="off" onSubmit={e=>{e.preventDefault();submit()}}>
   <div className="heading top"><h2>{initial.info.Nombre?full(initial.info):'Agregar arquero'}</h2><button aria-label="Cerrar" type="button" onClick={cancel}><X/></button></div>
   <div className="body">
    <small>Los campos con * son obligatorios.</small>
    <h3>Información general</h3>
    <div className="inputs">{field('Nombre','text','Nombre',x,true)}{field('Apellidos','text','Apellidos',x,true)}
     {field('Fecha de nacimiento','date','Nacimiento',x,true,today.toLocaleDateString('sv-SE'))}
     {field('Género',['','Masculino','Femenino'])}
    </div>
    {x.Nacimiento&&<p role="status">{age(x.Nacimiento,today)} años · {year} · {division(x.Nacimiento,year)} · {year+1} · {division(x.Nacimiento,year+1)}</p>}
    <div className="inputs">{field('Celular','tel')}{field('Correo','email')}{field('Domicilio')}{field('Contacto de emergencia')}{field('Teléfono de emergencia','tel')}{field('Observaciones','area')}</div>
    <MedicalFields info={x} change={(key,value)=>{x[key]=value;update()}}/>
    {minor&&['Padre','Madre'].map(parent=><details key={parent} open={parent==='Padre'}><summary>{parent}</summary><div className="inputs">
     {['Nombre','Apellidos','Celular','Correo','Domicilio',...(billing?['Responsable de mensualidades']:[])].map(l=>field(l,l==='Correo'?'email':l==='Celular'?'tel':l.startsWith('Responsable')?['','Sí','No']:'text',parent+' · '+l))}
     <button type="button" className="soft" onClick={()=>{x['Contacto de emergencia']=[x[parent+' · Nombre'],x[parent+' · Apellidos']].join(' ').trim();x['Teléfono de emergencia']=x[parent+' · Celular']||'';update()}}>Copiar a contacto de emergencia</button>
    </div></details>)}
    {billing&&<details><summary>Inscripción, mensualidad y becas</summary>
     <div className="inputs">
      {field('Inscripción (MXN)','number','Inscripción')}
      <label>Beca<select value={x.Beca||'Sin beca'} onChange={e=>{
       x.Beca=e.target.value
       x.BecaDescuento=isExempt(grants().items,x.Beca)?'100':'0'
       if(!Number(x.Mensualidad))x.Mensualidad=academy().monthlyFee
       update()
      }}>{grantOptions(grants().items,x.Beca).map(g=><option key={g}>{g}</option>)}</select></label>
      {granted&&!free&&field('Descuento de la beca (%)','number','BecaDescuento',x,false,100)}
      {field(granted?'Mensualidad sin beca (MXN)':'Mensualidad (MXN)','number','Mensualidad',x,true)}
      {free?<p role="status">Mensualidad exenta · $0 MXN</p>:granted&&Number(x.BecaDescuento)>0&&<p role="status">Con beca paga ${netFee(x)||0} MXN</p>}
      {field('Días por semana','number','Semana',x,false,7)}{field('Días al mes','number','Mes',x,false,31)}
      {field('Grupo familiar','text','Familia')}<datalist id="families">{families.map(n=><option key={n} value={n}/>)}</datalist>
     </div>
     <small>Escribe un grupo nuevo o elige uno existente. Deja los días vacíos si no hay límite.</small>
    </details>}
    {Object.keys(x).some(key=>key.startsWith('Extra · '))&&<details><summary>Datos importados</summary>
     <div className="inputs">{Object.keys(x).filter(key=>key.startsWith('Extra · ')).map(key=>field(key.slice(8),'text',key))}</div>
    </details>}
    <h3>Información deportiva</h3>
    <div className="inputs">
     <label>Modalidad principal<select value={(a.kits[a.primary]?.mode||a.info.Modalidad||modes[0])} onChange={e=>{choose(a.primary);if(a.kits.length)a.kits[a.primary].mode=e.target.value;else x.Modalidad=e.target.value;update()}}>{modes.map(m=><option key={m}>{m}</option>)}</select></label>
     {field('Perfil',['Regular','Alto rendimiento'])}{field('Antigüedad (años)','number')}
    </div>
    <details><summary>Equipo</summary>
     <div className="filters">{a.kits.map((item,i)=><button type="button" key={i} className={idx===i?'primary':'soft'} onClick={()=>choose(i)}>{i===a.primary?'★ ':''}{item.mode} · {i+1}</button>)}
     <button type="button" className="soft" onClick={()=>{choose(a.kits.length);a.kits.push(kit(k?.mode||x.Modalidad||modes[0]));update()}}>+ Agregar equipo</button></div>
     {k?<><button type="button" className="soft" onClick={async()=>{
       if(!await ask('¿Quitar este equipo y su historial al guardar la ficha? Los resultados se conservarán.'))return
       x.Modalidad=a.kits[a.primary].mode
       a.kits.splice(idx,1)
       if(idx===a.primary)a.primary=0
       else if(idx<a.primary)a.primary--
       choose(a.primary);update()
     }}>Quitar equipo</button>
     <div className="inputs">
     <label>Modalidad del equipo<select value={k.mode} onChange={e=>{k.mode=e.target.value;update()}}>{modes.map(m=><option key={m}>{m}</option>)}</select></label>
     </div>
     {idx!==a.primary&&<button className="soft" type="button" onClick={()=>{a.primary=idx;update()}}>Hacer principal</button>}
     {Object.entries(gearFields(k.mode,Number(k.data['Laterales · Cantidad']))).map(([part,keys])=>
      <details key={part} open={part.startsWith('Lateral')}><summary>{part==='Disparador'?'Soltador':part}</summary><div className="inputs">
       {keys.split('|').map(key=>field(key,part==='Laterales'?['','1','2']:key==='Lateralidad'?['','Diestro','Zurdo']:key==='Observaciones'?'area':'text',part+' · '+key,k.data))}
      </div></details>)}
     <details><summary>Historial de equipo</summary>
      {k.history.map((v,j)=><details key={j}><summary>{v.date} · {v.mode}</summary>{Object.entries(v.data).filter(([,val])=>val).map(([label,val])=><p key={label}>{label.replace(/^Disparador · /,'Soltador · ')} · {val}</p>)}</details>)}
      {!k.history.length&&<small>Los cambios guardados aparecerán aquí.</small>}
     </details></>:<small>Sin equipo registrado.</small>}
    </details>
   </div>
   <footer><button className="soft" type="button" onClick={cancel}>Cancelar</button><button className="primary">Guardar arquero</button></footer>
  </form>
 </dialog>
}
