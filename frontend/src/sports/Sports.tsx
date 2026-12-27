import {ask,fail} from '../popup'
import {academy} from '../academy'
import {Actions,canVisit} from '../Actions'
import { useState } from 'react'
import { Plus } from 'lucide-react'
import { read, modes, type Archer } from '../archers/model'
import { readCoaches } from '../Coaches'
import { dateKey } from '../attendance'
import { commit } from '../cloud'
import { applyScores, distances, key, meets, scored, valid, type Meet, type Result } from './model'
import Evaluations from './Evaluations'
import './sports.css'

const name=(a:Archer)=>a.info.Nombre+' '+a.info.Apellidos
const options=(values:string[])=>values.map(x=><option key={x}>{x}</option>)
export default function Sports({page}:{page:string}){
 const [,refresh]=useState(0)
 const [capture,openScores]=useState<Meet>()
 const [draft,edit]=useState<Meet>()
 const [note,tell]=useState('')
 const list=read().sort((a,b)=>name(a).localeCompare(name(b),'es'))
 const kind=page==='controles'?'Control':'Competencia'
 const manage=canVisit('arqueros')
 const data=meets()
 if(page==='evaluaciones')return <Evaluations list={list} data={data}/>
 const items=data.filter(e=>e.kind===kind).sort((a,b)=>(b.day+b.time).localeCompare(a.day+a.time))
 function save(item:Meet){
  if(!manage&&!capture)return
  commit(()=>{
   if(item.rows.some(r=>!read().some(a=>a.id===r.id))||(item.coach&&!readCoaches().some(c=>c.id===item.coach)))throw Error('El directorio cambió. Revisa la convocatoria.')
   const current=meets()
   if(JSON.stringify(current.find(m=>m.id===item.id))!==JSON.stringify(capture??(draft?.title?draft:undefined)))throw Error('Hay cambios en otro equipo o pestaña. Actualiza la lista antes de guardar.')
   return [[key,JSON.stringify([item,...current.filter(e=>e.id!==item.id)])]]
  }).then(()=>{openScores(undefined);edit(undefined);tell(item.title+' · Guardado')})
   .catch((error:Error)=>fail('No se pudo guardar. '+error.message))
 }
 return <main className="directory sports" id={page}>
  {capture?<Scores initial={capture} list={list} save={save} close={()=>openScores(undefined)}/>:draft?<Editor initial={draft} list={list.filter(a=>!a.inactive||draft.rows.some(r=>r.id===a.id))} save={save} close={()=>edit(undefined)}/>:<>
   <div className="heading"><h1>{kind==='Control'?'Controles':'Competencias'}</h1>
    {manage&&<button className="primary" onClick={()=>edit({id:crypto.randomUUID(),title:'',day:dateKey(new Date()),kind,site:academy().places.find(p=>p.active)?.name||'',time:'',coach:'',rows:[]})}>
     <Plus size={18}/>{kind==='Control'?'Nuevo control':'Nueva competencia'}</button>}
   </div>
   <small>Usa Capturar resultados para registrar puntos sin modificar el evento.</small>
   {note&&<p role="status">{note}</p>}
   <section>
    {items.map(e=><div key={e.id} className="person flex-wrap">
      <span><strong>{e.title}</strong><small>{e.day.split('-').reverse().join('/')} {e.time} · {e.site}</small>
       <small>{e.rows.length} convocados · {e.rows.filter(scored).length} resultados</small></span>
      <div className="flex flex-wrap gap-2"><button className="primary" disabled={!e.rows.length} onClick={()=>openScores(e)}>Capturar resultados</button>{manage&&<><button className="soft" onClick={()=>edit(e)}>Editar {kind.toLowerCase()}</button><Actions group="meets" item={e} label={e.title+' · '+e.day} done={()=>{refresh(n=>n+1);tell('Evento eliminado')}}/></>}</div></div>)}
    {!items.length&&<p className="empty">Sin registros por ahora.</p>}
   </section>
   <a className="soft mt-4" href="#evaluaciones">Ver evaluaciones →</a>
  </>}
 </main>
}

