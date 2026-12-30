import Tabs from './Tabs'
// Inventario de la academia y Tienda (ventas anotadas a mano).
import {useRef,useState,type ReactNode} from 'react'
import {Plus} from 'lucide-react'
import {commit,type Change} from './cloud'
import {currentRole} from './Actions'
import {rights} from './records'
import {dateKey} from './attendance'
import {ask,fail,flight} from './popup'
import {Shot} from './PopupHost'
import PaginatedList from './Pagination'
import {saveItem,removeItem,sell,voidSale,totals,cents,categoriesOf,available,setActive,type Item,type Extra} from './stock'
import {setCost,type Pick} from './shop'
import {has} from './features'
import {money,ways,shortDay,readStock,readSales,saveStock,saveSales,readCosts,saveCosts,employeeDiscount,saveEmployeeDiscount} from './shopData'
import Cart from './Cart'
import Suggest from './Suggest'
import Modal from './Modal'
import Counter from './Counter'
import Debts from './Debts'
import Tickets from './Tickets'
import MonthReport from './MonthReport'
import './stock.css'

export {money,ways,shortDay,readStock,readSales}
const clean=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
const problem=(error:unknown)=>void fail('No se pudo guardar. '+(error as Error).message)

function ItemForm({item,categories,close,save,sells,cost}:{item:Item,categories:string[],close:()=>void,sells:boolean,cost?:number|null,save:(values:{name:string,category:string,quantity:number,price:number,extra:Extra[],unlimited?:boolean},cost?:number)=>Promise<void>}){
 const [extra,set]=useState(item.extra)
 const [busy,wait]=useState(false)
 const [unlimited,endless]=useState(!!item.unlimited)
 const [category,type]=useState(item.category)
 const change=(i:number,part:Partial<Extra>)=>set(extra.map((e,j)=>j===i?{...e,...part}:e))
 // Un clic fuera o Esc no debe tirar lo capturado sin preguntar.
 const dirty=useRef(false)
 const leave=async()=>{if(!dirty.current||await ask('¿Descartar los cambios sin guardar?'))close()}
 return <Modal title={item.code?'Editar '+item.code:'Nuevo'} close={()=>void leave()}><form className="stock-form" onInput={()=>dirty.current=true} onSubmit={async e=>{
  e.preventDefault()
  const data=new FormData(e.currentTarget)
  const text=(name:string)=>String(data.get(name)??'')
  wait(true)
  try{await save({name:text('name'),category:text('category'),quantity:unlimited?0:Number(text('quantity')),price:cents(text('price')),extra,unlimited},text('cost')?cents(text('cost')):undefined);close()}
  catch(error){problem(error);wait(false)}
 }}>
  <label>Nombre<input required name="name" maxLength={80} defaultValue={item.name}/></label>
  <label>Categoría<Suggest options={categories} value={category} pick={type} required={sells} name="category" maxLength={40} placeholder="Escribe una o elige"/></label>
  {sells&&<label className="check"><input type="checkbox" checked={unlimited} onChange={e=>endless(e.target.checked)}/>No lleva existencia (servicios, clases, rentas)</label>}
  <div className="pair">
   {!unlimited&&<label>Cantidad<input required name="quantity" type="number" min="0" step="1" defaultValue={item.quantity}/></label>}
   <label>{sells?'Precio de venta (MXN)':'Precio (MXN)'}<input required name="price" type="number" min="0" step="0.01" inputMode="decimal" defaultValue={item.code?item.price/100:''}/></label>
  </div>
  {cost!==null&&<label>Costo de compra (MXN)<input name="cost" type="number" min="0" step="0.01" inputMode="decimal" defaultValue={cost===undefined?'':cost/100} placeholder="Lo que te cuesta a ti"/></label>}
  {extra.map((field,i)=><div className="extra-row" key={i}>
   <input aria-label={'Nombre del campo extra '+(i+1)} placeholder="Campo (ej. Marca)" maxLength={40} value={field.label} onChange={e=>change(i,{label:e.target.value})}/>
   <input aria-label={'Valor del campo extra '+(i+1)} placeholder="Dato (ej. Hoyt)" maxLength={300} value={field.value} onChange={e=>change(i,{value:e.target.value})}/>
   <button type="button" className="soft" onClick={()=>{dirty.current=true;set(extra.filter((_,j)=>j!==i))}}>Quitar</button>
  </div>)}
  <button type="button" className="soft self-start" disabled={extra.length>=20} onClick={()=>set([...extra,{label:'',value:''}])}><Plus size={16}/>Campo extra</button>
  <footer className="actions"><button type="button" className="soft" onClick={()=>void leave()}>Cancelar</button><button className="primary" disabled={busy}>{busy?'Guardando…':'Guardar'}</button></footer>
 </form></Modal>
}

