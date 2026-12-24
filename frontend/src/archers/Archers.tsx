import { useRef, useState, useEffect } from 'react'
import { Plus, Target, ChevronRight, X } from 'lucide-react'
import { modes, divisions, division, age, read, storage, kit, gearFields, type Archer, type Fields } from './model'
import './archers.css'

const grants=['Sin beca','Medallista','Alto rendimiento','Discapacidad','Alto rendimiento con pago']
const full=(x:Fields)=>x.Nombre+' '+x.Apellidos
const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
const notice='Demo sin inicio de sesión. Usa solo datos de prueba. Se guardan únicamente en este navegador.'
export default function Archers(){
 const [list,setList]=useState(read)
 const [editing,edit]=useState<Archer>()
 const [query,search]=useState('')
 const [limit,setLimit]=useState(30)
 const [mode,setMode]=useState('')
 const [filter,filterBy]=useState('')
 const [message,setMessage]=useState('')
 const [next,project]=useState(false)
 const year=new Date().getFullYear(), target=year+Number(next)
 const cat=(a:Archer,y=target)=>division(a.info.Nacimiento,y,limit)
 const shown=list.filter(a=>normalize(full(a.info)).includes(normalize(query))&&(!mode||a.kits[a.primary].mode===mode)&&(!filter||cat(a)===filter))
 function save(a:Archer){
  const result=[a,...list.filter(p=>p.id!==a.id)]
  try{
   if(JSON.stringify(read())!==JSON.stringify(list))return alert('Otra pestaña cambió el directorio. Recarga antes de guardar.')
   localStorage.setItem(storage,JSON.stringify(result))
  }catch{return alert('No se pudo guardar. Revisa el espacio disponible y los permisos del navegador.')}
  setList(result);edit(undefined);search('');filterBy('');setMode('');setMessage(full(a.info)+' · Guardado en este navegador')
 }
 const families=[...new Set(list.map(a=>a.info.Familia).filter(Boolean))]
 return <main id="arqueros" className="directory">
  <div className="heading"><h1>Arqueros · {list.length}</h1>
  <button className="primary" onClick={()=>edit({id:crypto.randomUUID(),info:{Perfil:'Regular',Mensualidad:'1200',Beca:grants[0]},kits:[kit()],primary:0})}><Plus size={18}/>Agregar arquero</button></div>
  <small>{notice}</small>
  {message&&<p role="status">{message}</p>}
  <section>
   <div className="heading"><h2><Target/>Alumnos por división</h2>
   <select aria-label="Reglamento" value={limit} onChange={e=>setLimit(+e.target.value)}><option value="30">México · Máster 30+</option><option value="50">Internacional · Máster 50+</option></select></div>
   <div className="counts">{divisions.map(d=><button key={d} aria-pressed={filter===d} onClick={()=>filterBy(filter===d?'':d)}>
    {d}<b>{list.filter(a=>cat(a,year)===d).length}</b><small>{year+1} · {list.filter(a=>cat(a,year+1)===d).length}</small>
   </button>)}</div>
   <small>El número grande corresponde a {year}. Selecciona una división para filtrar la lista. Sub 24 incluye Olimpiada Nacional.</small>
  </section>
  <section>
   <div className="filters">
    <input type="search" placeholder="Buscar por nombre o apellidos" aria-label="Buscar arquero" value={query} onChange={e=>search(e.target.value)}/>
    <select aria-label="Modalidad" value={mode} onChange={e=>setMode(e.target.value)}><option value="">Todas las modalidades</option>{modes.map(m=><option key={m}>{m}</option>)}</select>
    <select aria-label="Año de división" value={target} onChange={e=>project(+e.target.value!==year)}><option>{year}</option><option>{year+1}</option></select>
   </div>
   {filter&&<button className="soft" onClick={()=>filterBy('')}>{filter} ×</button>}
   {shown.map(a=><button className="person" key={a.id} onClick={()=>edit(structuredClone(a))}>
    <span><strong>{full(a.info)}</strong><small>{a.kits[a.primary].mode} · {a.info.Perfil}</small></span>
    <span>{cat(a)}<small>{age(a.info.Nacimiento,new Date())} años</small></span><ChevronRight size={18}/>
   </button>)}
   {!shown.length&&<p className="empty">{list.length?'No hay coincidencias.':'Aún no hay arqueros. Usa “Agregar arquero” para registrar el primero.'}</p>}
  </section>
  {editing&&<Editor initial={editing} close={()=>edit(undefined)} save={save} families={families}/>}
 </main>
}

