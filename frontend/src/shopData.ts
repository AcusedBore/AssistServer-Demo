// Lectura de la tienda desde la memoria; la comparten las pantallas y el reporte.
import {store} from './memory'
import {base} from './scope'
import {parseStock,type Sale,type Stock} from './stock'
import type {Account,Costs} from './shop'
import type {Change} from './cloud'

const read=<T>(name:string,empty:T):T=>{const raw=store.getItem(base+name);return raw?JSON.parse(raw):empty}
const change=(name:string,value:unknown):Change=>[base+name,JSON.stringify(value)]

export const money=(n:number)=>(n/100).toLocaleString('es-MX',{style:'currency',currency:'MXN'})
export const ways=['Efectivo','Transferencia','Tarjeta de débito','Tarjeta de crédito','Otro']
export const shortDay=(day:string)=>day.split('-').reverse().join('/')
export const readStock=(group:'inventory'|'products'):Stock=>parseStock(store.getItem(base+group+'.v1'))
export const saveStock=(group:'inventory'|'products',stock:Stock)=>change(group+'.v1',stock)
export const readSales=(day:string)=>read<Sale[]>('sales.v1.'+day,[])
export const saveSales=(day:string,sales:Sale[])=>change('sales.v1.'+day,sales)
export const readAccounts=()=>read<Account[]>('accounts.v1',[])
export const saveAccounts=(accounts:Account[])=>change('accounts.v1',accounts)
export const readCosts=()=>read<Costs>('costs.v1',{})
export const saveCosts=(costs:Costs)=>change('costs.v1',costs)
export const employeeDiscount=()=>read<{employee:number}>('shop.v1',{employee:0}).employee
export const saveEmployeeDiscount=(employee:number)=>change('shop.v1',{employee})
// month puede ser '2026-12' o vacío para traer todos los días.
export function monthSales(month:string){
 const days:Record<string,Sale[]>={},prefix=base+'sales.v1.'+month
 for(let i=0;i<store.length;i++){
  const key=store.key(i)!
  if(key.startsWith(prefix))days[key.slice(base.length+'sales.v1.'.length)]=JSON.parse(store.getItem(key)!)
 }
 return days
}