// Lista con alta, edición y baja; la comparten las cosas de la academia y los productos.
function Catalog({group,prefix,add,refresh}:{group:'inventory'|'products',prefix:string,add:string,refresh:()=>void}){
 const [draft,edit]=useState<Item>()
 const [query,search]=useState('')
 const [category,pick]=useState('')
 const [inactive,view]=useState(false)
 const access=rights(currentRole())
 const stock=readStock(group)
 // El costo de compra solo lo ven el Dueño y Consulta.
 const costs=group==='products'&&access.finance?readCosts():undefined
 const costOf=(id:string)=>costs?.[id]?.at(-1)?.[1]
 const categories=categoriesOf(stock.items)
 const term=clean(query)
 const items=stock.items.filter(x=>!!x.inactive===inactive&&(!category||x.category===category)&&
  clean([x.code,x.name,x.category,...x.extra.flatMap(e=>[e.label,e.value])].join(' ')).includes(term))
  .sort((a,b)=>a.name.localeCompare(b.name,'es'))
 // Si alguien cambió el registro mientras se editaba, no se pisa.
 const untouched=(item:Item)=>{
  const fresh=readStock(group)
  if(JSON.stringify(fresh.items.find(x=>x.id===item.id))!==JSON.stringify(item.code?item:undefined))throw Error('El registro cambió. Vuelve a abrirlo.')
  return fresh
 }
 return <section>
  {draft&&<ItemForm item={draft} categories={categories} close={()=>edit(undefined)} sells={group==='products'} cost={costs?costOf(draft.id):null} save={async(values,cost)=>{
   const today=dateKey(new Date())
   await commit(()=>[saveStock(group,saveItem(untouched(draft),prefix,{id:draft.id,...values},today)),
    ...costs&&cost!==undefined&&cost!==costOf(draft.id)?[saveCosts(setCost(readCosts(),draft.id,cost,today))]:[]])
   refresh()
  }}/>}
  <div className="filters">
   <input type="search" aria-label="Buscar" placeholder="Buscar por nombre, ID o dato" value={query} onChange={e=>search(e.target.value)}/>
   <select aria-label="Categoría" value={category} onChange={e=>pick(e.target.value)}><option value="">Todas las categorías</option>{categories.map(c=><option key={c}>{c}</option>)}</select>
   <button className="primary" onClick={()=>edit({id:crypto.randomUUID(),code:'',name:'',category,quantity:1,price:0,history:[],extra:[]})}><Plus size={17}/>{add}</button>
  </div>
  {group==='products'&&<div className="chips" role="group" aria-label="Estado">
   {[false,true].map(off=><button type="button" key={String(off)} aria-pressed={inactive===off} onClick={()=>view(off)}>{off?'Inactivos':'Activos'} ({stock.items.filter(x=>!!x.inactive===off).length})</button>)}
  </div>}
  <PaginatedList compact items={items} resetKey={term+category+inactive} label={group==='products'?'Productos':'Cosas'}>{page=><ul className="stock-list">
   {page.map(item=><li key={item.id}>
    <div className="stock-main">
     <span className="stock-code">{item.code}</span>
     <strong>{item.name}</strong>
     <small>{item.category||'Sin categoría'}</small>
    </div>
    <div className="stock-numbers"><strong>{money(item.price)}</strong>{costOf(item.id)!==undefined&&<small className="block">Costo {money(costOf(item.id)!)} · gana {money(item.price-costOf(item.id)!)}</small>}{group==='products'?<small className={available(item)?'':'sold-out'}>{item.unlimited?'Sin existencia que contar':item.quantity?item.quantity+' disponibles':'Agotado'}</small>:<small>Cantidad: {item.quantity}</small>}</div>
    {!!item.extra.length&&<dl>{item.extra.map((e,i)=><div key={i}><dt>{e.label||'Dato'}</dt><dd>{e.value}</dd></div>)}</dl>}
    {!!item.history.length&&<details><summary>Precios anteriores</summary><ul>{[...item.history].reverse().map((h,i)=><li key={i}>{money(h.price)} · hasta {shortDay(h.date)}</li>)}</ul></details>}
    <div className="stock-actions">
     <button className="soft" onClick={()=>edit(item)}>Editar</button>
     {group==='products'&&<button className="soft" onClick={()=>commit(()=>[saveStock(group,setActive(untouched(item),item.id,inactive))]).then(refresh).catch(problem)}>{inactive?'Activar':'Inactivar'}</button>}
     {access.remove&&<button className="text-red-700" onClick={async()=>{
      if(!await ask('¿Eliminar '+item.code+' · '+item.name+'? Esta acción no se puede deshacer.'))return
      commit(()=>[saveStock(group,removeItem(untouched(item),item.id))]).then(refresh).catch(problem)
     }}>Eliminar</button>}
    </div>
   </li>)}
  </ul>}</PaginatedList>
  {!items.length&&<p className="empty">{inactive&&!term&&!category?'No hay productos inactivos.':stock.items.length?'Sin coincidencias.':'Todavía no hay nada registrado.'}</p>}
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
 const valid=Number.isInteger(pieces)&&pieces>=1&&pieces<=available(item)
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
     return [saveStock('products',next.stock),saveSales(day,next.sales)]
    },true)
    close()
   }catch(error){problem(error);close()}
  }}>
   <div className="sell-fields">
    <label>Piezas<input type="number" min="1" max={item.unlimited?undefined:item.quantity} step="1" required value={quantity} onChange={e=>type(e.target.value)}/></label>
    <label>Pagó con<select value={method} onChange={e=>pay(e.target.value)}>{ways.map(w=><option key={w}>{w}</option>)}</select></label>
   </div>
   <p>Total: <strong>{money(valid?pieces*item.price:0)}</strong>{!item.unlimited&&' · quedan '+item.quantity}</p>
   <div className="actions">
    <button type="button" className="soft" disabled={fired} onClick={close}>Cancelar</button>
    <button className="primary" disabled={!valid||fired}>Aceptar venta</button>
   </div>
  </form>
 </dialog>
}

