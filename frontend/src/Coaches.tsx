import {ask,fail} from './popup'
import DateField from './DateField'
import {academy} from './academy'
import {base} from './scope.ts'
import {commit} from './cloud'
import {store} from './memory'
import {Actions,Status} from './Actions'
import { useEffect, useRef, useState } from 'react'
import { ChevronRight, Plus, X } from 'lucide-react'
import { age, type Fields } from './archers/model'
import { dateKey } from './attendance'
import './archers/archers.css'
import MedicalFields from './MedicalFields'
import {medicalInfo} from './medical'
import PersonSheet from './PersonSheet'
import PaginatedList from './Pagination'

type Coach = {inactive?:boolean,id:string, info:Fields}
const key=base+'coaches.v1'
const name=({info}:Coach)=>info.Nombre+' '+info.Apellidos
const clean=(s:string)=>s.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()

export function readCoaches():Coach[]{
  const data=JSON.parse(store.getItem(key)??'[]')
  if(!Array.isArray(data)||data.some(c=>!c?.id||!c.info?.Nombre||!c.info?.Apellidos))throw Error()
  return data
}

export default function Coaches(){
  const [draft,edit]=useState<Coach>()
  const [viewing,view]=useState<Coach>()
  const [query,search]=useState('')
  const [status,tell]=useState('')
  const [,refresh]=useState(0)
  const list=readCoaches()
  const [inactive,setInactive]=useState(false)
 const visible=list.filter(p=>!!p.inactive===inactive)
 const shown=visible.filter(c=>clean([name(c),c.info.Celular,c.info.Correo].join(' ')).includes(clean(query)))
    .sort((a,b)=>name(a).localeCompare(name(b),'es'))

  function save(info:Fields){
    if(!draft)return
    const item={...draft,info}
    commit(()=>{
      const current=readCoaches()
      if(JSON.stringify(current.find(c=>c.id===draft.id))!==JSON.stringify(draft.info.Nombre?draft:undefined))
        throw Error('Esta ficha cambió en otro equipo o pestaña. Ciérrala y vuelve a abrirla.')
      return [[key,JSON.stringify([...current.filter(c=>c.id!==item.id),item])]]
    }).then(()=>{
      setInactive(!!item.inactive);search('')
      tell(name(item)+' · Ficha guardada')
      edit(undefined)
    }).catch((error:Error)=>fail('No se pudo guardar. '+error.message))
  }
  return <main className="directory" id="entrenadores">
    <div className="heading"><h1>Entrenadores</h1>
      <button className="primary" onClick={()=>edit({id:crypto.randomUUID(),info:{}})}><Plus size={18}/>Agregar entrenador</button>
    </div>
    <small>{academy().name} · Registrar una ficha no crea una cuenta de acceso.</small>
    {status&&<p role="status">{status}</p>}
    <section>
      <div className="filters"><Status inactive={inactive} set={setInactive}/><input type="search" aria-label="Buscar entrenador" placeholder="Buscar por nombre, celular o correo" value={query} onChange={e=>search(e.target.value)}/></div>
      <PaginatedList items={shown} resetKey={JSON.stringify([query,inactive])} label="Entrenadores">{page=>page.map(c=><div className="flex flex-wrap items-center gap-3 border-b border-slate-100" key={c.id}><button type="button" style={{flex:"1 1 220px"}} className="person" aria-label={'Ver ficha de '+name(c)} onClick={()=>view(structuredClone(c))}>
        <span><strong>{name(c)}</strong><small>{[c.info.Celular,c.info.Correo].filter(Boolean).join(' · ')}</small></span>
        <ChevronRight size={18}/></button><Actions group="coaches" item={c} label={name(c)} done={()=>{tell("Directorio actualizado");refresh(n=>n+1)}}/></div>)}</PaginatedList>
      {!shown.length&&<p className="empty">{list.length?'No hay coincidencias.':'Aún no hay entrenadores registrados.'}</p>}
    </section>
    {draft&&<CoachForm initial={draft} close={()=>edit(undefined)} save={save}/>}
    {viewing&&<PersonSheet person={viewing} kind="Entrenador" close={()=>view(undefined)} onEdit={()=>{
      const current=readCoaches().find(c=>c.id===viewing.id)
      if(!current){view(undefined);fail('El entrenador ya no está disponible. Actualiza el directorio.');return}
      view(undefined);edit(structuredClone(current))
    }}/>}
  </main>
}

function CoachForm({initial,close,save}:{initial:Coach,close:()=>void,save:(info:Fields)=>void}){
  const dialog=useRef<HTMLDialogElement>(null)
  const [birth,setBirth]=useState(initial.info.Nacimiento||'')
  const [medical,setMedical]=useState(()=>({...initial.info}))
  const dirty=useRef(false)
  useEffect(()=>{dialog.current?.showModal()},[])
  async function cancel(){if(!dirty.current||await ask('¿Descartar los cambios sin guardar?'))close()}
  function input(label:string,type='text',required=false){
    return <label>{label}{required?' *':''}<input type={type} name={label} defaultValue={initial.info[label]}
      required={required} pattern={required?'.*\\S.*':undefined}/></label>
  }
  return <dialog ref={dialog} className="editor" aria-labelledby="coach-title" onCancel={e=>{e.preventDefault();cancel()}}>
    <form autoComplete="off" onChange={()=>dirty.current=true} onSubmit={e=>{
      e.preventDefault()
      const info:Fields={...initial.info,...medical}
      new FormData(e.currentTarget).forEach((v,k)=>info[k]=String(v).trim())
      if(!info.Nombre||!info.Apellidos)return void fail('Completa nombre y apellidos.')
      try{save(medicalInfo(info))}catch(error){fail((error as Error).message)}
    }}>
      <div className="heading top"><h2 id="coach-title">{initial.info.Nombre?'Editar entrenador':'Agregar entrenador'}</h2>
        <button type="button" aria-label="Cerrar" onClick={cancel}><X/></button>
      </div>
      <div className="body">
        <small>Academia {academy().name} · Los campos con * son obligatorios.</small>
        <h3>Información general</h3>
        <div className="inputs">
          {input('Nombre','text',true)}{input('Apellidos','text',true)}
          <label>Fecha de nacimiento<DateField name="Nacimiento" value={birth} max={dateKey(new Date())}
            onChange={e=>setBirth(e.target.value)}/>{birth&&<small>{age(birth,new Date())} años</small>}</label>
          <label>Género<select name="Género" defaultValue={initial.info.Género||''}>
            <option value="">Selecciona</option><option>Masculino</option><option>Femenino</option>
          </select></label>
          {input('Celular','tel')}{input('Correo','email')}
          {input('Domicilio')}
        </div>
        <h3>Contacto de emergencia</h3>
        <div className="inputs">{input('Nombre del contacto')}{input('Teléfono de emergencia','tel')}
          <label className="col-span-full">Observaciones<textarea name="Observaciones" rows={3} defaultValue={initial.info.Observaciones}/></label>
        </div>
        <MedicalFields info={medical} change={(key,value)=>{dirty.current=true;setMedical({...medical,[key]:value})}}/>
      </div>
      <footer><button className="soft" type="button" onClick={cancel}>Cancelar</button>
        <button className="primary">Guardar entrenador</button></footer>
    </form>
  </dialog>
}
