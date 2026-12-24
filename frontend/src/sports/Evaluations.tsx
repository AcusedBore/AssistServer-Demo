import {useState} from 'react'
import {Target} from 'lucide-react'
import {division, divisions, modes, type Archer} from '../archers/model'
import {distances,results,type Meet} from './model'

export default function Evaluations({list,data}:{list:Archer[],data:Meet[]}){
 const [id,pick]=useState('')
 const [kind,type]=useState('')
 const [distance,range]=useState('')
 const [mode,bow]=useState('')
 const [event,meet]=useState('')
 const [limit,setLimit]=useState(30)
 const [filter,filterBy]=useState('')
 const year=new Date().getFullYear()
 const cat=(a:Archer,y:number)=>division(a.info.Nacimiento,y,limit)
 const people=list.filter(a=>!filter||cat(a,year)===filter)
 const names=new Map(people.map(a=>[a.id,a.info.Nombre+' '+a.info.Apellidos]))
 const rows=results(data).filter(r=>names.has(r.id)&&(!id||id===r.id)&&(!kind||r.event.kind===kind)&&
   (!distance||distance===r.distance)&&(!mode||mode===r.mode)&&(!event||event===r.event.id))
 const percent=(x:number)=>x.toFixed(1)+' %'
 function reset(){pick('');type('');range('');bow('');meet('');filterBy('')}
 return <main id="evaluaciones" className="directory sports">
  <div className="heading"><h1>Evaluaciones</h1><button className="soft" onClick={reset}>Restablecer filtros</button></div>
  <section>
   <div className="filters">
    <select aria-label="Arquero" value={id} onChange={e=>pick(e.target.value)}>
     <option value="">Todos los arqueros</option>{people.map(a=><option key={a.id} value={a.id}>{names.get(a.id)}</option>)}
    </select>
    <select aria-label="Tipo" value={kind} onChange={e=>{type(e.target.value);meet('')}}>
     <option value="">Controles y competencias</option><option>Control</option><option>Competencia</option>
    </select>
    <select aria-label="Evento" value={event} onChange={e=>meet(e.target.value)}>
     <option value="">Todos los eventos</option>{data.filter(e=>!kind||kind===e.kind).map(e=><option key={e.id} value={e.id}>{e.title} · {e.day}</option>)}
    </select>
    <select aria-label="Distancia" value={distance} onChange={e=>range(e.target.value)}>
     <option value="">Todas las distancias</option>{distances.map(d=><option key={d}>{d}</option>)}
    </select>
    <select aria-label="Modalidad" value={mode} onChange={e=>bow(e.target.value)}>
     <option value="">Todas las modalidades</option>{modes.map(m=><option key={m}>{m}</option>)}
    </select>
    {filter&&<button className="soft" onClick={()=>filterBy('')}>{filter} ×</button>}
   </div>
   <h2>{id?names.get(id):'Resultados generales'} · {rows.length}</h2>
   {!rows.length?<p className="empty">{data.length?'Sin puntajes capturados para esta selección.':'Captura puntajes en Controles o Competencias para verlos aquí.'}</p>:<>
    <small>Selecciona un nombre para ver su evolución. El porcentaje compara los puntos con el máximo de cada prueba.</small>
    {id&&<div className="my-5 rounded-xl bg-slate-50 p-4">
     <strong>Evolución del puntaje</strong>
     <small>Promedio · {percent(rows.reduce((n,r)=>n+r.pct,0)/rows.length)} · Mejor · {percent(Math.max(...rows.map(r=>r.pct)))}</small>
     <div className="flex gap-3 overflow-x-auto py-3">
      {rows.map(r=><div className="min-w-24 text-center text-sm" key={r.event.id} title={r.event.title}>
       <b>{percent(r.pct)}</b>
       <div className="mx-auto my-2 flex h-28 w-9 items-end rounded bg-slate-200"><div className="w-full rounded bg-blue-600" style={{height:r.pct+'%'}}/></div>
       {r.event.day.split('-').reverse().join('/')}<small>{r.distance}</small>
      </div>)}
     </div>
    </div>}
    <div className="overflow-x-auto"><table>
     <thead><tr>{['Arquero','Evento','Modalidad','Distancia','Puntos','Porcentaje','Lugar'].map(h=><th key={h}>{h}</th>)}</tr></thead>
     <tbody>{[...rows].reverse().map(r=><tr key={r.id+r.event.id}>
      <td><button className="font-medium text-blue-700" onClick={()=>pick(r.id)}>{names.get(r.id)}</button></td>
      <td>{r.event.title}<small>{r.event.kind} · {r.event.day.split('-').reverse().join('/')} · {r.event.site}</small></td>
      <td>{r.mode}</td><td>{r.distance}</td><td>{r.score} / {r.max}</td><td>{percent(r.pct)}</td><td>{r.place||'—'}</td>
     </tr>)}</tbody>
    </table></div>
   </>}
   <div className="filters"><a className="soft" href="#controles">Controles</a><a className="soft" href="#competencias">Competencias</a></div>
  </section>
  <section>
   <div className="heading"><h2><Target/>Alumnos por división</h2>
   <select aria-label="Reglamento" value={limit} onChange={e=>{setLimit(+e.target.value);pick("")}}><option value="30">México · Máster 30+</option><option value="50">Internacional · Máster 50+</option></select></div>
   <div className="counts">{divisions.map(d=><button key={d} aria-pressed={filter===d} onClick={()=>{filterBy(filter===d?'':d);pick('')}}>
    {d}<b>{list.filter(a=>cat(a,year)===d).length}</b><small>{year+1} · {list.filter(a=>cat(a,year+1)===d).length}</small>
   </button>)}</div>
   <small>El número grande corresponde a {year}. Selecciona una división para filtrar los resultados por división actual. Sub 24 incluye Olimpiada Nacional.</small>
  </section>

 </main>
}