function Editor({initial,list,save,close}:{initial:Meet,list:Archer[],save:(e:Meet)=>void,close:()=>void}){
 const [e,set]=useState(initial)
 const [distance,select]=useState('30 m')
 const [q,search]=useState('')
 const coaches=readCoaches().filter(c=>!c.inactive||c.id===initial.coach)
 const patch=(values:Partial<Meet>)=>set({...e,...values})
 const rows=new Map(e.rows.map(r=>[r.id,r]))
 const fresh=(a:Archer):Result=>({id:a.id,mode:a.kits[a.primary]?.mode||a.info.Modalidad||modes[0],distance,score:'',max:'360',place:''})
 function change(id:string,values:Partial<Result>){
   patch({rows:e.rows.map(r=>r.id===id?{...r,...values}:r)})
 }
 async function toggle(a:Archer){
   const r=rows.get(a.id)
   if(r&&(scored(r)||r.place)&&!await ask('¿Quitar a '+name(a)+' y su resultado al guardar?'))return
   patch({rows:r?e.rows.filter(x=>x.id!==a.id):[...e.rows,fresh(a)]})
 }
 const title=e.kind==='Control'?'control':'competencia'
 const filtered=list.filter(a=>name(a).toLowerCase().includes(q.toLowerCase().trim()))
 return <form onSubmit={async ev=>{
   ev.preventDefault()
   if(!e.title.trim()||!e.site.trim())return void fail('Completa nombre y sede.')
   if(e.rows.some(r=>!valid(r)))return void fail('Revisa los puntajes y sus máximos.')
   if(initial.title&&JSON.stringify(initial)!==JSON.stringify(e)&&!await ask('¿Guardar los cambios del evento, la convocatoria y los resultados?'))return
   save({...e,title:e.title.trim(),site:e.site.trim()})
 }}>
  <h1>{initial.title?'Editar':e.kind==='Control'?'Nuevo':'Nueva'} {title}</h1>
  <section className="meetFields">
   <label>Nombre del evento<input required value={e.title} onChange={v=>patch({title:v.target.value})}/></label>
   <label>Fecha<input required type="date" value={e.day} onChange={v=>patch({day:v.target.value})}/></label>
   <label>Hora<input type="time" value={e.time} onChange={v=>patch({time:v.target.value})}/></label>
   <label>Sede<input required value={e.site} onChange={v=>patch({site:v.target.value})}/></label>
   <label>Entrenador<select value={e.coach} onChange={v=>patch({coach:v.target.value})}>
    <option value="">Sin asignar</option>{coaches.map(c=><option key={c.id} value={c.id}>{c.info.Nombre} {c.info.Apellidos}</option>)}
   </select></label>
  </section>
  <section>
   <h2>Convocados</h2>
   <div className="filters">
    <button className="soft" type="button" disabled={!list.length} onClick={()=>patch({rows:list.map(a=>rows.get(a.id)??fresh(a))})}>Convocar a todos</button>
    <select aria-label="Distancia común" value={distance} onChange={v=>select(v.target.value)}>{options(distances)}</select>
    <button type="button" className="soft" disabled={!rows.size} onClick={async()=>{
     if(!e.rows.some(scored)||await ask('¿Cambiar la distancia también en los resultados capturados?'))patch({rows:e.rows.map(r=>({...r,distance}))})
    }}>Aplicar distancia a todos</button>
   </div>
   <small>Deja los puntos vacíos si aún no ha tirado. Ajusta el máximo según la prueba.</small>
   <div className="filters"><input aria-label="Buscar arquero" type="search" placeholder="Buscar arquero" value={q} onChange={v=>search(v.target.value)}/></div>
   {!list.length&&<small>Registra arqueros en Academia para convocarlos. Puedes guardar la fecha primero.</small>}
   {!filtered.length&&!!list.length&&<small>Sin coincidencias.</small>}
   {filtered.map(a=>{
    const r=rows.get(a.id)
    return <div key={a.id} className="border-t border-slate-200 py-4">
     <label className="flex items-center gap-3 font-medium"><input type="checkbox" className="size-5" checked={!!r} onChange={()=>toggle(a)}/>{name(a)}</label>
     {r&&<div className="meetFields mt-3">
      <label>Modalidad<select value={r.mode} onChange={v=>change(a.id,{mode:v.target.value})}>{options(modes)}</select></label>
      <label>Distancia<select value={r.distance} onChange={v=>change(a.id,{distance:v.target.value})}>{options(distances)}</select></label>
      <label>Puntos<input type="number" min="0" max={r.max} value={r.score} onChange={v=>change(a.id,{score:v.target.value})}/></label>
      <label>Máximo<input type="number" required min="1" value={r.max} onChange={v=>change(a.id,{max:v.target.value})}/></label>
      {e.kind==='Competencia'&&<label>Lugar obtenido<input type="number" min="1" value={r.place} onChange={v=>change(a.id,{place:v.target.value})}/></label>}
     </div>}
    </div>
   })}
  </section>
  <footer className="sticky bottom-0 justify-end bg-white p-3">
   <button type="button" className="soft" onClick={async()=>{if(e===initial||await ask('¿Descartar los cambios?'))close()}}>Cancelar</button>
   <button className="primary">Guardar {title}</button>
  </footer>
 </form>
}