function Editor({initial,close,save,families}:{initial:Archer,close:()=>void,save:(a:Archer)=>void,families:string[]}){
 const dialog=useRef<HTMLDialogElement>(null)
 const [a,set]=useState(()=>structuredClone(initial))
 const [idx,choose]=useState(a.primary)
 const [dirty,touch]=useState(false)
 const x=a.info,k=a.kits[idx],today=new Date(),year=today.getFullYear()
 const minor=x.Nacimiento&&age(x.Nacimiento,today)<18
 const free=grants.slice(1,4).includes(x.Beca)
 useEffect(()=>{dialog.current?.showModal()},[])
 function update(){touch(true);set({...a})}
 function cancel(){if(!dirty||confirm('¿Descartar los cambios sin guardar?'))close()}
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
  if(!x.Nombre||!x.Apellidos)return alert('Escribe nombre y apellidos.')
  if(x.Familia)x.Familia=families.find(n=>normalize(n)===normalize(x.Familia))||x.Familia.trim()
  const result=structuredClone(a)
  if(!minor)for(const key in result.info)if(/^(Padre|Madre) · /.test(key))delete result.info[key]
  if(free)result.info.Mensualidad='0'
  result.kits.forEach((item,i)=>{
    const old=initial.kits[i]
    if(old&&(old.mode!==item.mode||old.name!==item.name||JSON.stringify(old.data)!==JSON.stringify(item.data))&&initial.info.Nombre){
      item.history.unshift({date:new Date().toLocaleString('es-MX'),mode:old.mode,name:old.name,data:old.data})
    }
  })
  save(result)
 }
 return <dialog className="editor" ref={dialog} onCancel={e=>{e.preventDefault();cancel()}}>
  <form autoComplete="off" onSubmit={e=>{e.preventDefault();submit()}}>
   <div className="heading top"><h2>{initial.info.Nombre?full(initial.info):'Agregar arquero'}</h2><button aria-label="Cerrar" type="button" onClick={cancel}><X/></button></div>
   <div className="body">
    <small>{notice} Los campos con * son obligatorios.</small>
    <h3>Información general</h3>
    <div className="inputs">{field('Nombre','text','Nombre',x,true)}{field('Apellidos','text','Apellidos',x,true)}
     {field('Fecha de nacimiento','date','Nacimiento',x,true,today.toLocaleDateString('sv-SE'))}
     {field('Género',['','Femenino','Masculino','Otro','Prefiero no indicar'])}
    </div>
    {x.Nacimiento&&<p role="status">{age(x.Nacimiento,today)} años · México {division(x.Nacimiento,year)} · Internacional {division(x.Nacimiento,year,50)} · México {year+1} · {division(x.Nacimiento,year+1)}</p>}
    <div className="inputs">{field('Celular','tel')}{field('Correo','email')}{field('Domicilio')}{field('Contacto de emergencia')}{field('Teléfono de emergencia','tel')}{field('Observaciones','area')}</div>
    {minor&&['Padre','Madre'].map(parent=><details key={parent} open={parent==='Padre'}><summary>{parent}</summary><div className="inputs">
     {['Nombre','Apellidos','Celular','Correo','Domicilio','Responsable de mensualidades'].map(l=>field(l,l==='Correo'?'email':l==='Celular'?'tel':l.startsWith('Responsable')?['','Sí','No']:'text',parent+' · '+l))}
     <button type="button" className="soft" onClick={()=>{x['Contacto de emergencia']=[x[parent+' · Nombre'],x[parent+' · Apellidos']].join(' ').trim();x['Teléfono de emergencia']=x[parent+' · Celular']||'';update()}}>Copiar a contacto de emergencia</button>
    </div></details>)}
    <h3>Información deportiva</h3>
    <div className="inputs">
     <label>Modalidad principal<select value={a.kits[a.primary].mode} onChange={e=>{choose(a.primary);a.kits[a.primary].mode=e.target.value;update()}}>{modes.map(m=><option key={m}>{m}</option>)}</select></label>
     {field('Perfil',['Regular','Alto rendimiento'])}{field('Antigüedad (años)','number')}{field('Meses adicionales','number','Meses',x,false,11)}{field('Observaciones deportivas','area')}
    </div>
    <details><summary>Equipo · {a.kits.length}</summary>
     <div className="filters">{a.kits.map((item,i)=><button type="button" key={i} className={idx===i?'primary':'soft'} onClick={()=>choose(i)}>{i===a.primary?'★ ':''}{item.name||item.mode} · {i+1}</button>)}
     <button type="button" className="soft" onClick={()=>{choose(a.kits.length);a.kits.push(kit(k.mode));update()}}>+ Agregar equipo</button></div>
     <div className="inputs">
     <label>Nombre del equipo<input value={k.name} onChange={e=>{k.name=e.target.value;update()}}/></label>
     <label>Modalidad del equipo<select value={k.mode} onChange={e=>{k.mode=e.target.value;update()}}>{modes.map(m=><option key={m}>{m}</option>)}</select></label>
     </div>
     {idx!==a.primary&&<button className="soft" type="button" onClick={()=>{a.primary=idx;update()}}>Hacer principal</button>}
     {Object.entries(gearFields(k.mode,Number(k.data['Laterales · Cantidad']))).map(([part,keys])=>
      <details key={part} open={part.startsWith('Lateral')}><summary>{part}</summary><div className="inputs">
       {keys.split('|').map(key=>field(key,part==='Laterales'?['','1','2']:key==='Lateralidad'?['','Diestro','Zurdo']:key==='Observaciones'?'area':'text',part+' · '+key,k.data))}
      </div></details>)}
     <details><summary>Historial de equipo · {k.history.length}</summary>
      {k.history.map((v,j)=><details key={j}><summary>{v.date} · {v.name||v.mode}</summary>{Object.entries(v.data).filter(([,val])=>val).map(([label,val])=><p key={label}>{label} · {val}</p>)}</details>)}
      {!k.history.length&&<small>Los cambios guardados aparecerán aquí.</small>}
     </details>
    </details>
    <details><summary>Inscripción, mensualidad y becas</summary>
     <div className="inputs">
      {field('Inscripción (MXN)','number','Inscripción')}
      {field('Beca',grants)}
      {free?<p role="status">Mensualidad exenta · $0 MXN</p>:field('Mensualidad (MXN)','number','Mensualidad',x,true)}
      {field('Días por semana','number','Semana',x,false,7)}{field('Días al mes','number','Mes',x,false,31)}
      {field('Grupo familiar','text','Familia')}<datalist id="families">{families.map(n=><option key={n} value={n}/>)}</datalist>
     </div>
     <small>Escribe un grupo nuevo o elige uno existente. Deja los días vacíos si no hay límite.</small>
    </details>
   </div>
   <footer><button className="soft" type="button" onClick={cancel}>Cancelar</button><button className="primary">Guardar arquero</button></footer>
  </form>
 </dialog>
}
