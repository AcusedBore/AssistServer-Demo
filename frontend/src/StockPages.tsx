// Inventario de la academia y Tienda (ventas anotadas a mano).
import {useRef,useState} from 'react'
import {Plus} from 'lucide-react'
import {commit,type Change} from './cloud'
import {store} from './memory'
import {base} from './scope'
import {currentRole} from './Actions'
import {rights} from './records'
import {dateKey} from './attendance'
import {ask,fail,flight} from './popup'
import {Shot} from './PopupHost'
import PaginatedList from './Pagination'
import {parseStock,saveItem,removeItem,sell,voidSale,totals,cents,categoriesOf,type Item,type Extra,type Sale,type Stock} from './stock'
import './stock.css'

export const money=(n:number)=>(n/100).toLocaleString('es-MX',{style:'currency',currency:'MXN'})
export const ways=['Efectivo','Transferencia','Tarjeta','Otro']
export const shortDay=(day:string)=>day.split('-').reverse().join('/')
export const stockKey=(group:'inventory'|'products')=>base+group+'.v1'
export const salesKey=(day:string)=>base+'sales.v1.'+day
export const readStock=(group:'inventory'|'products')=>parseStock(store.getItem(stockKey(group)))
export const readSales=(day:string):Sale[]=>JSON.parse(store.getItem(salesKey(day))??'[]')
const clean=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
const saveStock=(group:'inventory'|'products',stock:Stock):Change=>[stockKey(group),JSON.stringify(stock)]
const problem=(error:unknown)=>void fail('No se pudo guardar. '+(error as Error).message)

function ItemForm({item,categories,close,save}:{item:Item,categories:string[],close:()=>void,save:(values:{name:string,category:string,quantity:number,price:number,extra:Extra[]})=>Promise<void>}){
 const [extra,set]=useState(item.extra)
 const [busy,wait]=useState(false)
 const change=(i:number,part:Partial<Extra>)=>set(extra.map((e,j)=>j===i?{...e,...part}:e))
 return <section><form className="stock-form" onSubmit={async e=>{
  e.preventDefault()
  const data=new FormData(e.currentTarget)
  const text=(name:string)=>String(data.get(name)??'')
  wait(true)
  try{await save({name:text('name'),category:text('category'),quantity:Number(text('quantity')),price:cents(text('price')),extra});close()}
  catch(error){problem(error);wait(false)}
 }}>
  <h2>{item.code?'Editar '+item.code:'Nuevo'}</h2>
  <label>Nombre<input required name="name" maxLength={80} defaultValue={item.name}/></label>
  <label>Categoría<input name="category" maxLength={40} list="stock-categories" defaultValue={item.category} placeholder="Escribe una o elige"/></label>
  <datalist id="stock-categories">{categories.map(c=><option key={c} value={c}/>)}</datalist>
  <div className="pair">
   <label>Cantidad<input required name="quantity" type="number" min="0" step="1" defaultValue={item.quantity}/></label>
   <label>Precio (MXN)<input required name="price" type="number" min="0" step="0.01" inputMode="decimal" defaultValue={item.code?item.price/100:''}/></label>
  </div>
  {extra.map((field,i)=><div className="extra-row" key={i}>
   <input aria-label={'Nombre del campo extra '+(i+1)} placeholder="Campo (ej. Marca)" maxLength={40} value={field.label} onChange={e=>change(i,{label:e.target.value})}/>
   <input aria-label={'Valor del campo extra '+(i+1)} placeholder="Dato (ej. Hoyt)" maxLength={300} value={field.value} onChange={e=>change(i,{value:e.target.value})}/>
   <button type="button" className="soft" onClick={()=>set(extra.filter((_,j)=>j!==i))}>Quitar</button>
  </div>)}
  <button type="button" className="soft self-start" disabled={extra.length>=20} onClick={()=>set([...extra,{label:'',value:''}])}><Plus size={16}/>Campo extra</button>
  <footer><button type="button" className="soft" onClick={close}>Cancelar</button><button className="primary" disabled={busy}>{busy?'Guardando…':'Guardar'}</button></footer>
 </form></section>
}