export function SalesDay({day,canVoid,refresh}:{day:string,canVoid?:boolean,refresh?:()=>void}){
 const sales=readSales(day),sum=totals(sales)
 const tickets=new Set(sales.filter(s=>!s.voided).map(s=>s.ticket??s.id)).size
 return <>
  <div className="day-totals">
   <div><span>Ventas</span><p>{tickets}</p></div>
   <div><span>Piezas</span><p>{sum.pieces}</p></div>
   <div><span>Dinero vendido</span><p>{money(sum.cents)}</p><small>{Object.entries(sum.methods).map(([name,amount])=>name+' '+money(amount)).join(' · ')}</small></div>
  </div>
  <PaginatedList compact items={[...sales].reverse()} resetKey={day} label="Ventas">{page=><div className="sales-table" role="table" aria-label="Ventas del día">
   <div role="row" className="sales-head"><span role="columnheader">Cant.</span><span role="columnheader">Producto</span><span role="columnheader">Hora · ID · Pago</span><span role="columnheader">Total</span><span role="columnheader"/></div>
   {page.map(sale=><div role="row" key={sale.id} className={sale.voided?'voided':''}>
    <span role="cell" className="qty">{sale.quantity}</span>
    <strong role="cell">{sale.name}</strong>
    <small role="cell">{sale.time} · {sale.code} · {sale.method}{sale.voided?' · Anulada':''}</small>
    <span role="cell" className="sale-amount">{money(sale.quantity*sale.price-(sale.discount??0))}</span>
    <span role="cell">{canVoid&&!sale.voided&&!sale.account&&<button className="text-red-700" onClick={async()=>{
     if(!await ask('¿Anular la venta de '+sale.quantity+' × '+sale.name+'? Las piezas regresan a la tienda.'))return
     commit(()=>{
      const next=voidSale(readStock('products'),readSales(day),sale.id)
      return [saveStock('products',next.stock),saveSales(day,next.sales)]
     },true).then(()=>refresh?.()).catch(problem)
    }}>Anular</button>}</span>
   </div>)}
  </div>}</PaginatedList>
  {!sales.length&&<p className="empty">Sin ventas este día.</p>}
 </>
}

// Módulo Inventario: aquí se dan de alta, se editan y se eliminan los productos de la tienda.
export function Products(){
 const [,set]=useState(0)
 return <main className="directory" id="productos">
  <div className="heading"><h1>Inventario</h1></div>
  <small>Los productos que se venden en la tienda. El ID se asigna solo.</small>
  <Catalog group="products" prefix="PR" add="Agregar producto" refresh={()=>set(n=>n+1)}/>
 </main>
}

