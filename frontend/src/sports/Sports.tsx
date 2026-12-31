import Modal from '../Modal'
import {ask,fail} from '../popup'
import DateField from '../DateField'
import {academy} from '../academy'
import {Actions,canEditEvents,currentRole} from '../Actions'
import { Fragment, useState ,useRef,useEffect} from 'react'
import {categories} from '../Categories'
import {byDivision,eventYear,sportsDivision,withDivisionDistance} from './divisions'
import { Plus,ClipboardList,Target,UsersRound } from 'lucide-react'
import {academyTheme} from '../academyTheme'
import { read, modes, type Archer } from '../archers/model'
import { readCoaches } from '../Coaches'
import { dateKey } from '../attendance'
import { commit } from '../cloud'
import { applyScores, key, meets, scored, valid, type Meet, type Result } from './model'
import Evaluations from './Evaluations'
import EventResults from './ResultsOverview'
import {minimumMark,genderGroup,reference} from './eventResults'
import './sports.css'
import PaginatedList from '../Pagination'
import Tabs from '../Tabs'

const name=(a:Archer)=>a.info.Nombre+' '+a.info.Apellidos
const options=(values:string[])=>values.map(x=><option key={x}>{x}</option>)
export default function Sports({page}:{page:string}){
 const [,refresh]=useState(0)
 const [capture,openScores]=useState<Meet>()
 const [draft,edit]=useState<Meet>()
 const [view,showResults]=useState<string>()
 const dirty=useRef(false)
 useEffect(()=>{dirty.current=false},[draft])
 const [note,tell]=useState('')
 const list=[...read()].sort((a,b)=>name(a).localeCompare(name(b),'es'))
 const kind=page==='controles'?'Control':'Competencia'
 const manage=canEditEvents()
 // Cerrar y reabrir: Administrador, Dueño o quien tenga el permiso de eventos.
 const canClose=currentRole()!=='Superadministrador'&&manage
 const data=meets()
 async function toggleClosed(event:Meet){
  const action=event.closed?'Reabrir':'Cerrar'
  const pending=event.rows.filter(r=>!scored(r)).length
  const warning=event.closed?'Se permitirá volver a capturar y corregir resultados.':
   (pending?'Quedan '+pending+' resultados pendientes. ':'')+'Se bloquearán las ediciones y las capturas pendientes de sincronizar hasta que se reabra.'
  if(!canClose||!await ask('¿'+action+' «'+event.title+'»? '+warning))return
  try{
   await commit(()=>{
    const current=meets()
    if(JSON.stringify(current.find(m=>m.id===event.id))!==JSON.stringify(event))throw Error('El evento cambió. Actualiza la lista.')
    return [[key,JSON.stringify(current.map(m=>m.id===event.id?{...m,closed:!m.closed}:m))]]
   })
   tell(event.title+(event.closed?' · Evento reabierto':' · Evento cerrado'))
   refresh(n=>n+1)
  }catch(error){fail((error as Error).message)}
 }
 const viewed=data.find(e=>e.id===view)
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
 // Un clic fuera o Esc no debe tirar lo capturado sin preguntar.
 const leave=async()=>{if(!dirty.current||await ask('¿Descartar los cambios sin guardar?'))edit(undefined)}
 return <main className="directory sports" id={page}>
  {view?(viewed?<EventResults event={viewed} people={list} close={()=>showResults(undefined)}/>:<section>El evento ya no está disponible. <button type="button" className="soft" onClick={()=>showResults(undefined)}>Volver</button></section>):capture?<Scores initial={capture} list={list} save={save} close={()=>openScores(undefined)}/>:<>
   <div className="heading"><h1>{kind==='Control'?'Controles':'Competencias'}</h1>
    {manage&&<button className="primary" onClick={()=>edit({id:crypto.randomUUID(),title:'',day:dateKey(new Date()),kind,site:academy().places.find(p=>p.active)?.name||'',time:'',coach:'',rows:[]})}>
     <Plus size={18}/>{kind==='Control'?'Nuevo control':'Nueva competencia'}</button>}
   </div>
   <small>Usa Capturar resultados para registrar puntos sin modificar el evento.</small>
   {note&&<p role="status">{note}</p>}
   <section>
    <PaginatedList items={items} resetKey={page} label={kind==='Control'?'Controles':'Competencias'}>{visible=>visible.map(e=><div key={e.id} className="person flex-wrap">
      <span><strong>{e.title}</strong>
       <span className={'ml-2 inline-block rounded-full px-3 py-1 text-xs font-semibold '+(e.closed?'bg-slate-100 text-slate-700':'bg-emerald-50 text-emerald-800')}>{e.closed?'Cerrado':'Abierto'}</span><small>{e.day.split('-').reverse().join('/')} {e.time} · {e.site}</small>
       <small>{e.rows.length} convocados · {e.rows.filter(scored).length} resultados</small></span>
      <div className="flex flex-wrap gap-2"><button className="soft" onClick={()=>showResults(e.id)}>Ver resultados</button>
       {!e.closed&&<><button className="primary" disabled={!e.rows.length} onClick={()=>openScores(e)}>Capturar resultados</button>{manage&&<><button className="soft" onClick={()=>edit(e)}>Editar {kind.toLowerCase()}</button><Actions group="meets" item={e} label={e.title+' · '+e.day} done={()=>{refresh(n=>n+1);tell('Evento eliminado')}}/></>}</>}
       {canClose&&<button className="soft" onClick={()=>toggleClosed(e)}>{e.closed?'Reabrir evento':'Cerrar evento'}</button>}
      </div></div>)}</PaginatedList>
    {!items.length&&<p className="empty">Sin registros por ahora.</p>}
   </section>
   {draft&&manage&&<Modal wide title={(draft.title?'Editar ':draft.kind==='Control'?'Nuevo ':'Nueva ')+draft.kind.toLowerCase()} close={()=>void leave()}>
    <div onInput={()=>dirty.current=true} onClickCapture={e=>{if((e.target as Element).closest('[type=checkbox]'))dirty.current=true}}><Editor initial={draft} list={list.filter(a=>!a.inactive||draft.rows.some(r=>r.id===a.id))} save={save} close={()=>void leave()}/></div>
   </Modal>}
   <a className="soft mt-4" href="#evaluaciones">Ver evaluaciones →</a>
  </>}
 </main>
}