// Lista con alta, edición y baja; la comparten las cosas de la academia y los productos.
function Catalog({group,prefix,add,refresh,action}:{group:'inventory'|'products',prefix:string,add:string,refresh:()=>void,action?:(item:Item)=>React.ReactNode}){
 const [draft,edit]=useState<Item>()
 const [query,search]=useState('')
 const [category,pick]=useState('')
 const access=rights(currentRole())
 const stock=readStock(group)
 const categories=categoriesOf(stock.items)
 const term=clean(query)
 const items=stock.items.filter(x=>(!category||x.category===category)&&
  clean([x.code,x.name,x.category,...x.extra.flatMap(e=>[e.label,e.value])].join(' ')).includes(term))
  .sort((a,b)=>a.name.localeCompare(b.name,'es'))
 // Si alguien cambió el registro mientras se editaba, no se pisa.
 const untouched=(item:Item)=>{
  const fresh=readStock(group)
  if(JSON.stringify(fresh.items.find(x=>x.id===item.id))!==JSON.stringify(item.code?item:undefined))throw Error('El registro cambió. Vuelve a abrirlo.')
  return fresh
 }
 if(draft)return <ItemForm item={draft} categories={categories} close={()=>edit(undefined)} save={async values=>{
  await commit(()=>[saveStock(group,saveItem(untouched(draft),prefix,{id:draft.id,...values},dateKey(new Date())))])
  refresh()
 }}/>
 return <section>
  <div className="filters">
   <input type="search" aria-label="Buscar" placeholder="Buscar por nombre, ID o dato" value={query} onChange={e=>search(e.target.value)}/>
   <select aria-label="Categoría" value={category} onChange={e=>pick(e.target.value)}><option value="">Todas las categorías</option>{categories.map(c=><option key={c}>{c}</option>)}</select>
   <button className="primary" onClick={()=>edit({id:crypto.randomUUID(),code:'',name:'',category,quantity:1,price:0,history:[],extra:[]})}><Plus size={17}/>{add}</button>
  </div>
  <PaginatedList items={items} resetKey={term+category} label={group==='products'?'Productos':'Cosas'}>{page=><ul className="stock-list">
   {page.map(item=><li key={item.id}>
    <div className="stock-main">
     <span className="stock-code">{item.code}</span>
     <strong>{item.name}</strong>
     <small>{item.category||'Sin categoría'}</small>
    </div>
    <div className="stock-numbers"><strong>{money(item.price)}</strong>{group==='products'?<small className={item.quantity?'':'sold-out'}>{item.quantity?item.quantity+' disponibles':'Agotado'}</small>:<small>Cantidad: {item.quantity}</small>}</div>
    {!!item.extra.length&&<dl>{item.extra.map((e,i)=><div key={i}><dt>{e.label||'Dato'}</dt><dd>{e.value}</dd></div>)}</dl>}
    {!!item.history.length&&<details><summary>Precios anteriores</summary><ul>{[...item.history].reverse().map((h,i)=><li key={i}>{money(h.price)} · hasta {shortDay(h.date)}</li>)}</ul></details>}
    <div className="stock-actions">
     {action?.(item)}
     <button className="soft" onClick={()=>edit(item)}>Editar</button>
     {access.remove&&<button className="text-red-700" onClick={async()=>{
      if(!await ask('¿Eliminar '+item.code+' · '+item.name+'? Esta acción no se puede deshacer.'))return
      commit(()=>[saveStock(group,removeItem(untouched(item),item.id))]).then(refresh).catch(problem)
     }}>Eliminar</button>}
    </div>
   </li>)}
  </ul>}</PaginatedList>
  {!items.length&&<p className="empty">{stock.items.length?'Sin coincidencias.':'Todavía no hay nada registrado.'}</p>}
 </section>
}

export function Inventory(){
 const [,set]=useState(0)
 return <main className="directory" id="inventario">
  <div className="heading"><h1>Cosas de la academia</h1></div>
  <small>Lo que es de la academia y no se vende. El ID se asigna solo.</small>
  <Catalog group="inventory" prefix="AC" add="Agregar cosa" refresh={()=>set(n=>n+1)}/>
 </main>
}

