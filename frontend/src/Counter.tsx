// Mostrador: solo lo necesario para vender. Costos, edición y baja viven en Inventario.
import {useState,type ReactNode} from 'react'
import PaginatedList from './Pagination'
import {categoriesOf,type Item} from './stock'
import {money,readStock} from './shopData'

const clean=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()

export default function Counter({action}:{action:(item:Item)=>ReactNode}){
 const [query,search]=useState('')
 const [category,pick]=useState('')
 const {items}=readStock('products')
 const term=clean(query)
 const found=items.filter(x=>(!category||x.category===category)&&clean(x.code+' '+x.name+' '+x.category).includes(term))
  .sort((a,b)=>a.name.localeCompare(b.name,'es'))
 return <section aria-label="Catálogo">
  <div className="filters">
   <input type="search" aria-label="Buscar producto" placeholder="Buscar producto o ID" value={query} onChange={e=>search(e.target.value)}/>
   <select aria-label="Categoría" value={category} onChange={e=>pick(e.target.value)}><option value="">Todas las categorías</option>{categoriesOf(items).map(c=><option key={c}>{c}</option>)}</select>
  </div>
  <PaginatedList compact items={found} resetKey={term+category} label="Productos">{page=><ul className="counter-grid">
   {page.map(item=><li key={item.id}>
    <strong>{item.name}</strong>
    <small>{item.category||'Sin categoría'} · {item.code}</small>
    <p className="price">{money(item.price)}</p>
    <small className={item.quantity?'':'sold-out'}>{item.quantity?item.quantity+' disponibles':'Agotado'}</small>
    {action(item)}
   </li>)}
  </ul>}</PaginatedList>
  {!found.length&&<p className="empty">{items.length?'Sin coincidencias.':'Agrega tus productos en la pestaña Inventario y ajustes.'}</p>}
 </section>
}