function Editor({initial,list,save,close}:{initial:Meet,list:Archer[],save:(e:Meet)=>void,close:()=>void}){
 const [e,set]=useState(initial)
 const distances=academy().distances
 const [distance,select]=useState(()=>distances.includes('30 m')?'30 m':distances[0])
 const [divisionDistances,setDivisionDistances]=useState(new Map<string,string>())
 const [q,search]=useState('')
 const [tab,show]=useState<'datos'|'minimos'|'convocados'>('datos')
 const arcum=academyTheme(academy().name)==='arcum'
 const coaches=readCoaches().filter(c=>!c.inactive||c.id===initial.coach)
 const patch=(values:Partial<Meet>)=>set({...e,...values})
 const rows=new Map(e.rows.map(r=>[r.id,r]))
 const fresh=(a:Archer):Result=>({id:a.id,mode:a.kits[a.primary]?.mode||a.info.Modalidad||modes[0],distance:divisionDistances.get(year+':'+division(a))??distance,score:'',max:'360',place:''})
 function change(id:string,values:Partial<Result>){
   patch({rows:e.rows.map(r=>r.id===id?{...r,...values}:r)})
 }
 async function toggle(a:Archer){
   const r=rows.get(a.id)
   if(r&&(scored(r)||r.place)&&!await ask('¿Quitar a '+name(a)+' y su resultado al guardar?'))return
   patch({rows:r?e.rows.filter(x=>x.id!==a.id):[...e.rows,fresh(a)]})
 }
 const title=e.kind==='Control'?'control':'competencia'
 const ranges=categories(),year=eventYear(e.day)
 const division=(a:Archer)=>sportsDivision(a.info,year,ranges)
 const ordered=byDivision(list,year,ranges,true)
 const filtered=ordered.filter(a=>name(a).toLowerCase().includes(q.toLowerCase().trim()))
 // Un campo obligatorio puede estar en otra pestaña: se abre para que se vea el aviso.
 return <form className="meet-form" onInvalidCapture={ev=>{
   const field=ev.target as HTMLInputElement,where=field.closest('section')
   if(!where?.hidden)return
   show(where.dataset.tab as typeof tab)
   requestAnimationFrame(()=>field.reportValidity())
  }} onSubmit={async ev=>{
   ev.preventDefault()
   if(!e.title.trim()||!e.site.trim())return void fail('Completa nombre y sede.')
   if([e.minimum,...Object.values(e.divisionMinimums??{}).flatMap(pair=>Object.values(pair))].some(v=>v?.trim()&&minimumMark(v)===undefined))return void fail('La marca mínima debe ser una cantidad entera de puntos, mayor o igual a cero.')
   if(e.rows.some(r=>!valid(r)))return void fail('Revisa los puntajes y sus máximos.')
   if(initial.title&&JSON.stringify(initial)!==JSON.stringify(e)&&!await ask('¿Guardar los cambios del evento, la convocatoria y los resultados?'))return
   save({...e,title:e.title.trim(),site:e.site.trim()})
 }}>
  <h1>{initial.title?'Editar':e.kind==='Control'?'Nuevo':'Nueva'} {title}</h1>
  <Tabs label="Secciones del evento" value={tab} pick={show} options={[['datos',arcum?<><ClipboardList size={17} aria-hidden="true"/>Datos</>:'Datos'],['minimos',arcum?<><Target size={17} aria-hidden="true"/>Puntajes mínimos</>:'Puntajes mínimos'],['convocados',arcum?<><UsersRound size={17} aria-hidden="true"/>{'Convocados ('+e.rows.length+')'}</>:'Convocados ('+e.rows.length+')']]}/>
  <section className="meetFields" data-tab="datos" hidden={tab!=='datos'}>
   <label>Nombre del evento<input required value={e.title} onChange={v=>patch({title:v.target.value})}/></label>
   <label>Fecha<DateField required value={e.day} onChange={v=>patch({day:v.target.value})}/></label>
   <label>Hora<input type="time" value={e.time} onChange={v=>patch({time:v.target.value})}/></label>
   <label>Sede<input required value={e.site} onChange={v=>patch({site:v.target.value})}/></label>

   <label>Entrenador<select value={e.coach} onChange={v=>patch({coach:v.target.value})}>
    <option value="">Sin asignar</option>{coaches.map(c=><option key={c.id} value={c.id}>{c.info.Nombre} {c.info.Apellidos}</option>)}
   </select></label>
  </section>
  <section data-tab="minimos" hidden={tab!=='minimos'}>
   <small>Divisiones según la edad en {year}. Una casilla vacía usa el mínimo general.</small>
   <div className="meetFields generalMinimum">
    <label>Mínimo general (opcional)<input type="number" min="0" step="1" value={e.minimum??''} onChange={v=>patch({minimum:v.target.value})}/></label>
   </div>
   <div className="divisionMinimums">
    <b>División</b><b>Hombres</b><b>Mujeres</b>
    {[...ranges].sort((a,b)=>a.min-b.min).map(({name:d})=><Fragment key={d}>
     <strong>{d}</strong>
     {(['Masculino','Femenino'] as const).map(g=><input key={g} type="number" min="0" step="1"
       aria-label={'Puntaje mínimo '+(g==='Masculino'?'hombres':'mujeres')+' '+d} placeholder={e.minimum||'—'}
       value={e.divisionMinimums?.[d]?.[g]??''} onChange={v=>patch({divisionMinimums:{...e.divisionMinimums,[d]:{...e.divisionMinimums?.[d],[g]:v.target.value}}})}/>)}
    </Fragment>)}
   </div>
  </section>
  <section data-tab="convocados" hidden={tab!=='convocados'}>
   <div className="filters">
    <button className="soft" type="button" disabled={!list.length} onClick={()=>patch({rows:ordered.map(a=>rows.get(a.id)??fresh(a))})}>Convocar a todos</button>
    <select aria-label="Distancia común" value={distance} onChange={v=>select(v.target.value)}>{options(distances)}</select>
    <button type="button" className="soft" disabled={!rows.size} onClick={async()=>{
     if(!e.rows.some(scored)||await ask('¿Cambiar la distancia también en los resultados capturados?'))patch({rows:e.rows.map(r=>({...r,distance}))})
    }}>Aplicar distancia a todos</button>
   </div>
   <div className="filters"><input aria-label="Buscar arquero" type="search" placeholder="Buscar arquero" value={q} onChange={v=>search(v.target.value)}/></div>
   {!list.length&&<small>Registra arqueros en Academia para convocarlos. Puedes guardar la fecha primero.</small>}
   {!filtered.length&&!!list.length&&<small>Sin coincidencias.</small>}
   <PaginatedList items={filtered} resetKey={JSON.stringify([q,year])} label="Convocados">{page=>page.map((a,index)=>{
    const r=rows.get(a.id)
    const group=division(a),groupKey=year+':'+group
    const groupIds=new Set(list.filter(p=>division(p)===group).map(p=>p.id))
    const selected=e.rows.filter(row=>groupIds.has(row.id))
    const groupDistance=divisionDistances.get(groupKey)??distance
    return <Fragment key={a.id}>
     {(index===0||division(page[index-1])!==group)&&<div className="convocadosGroup">
      <h3>{group} <span>{selected.length} de {filtered.filter(x=>division(x)===group).length} convocados</span></h3>
       <select aria-label={'Distancia para '+group} value={groupDistance} onChange={ev=>setDivisionDistances(new Map(divisionDistances).set(groupKey,ev.target.value))}>{options(distances)}</select>
       <button type="button" className="soft" disabled={!selected.length} onClick={async()=>{
        const changed=selected.filter(row=>row.distance!==groupDistance)
        if(!changed.length)return
        if(changed.some(row=>scored(row)||row.place)&&!await ask('¿Aplicar '+groupDistance+' a los '+selected.length+' convocados de '+group+'? Hay resultados capturados; se conservarán sus puntos y lugares.'))return
        patch({rows:withDivisionDistance(e.rows,list,year,ranges,group,groupDistance)})
       }}>Aplicar distancia</button>
     </div>}
     {(index===0||division(page[index-1])!==group||genderGroup(page[index-1].info)!==genderGroup(a.info))&&
      <h4 className="convocadosGender">{genderGroup(a.info)} · Mínimo: {reference(e,group,a.info)??'sin referencia'}</h4>}
     <div className="convocado">
     <label className="convocadoName"><input type="checkbox" className="size-5" checked={!!r} onChange={()=>toggle(a)}/>{name(a)}</label>
     {r&&<div className="convocadoData">
      <label>Modalidad<select value={r.mode} onChange={v=>change(a.id,{mode:v.target.value})}>{options(modes)}</select></label>
      <label>Distancia<select value={r.distance} onChange={v=>change(a.id,{distance:v.target.value})}>{options([...new Set([...distances,r.distance])])}</select></label>
      <label>Puntos<input type="number" min="0" max={r.max} value={r.score} onChange={v=>change(a.id,{score:v.target.value})}/></label>
      <label>Máximo<input type="number" required min="1" value={r.max} onChange={v=>change(a.id,{max:v.target.value})}/></label>
      {e.kind==='Competencia'&&<label>Lugar obtenido<input type="number" min="1" value={r.place} onChange={v=>change(a.id,{place:v.target.value})}/></label>}
     </div>}
    </div></Fragment>
   })}</PaginatedList>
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
 const ranges=categories(),year=eventYear(initial.day)
 const people=new Map(list.map(a=>[a.id,a]))
 const ordered=byDivision(list,year,ranges),order=new Map(ordered.map((a,i)=>[a.id,i]))
 const ageGroup=(r:Result)=>sportsDivision(people.get(r.id)?.info??{},year,ranges)
 const gender=(r:Result)=>genderGroup(people.get(r.id)?.info)
 const division=(r:Result)=>ageGroup(r)+' · '+gender(r)
 const event=applyScores(initial,changes)
 const shown=event.rows.filter(r=>(names.get(r.id)??'').toLowerCase().includes(query.toLowerCase().trim()))
  .sort((a,b)=>ageGroup(a)===ageGroup(b)&&gender(a)!==gender(b)?gender(a).localeCompare(gender(b)):(order.get(a.id)??list.length)-(order.get(b.id)??list.length))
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
   {minimumMark(initial.minimum)!==undefined&&<small>Mínimo general: {initial.minimum} puntos. Puedes guardar resultados por debajo de ella.</small>}
   <small>Convocados por división de edad en {year}.</small>
   <PaginatedList items={shown} resetKey={query} label="Captura de resultados">{page=>page.map((r,index)=><Fragment key={r.id}>
    {(index===0||division(page[index-1])!==division(r))&&<h3 className="mt-5 rounded-lg bg-blue-50 px-4 py-3 font-semibold text-blue-900">{division(r)} <span className="text-sm font-normal">· {shown.filter(x=>division(x)===division(r)).length} alumnos · {year}</span></h3>}
    <div className="meetFields items-center border-b border-slate-200 py-4">
    <div><strong>{names.get(r.id)||'Sin ficha'}</strong><small>{r.mode} · {r.distance} · Mínimo: {reference(event,ageGroup(r),people.get(r.id)?.info)??'sin referencia'}</small></div>
    <label>Puntos de {r.max}<input type="number" min="0" max={r.max} value={r.score} onChange={ev=>change(r,'score',ev.target.value)}/></label>
    {initial.kind==='Competencia'&&<label>Lugar obtenido<input type="number" min="1" value={r.place} onChange={ev=>change(r,'place',ev.target.value)}/></label>}
   </div></Fragment>)}</PaginatedList>
   {!shown.length&&<p className="empty">Sin coincidencias.</p>}
  </section>
  <footer className="sticky bottom-0 justify-end bg-white p-3">
   <button type="button" className="soft" onClick={async()=>{if(!changes.size||await ask('¿Descartar los resultados sin guardar?'))close()}}>Cancelar</button>
   <button className="primary">Guardar resultados</button>
  </footer>
 </form>
}