function SellDialog({item,close}:{item:Item,close:()=>void}){
 const [quantity,type]=useState('1')
 const [method,pay]=useState(ways[0])
 const [fired,fire]=useState(false)
 const id=useRef(crypto.randomUUID())
 const pieces=Number(quantity)
 const valid=Number.isInteger(pieces)&&pieces>=1&&pieces<=item.quantity
 return <dialog className="popup" aria-label={'Vender '+item.name} ref={node=>{if(node&&!node.open)node.showModal()}} onCancel={e=>{e.preventDefault();if(!fired)close()}}>
  <Shot state={fired?'fired':'loaded'}/>
  <h2 className="justify-center">Vender {item.name}</h2>
  <form onSubmit={async e=>{
   e.preventDefault()
   if(!valid||fired)return
   fire(true)
   await new Promise(done=>setTimeout(done,flight()))
   const now=new Date(),day=dateKey(now)
   try{
    // Si otra persona vendió antes, se vuelve a calcular con la existencia actual.
    await commit(()=>{
     const next=sell(readStock('products'),readSales(day),{id:id.current,product:item.id,quantity:pieces,method,time:now.toTimeString().slice(0,5)})
     return [saveStock('products',next.stock),[salesKey(day),JSON.stringify(next.sales)]]
    },true)
    close()
   }catch(error){problem(error);close()}
  }}>
   <div className="sell-fields">
    <label>Piezas<input type="number" min="1" max={item.quantity} step="1" required value={quantity} onChange={e=>type(e.target.value)}/></label>
    <label>Pagó con<select value={method} onChange={e=>pay(e.target.value)}>{ways.map(w=><option key={w}>{w}</option>)}</select></label>
   </div>
   <p>Total: <strong>{money(valid?pieces*item.price:0)}</strong> · quedan {item.quantity}</p>
   <div className="actions">
    <button type="button" className="soft" disabled={fired} onClick={close}>Cancelar</button>
    <button className="primary" disabled={!valid||fired}>Aceptar venta</button>
   </div>
  </form>
 </dialog>
}

export function SalesDay({day,canVoid,refresh}:{day:string,canVoid?:boolean,refresh?:()=>void}){
 const sales=readSales(day),sum=totals(sales)
 return <>
  <div className="tiles">
   <div className="sale-total"><span>Piezas vendidas</span><p>{sum.pieces}</p></div>
   <div className="sale-total"><span>Dinero vendido</span><p>{money(sum.cents)}</p><small>{Object.entries(sum.methods).map(([name,amount])=>name+' '+money(amount)).join(' · ')}</small></div>
  </div>
  <PaginatedList items={[...sales].reverse()} resetKey={day} label="Ventas">{page=><ul className="sales-list">
   {page.map(sale=><li key={sale.id} className={sale.voided?'voided':''}>
    <span className="sale-what"><strong>{sale.quantity} × {sale.name}</strong><small>{sale.time} · {sale.code} · {sale.method}{sale.voided?' · Anulada':''}</small></span>
    <span className="sale-amount">{money(sale.quantity*sale.price)}</span>
    {canVoid&&!sale.voided&&<button className="text-red-700" onClick={async()=>{
     if(!await ask('¿Anular la venta de '+sale.quantity+' × '+sale.name+'? Las piezas regresan a la tienda.'))return
     commit(()=>{
      const next=voidSale(readStock('products'),readSales(day),sale.id)
      return [saveStock('products',next.stock),[salesKey(day),JSON.stringify(next.sales)]]
     },true).then(()=>refresh?.()).catch(problem)
    }}>Anular</button>}
   </li>)}
  </ul>}</PaginatedList>
  {!sales.length&&<p className="empty">Sin ventas este día.</p>}
 </>
}

export function Shop(){
 const [,set]=useState(0)
 const refresh=()=>set(n=>n+1)
 const [selling,choose]=useState<Item>()
 const owner=rights(currentRole()).finance
 const today=dateKey(new Date())
 const [chosen,show]=useState(today)
 const day=owner?chosen:today
 return <main className="directory" id="tienda">
  <div className="heading"><h1>Tienda</h1></div>
  <small>Las ventas se anotan a mano; la aplicación no cobra ni se conecta a la terminal.</small>
  <section>
   <div className="heading"><h2>{day===today?'Vendido hoy':'Vendido el '+shortDay(day)}</h2>
    {owner&&<label>Día <input type="date" value={day} max={today} onChange={e=>{if(e.target.value)show(e.target.value)}}/></label>}
   </div>
   <SalesDay day={day} canVoid={owner} refresh={refresh}/>
  </section>
  <h2 className="mt-6">Productos</h2>
  <Catalog group="products" prefix="PR" add="Agregar producto" refresh={refresh}
   action={item=><button className="primary" disabled={!item.quantity} onClick={()=>choose(item)}>Vender</button>}/>
  {selling&&<SellDialog item={selling} close={()=>{choose(undefined);refresh()}}/>}
 </main>
}