function Scores({initial,list,save,close}:{initial:Meet,list:Archer[],save:(e:Meet)=>void,close:()=>void}){
 const [changes,setChanges]=useState(new Map<string,Pick<Result,'score'|'place'>>())
 const [query,search]=useState('')
 const names=new Map(list.map(a=>[a.id,name(a)]))
 const event=applyScores(initial,changes)
 const shown=event.rows.filter(r=>(names.get(r.id)??'').toLowerCase().includes(query.toLowerCase().trim()))
 function change(r:Result,field:'score'|'place',value:string){
  setChanges(new Map(changes).set(r.id,{score:r.score,place:r.place,[field]:value}))
 }
 return <form onSubmit={async ev=>{
  ev.preventDefault()
  if(event.rows.some(r=>!valid(r)||(r.place&&(!Number.isSafeInteger(+r.place)||+r.place<1)))){
    search('');fail('Revisa los puntos y lugares de los convocados.');return
  }
  if(initial.rows.some((r,i)=>(r.score!==''&&r.score!==event.rows[i].score)||(r.place&&r.place!==event.rows[i].place))
    &&!await ask('Vas a cambiar resultados guardados. ¿Continuar?'))return
  save(event)
 }}>
  <h1>Capturar resultados</h1>
  <section>
   <h2>{initial.title}</h2>
   <small>{initial.day.split('-').reverse().join('/')} · {initial.site} · {initial.rows.length} convocados</small>
   <div className="filters"><input type="search" placeholder="Buscar entre convocados" aria-label="Buscar arquero" value={query} onChange={ev=>search(ev.target.value)}/></div>
   <small>Deja los puntos en blanco si el resultado está pendiente.</small>
   {shown.map(r=><div key={r.id} className="meetFields items-center border-b border-slate-200 py-4">
    <div><strong>{names.get(r.id)||'Sin ficha'}</strong><small>{r.mode} · {r.distance}</small></div>
    <label>Puntos de {r.max}<input type="number" min="0" max={r.max} value={r.score} onChange={ev=>change(r,'score',ev.target.value)}/></label>
    {initial.kind==='Competencia'&&<label>Lugar obtenido<input type="number" min="1" value={r.place} onChange={ev=>change(r,'place',ev.target.value)}/></label>}
   </div>)}
   {!shown.length&&<p className="empty">Sin coincidencias.</p>}
  </section>
  <footer className="sticky bottom-0 justify-end bg-white p-3">
   <button type="button" className="soft" onClick={async()=>{if(!changes.size||await ask('¿Descartar los resultados sin guardar?'))close()}}>Cancelar</button>
   <button className="primary">Guardar resultados</button>
  </footer>
 </form>
}
