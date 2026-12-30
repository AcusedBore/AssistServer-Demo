// Inventario de la academia y ventas manuales. Precios en centavos.
export type Extra={label:string,value:string}
export type Item={id:string,code:string,name:string,category:string,quantity:number,price:number,
 history:{price:number,date:string}[],extra:Extra[],
 // Servicios que no se agotan y productos que ya no se ofrecen.
 unlimited?:boolean,inactive?:boolean}
export type Stock={next:number,items:Item[]}
export type Draft=Pick<Item,'id'|'name'|'category'|'quantity'|'price'|'extra'|'unlimited'>
export type Sale={id:string,product:string,code:string,name:string,quantity:number,price:number,method:string,time:string,voided?:boolean,
 discount?:number,ticket?:string,account?:string}

export const parseStock=(raw:string|null):Stock=>raw?JSON.parse(raw):{next:1,items:[]}
export const cents=(text:string)=>text.trim()?Math.round(Number(text)*100):NaN
export const categoriesOf=(items:{category:string}[])=>[...new Set(items.map(x=>x.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'))

export function byCategory<T extends {name:string,category:string}>(items:T[]):[string,T[]][]{
 const list=(title:string,category:string):[string,T[]]=>[title,items.filter(x=>x.category===category).sort((a,b)=>a.name.localeCompare(b.name,'es'))]
 const groups=categoriesOf(items).map(c=>list(c,c))
 return items.some(x=>!x.category)?[...groups,list('Sin categoría','')]:groups
}

const whole=(n:number,min=0)=>Number.isSafeInteger(n)&&n>=min

export function saveItem(stock:Stock,prefix:string,draft:Draft,today:string):Stock{
 const name=draft.name.trim()
 if(!name)throw Error('Escribe un nombre.')
 // Lo que se vende se acomoda por categoría.
 if(prefix==='PR'&&!draft.category.trim())throw Error('Escribe una categoría.')
 if(!whole(draft.quantity))throw Error('La cantidad debe ser un número entero, cero o más.')
 if(!whole(draft.price))throw Error('Escribe un precio de cero o más.')
 const old=stock.items.find(x=>x.id===draft.id)
 const item:Item={
  id:draft.id,code:old?.code??prefix+'-'+String(stock.next).padStart(4,'0'),
  name,category:draft.category.trim(),quantity:draft.quantity,price:draft.price,
  history:old?old.price===draft.price?old.history:[...old.history,{price:old.price,date:today}]:[],
  extra:draft.extra.map(e=>({label:e.label.trim(),value:e.value.trim()})).filter(e=>e.label||e.value),
  ...draft.unlimited?{unlimited:true}:{},...old?.inactive?{inactive:true}:{}
 }
 return {next:old?stock.next:stock.next+1,items:old?stock.items.map(x=>x.id===item.id?item:x):[...stock.items,item]}
}
export const removeItem=(stock:Stock,id:string):Stock=>({...stock,items:stock.items.filter(x=>x.id!==id)})

export const available=(item:Item)=>item.unlimited?Infinity:item.quantity
export function setActive(stock:Stock,id:string,active:boolean):Stock{
 return {...stock,items:stock.items.map(({inactive,...x})=>x.id===id?active?x:{...x,inactive:true}:{...x,...inactive?{inactive}:{}})}
}
const move=(stock:Stock,id:string,change:number):Stock=>({...stock,items:stock.items.map(x=>x.id===id&&!x.unlimited?{...x,quantity:x.quantity+change}:x)})

export function sell(stock:Stock,sales:Sale[],order:{id:string,product:string,quantity:number,method:string,time:string}){
 const item=stock.items.find(x=>x.id===order.product)
 if(!item)throw Error('Ese producto ya no está en la tienda.')
 if(!whole(order.quantity,1))throw Error('Escribe cuántas piezas se venden.')
 if(item.inactive)throw Error(item.name+' está inactivo.')
 if(order.quantity>available(item))throw Error('No alcanza: quedan '+item.quantity+'.')
 // Se copia el nombre y el precio: la venta no cambia aunque después se edite el producto.
 const sale:Sale={...order,code:item.code,name:item.name,price:item.price}
 return {stock:move(stock,item.id,-order.quantity),sales:[...sales,sale]}
}
export function voidSale(stock:Stock,sales:Sale[],id:string){
 const sale=sales.find(x=>x.id===id)
 if(!sale||sale.voided)throw Error('Esa venta ya no se puede anular.')
 if(sale.account)throw Error('Esta venta es de una cuenta: cancela la cuenta.')
 return {stock:move(stock,sale.product,sale.quantity),sales:sales.map(x=>x.id===id?{...x,voided:true}:x)}
}
export function totals(sales:{quantity:number,price:number,method:string,voided?:boolean,discount?:number}[]){
 const result={pieces:0,cents:0,methods:{} as Record<string,number>}
 for(const sale of sales){
  if(sale.voided)continue
  const amount=sale.quantity*sale.price-(sale.discount??0)
  result.pieces+=sale.quantity;result.cents+=amount
  result.methods[sale.method]=(result.methods[sale.method]??0)+amount
 }
 return result
}