type Tab='vender'|'carrito'|'ventas'|'ajustes'

export function Shop(){
 const [,set]=useState(0)
 const refresh=()=>set(n=>n+1)
 const [picked,show]=useState<Tab>('vender')
 const [selling,choose]=useState<Item>()
 const [cart,fill]=useState<Pick[]>([])
 const inCart=(id:string)=>cart.find(x=>x.product===id)?.quantity??0
 const add=(id:string)=>fill(inCart(id)?cart.map(x=>x.product===id?{...x,quantity:x.quantity+1}:x):[...cart,{product:id,quantity:1}])
 const less=(id:string)=>fill(inCart(id)>1?cart.map(x=>x.product===id?{...x,quantity:x.quantity-1}:x):cart.filter(x=>x.product!==id))
 const {finance:owner,credit}=rights(currentRole())
 const carting=has('carrito')
 const {items}=readStock('products')
 const pieces=cart.reduce((n,x)=>n+x.quantity,0)
 const subtotal=cart.reduce((n,x)=>n+x.quantity*(items.find(i=>i.id===x.product)?.price??0),0)
 // En el celular se esconde la segunda palabra para que cada pestaña quepa en un renglón.
 const tabs:[Tab,ReactNode][]=[['vender','Vender']]
 if(carting)tabs.push(['carrito',pieces?'Carrito ('+pieces+')':'Carrito'])
 tabs.push(['ventas',<>Ventas{credit&&<span className="long"> y cuentas</span>}</>])
 if(owner&&(has('reporte')||has('descuentos')))tabs.push(['ajustes',<><span className="long">Reporte y </span><span className="cap">ajustes</span></>])
 const tab=tabs.some(([id])=>id===picked)?picked:'vender'
 return <main className="directory" id="tienda">
  <div className="heading"><h1>Tienda</h1></div>
  <small>Las ventas se anotan a mano; la aplicación no cobra ni se conecta a la terminal.</small>
  <Tabs label="Partes de la tienda" value={tab} options={tabs} pick={show}/>
  {tab==='vender'&&<div>
   <Counter action={item=>carting
    ?inCart(item.id)?<span className="card-stepper">
      <button aria-label={'Una menos de '+item.name} onClick={()=>less(item.id)}>−</button>
      <b key={inCart(item.id)} aria-label={'En el carrito: '+inCart(item.id)}>{inCart(item.id)}</b>
      <button aria-label={'Una más de '+item.name} disabled={inCart(item.id)>=available(item)} onClick={()=>add(item.id)}>+</button>
     </span>
     :<button className="primary" disabled={!available(item)} onClick={()=>add(item.id)}>+ Agregar</button>
    :<button className="primary" disabled={!available(item)} onClick={()=>choose(item)}>Vender</button>}/>
   {carting&&!!pieces&&<button className="primary cart-jump" onClick={()=>{show('carrito');window.scrollTo(0,0)}}>Ver carrito · {pieces} {pieces===1?'pieza':'piezas'} · {money(subtotal)}</button>}
  </div>}
  {/* El carrito se oculta sin desmontarse, para no perder el descuento elegido. */}
  {carting&&<div hidden={tab!=='carrito'} className="pos-cart"><Cart cart={cart} set={fill} owner={owner} done={refresh}/></div>}
  {tab==='ventas'&&<div className="stack">
   <Tickets owner={owner} refresh={refresh}/>
   {has('cuentas')&&credit&&<Debts owner={owner} refresh={refresh}/>}
  </div>}
  {tab==='ajustes'&&<div className="stack">
   {has('reporte')&&<MonthReport/>}
   {has('descuentos')&&<section><h2>Descuento de empleado</h2>
    <form className="stock-actions" onSubmit={e=>{e.preventDefault();const value=Number(new FormData(e.currentTarget).get('employee'));commit(()=>[saveEmployeeDiscount(value)]).then(refresh).catch(problem)}}>
     <label>Porcentaje (%) <input className="discount-input" key={employeeDiscount()} name="employee" type="number" min="0" max="100" step="1" required defaultValue={employeeDiscount()}/></label>
     <button className="soft">Guardar</button>
    </form>
   </section>}
  </div>}
  {selling&&<SellDialog item={selling} close={()=>{choose(undefined);refresh()}}/>}
 </main>
}
