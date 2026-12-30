// Elegir integrantes: buscador y un renglón por arquero, con quienes ya son de la familia arriba.
import {useState} from 'react'
import type {Archer} from './archers/model'

const clean=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase()

export default function FamilyPicker({all,ids,editing,pick}:{all:Archer[],ids:string[],editing:string,pick:(ids:string[])=>void}){
 const [query,search]=useState('')
 const own=(a:Archer)=>!!editing&&a.info.Familia===editing
 // Quien ya pertenece a otra familia no se puede elegir, así que no se lista.
 const free=all.filter(a=>!a.info.Familia||own(a)).sort((a,b)=>Number(own(b))-Number(own(a)))
 const busy=all.length-free.length
 const shown=free.filter(a=>clean(a.info.Nombre+' '+a.info.Apellidos).includes(clean(query)))
 return <fieldset className="family-picker">
  <legend>Integrantes <span>{ids.length} {ids.length===1?'elegido':'elegidos'}</span></legend>
  <input type="search" aria-label="Buscar integrante" placeholder="Buscar por nombre" value={query} onChange={e=>search(e.target.value)}/>
  <div className="family-options">
   {shown.map(a=><label key={a.id}>
    <input type="checkbox" checked={ids.includes(a.id)} onChange={e=>pick(e.target.checked?[...ids,a.id]:ids.filter(id=>id!==a.id))}/>
    <span>{a.info.Nombre} {a.info.Apellidos}</span>{a.inactive&&<small>Inactivo</small>}
   </label>)}
   {!shown.length&&<p>{free.length?'Sin coincidencias.':'No hay arqueros sin familia.'}</p>}
  </div>
  {!!busy&&<small>{busy} {busy===1?'arquero ya pertenece':'arqueros ya pertenecen'} a otra familia.</small>}
 </fieldset>
}
