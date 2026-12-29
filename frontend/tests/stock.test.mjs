import test from 'node:test'
import assert from 'node:assert/strict'
import {parseStock,saveItem,removeItem,sell,voidSale,totals,cents,categoriesOf} from '../src/stock.ts'

const draft={name:' Cuerda ',category:'Refacciones',quantity:5,price:25000,extra:[{label:'Marca',value:'Hoyt'},{label:' ',value:''}]}
const one=()=>saveItem(parseStock(null),'PR',{id:'a',...draft},'2026-12-29')

test('cada cosa recibe un ID consecutivo que no se repite aunque se borre',()=>{
 let stock=one()
 assert.equal(stock.items[0].code,'PR-0001')
 assert.equal(stock.items[0].name,'Cuerda')
 assert.deepEqual(stock.items[0].extra,[{label:'Marca',value:'Hoyt'}])
 stock=removeItem(stock,'a')
 stock=saveItem(stock,'PR',{id:'b',...draft},'2026-12-29')
 assert.equal(stock.items[0].code,'PR-0002')
})
test('al cambiar el precio se guarda el anterior con su fecha',()=>{
 let stock=saveItem(one(),'PR',{id:'a',...draft,price:30000},'2027-01-05')
 assert.deepEqual(stock.items[0].history,[{price:25000,date:'2027-01-05'}])
 assert.equal(stock.items[0].code,'PR-0001')
 stock=saveItem(stock,'PR',{id:'a',...draft,price:30000,quantity:9},'2027-01-06')
 assert.equal(stock.items[0].history.length,1)
 assert.equal(stock.items[0].quantity,9)
})
test('no acepta nombre vacío, cantidades fraccionarias ni negativos',()=>{
 for(const bad of [{name:'  '},{quantity:-1},{quantity:1.5},{price:-1},{price:NaN}])
  assert.throws(()=>saveItem(parseStock(null),'PR',{id:'a',...draft,...bad},'2026-12-29'))
})
const sale={id:'s1',product:'a',quantity:2,method:'Efectivo',time:'10:00'}
test('vender descuenta la existencia y guarda el precio de ese momento',()=>{
 const {stock,sales}=sell(one(),[],sale)
 assert.equal(stock.items[0].quantity,3)
 assert.deepEqual(sales,[{...sale,code:'PR-0001',name:'Cuerda',price:25000}])
 assert.throws(()=>sell(one(),[],{...sale,quantity:6}),/quedan 5/i)
 assert.throws(()=>sell(one(),[],{...sale,quantity:0}))
 assert.throws(()=>sell(one(),[],{...sale,product:'x'}))
})
test('anular regresa las piezas, una sola vez',()=>{
 const sold=sell(one(),[],sale)
 const back=voidSale(sold.stock,sold.sales,'s1')
 assert.equal(back.stock.items[0].quantity,5)
 assert.equal(back.sales[0].voided,true)
 assert.throws(()=>voidSale(back.stock,back.sales,'s1'))
 // El producto ya no existe: la venta se anula igual.
 assert.equal(voidSale(removeItem(sold.stock,'a'),sold.sales,'s1').sales[0].voided,true)
})
test('el total del día no cuenta lo anulado y separa por forma de pago',()=>{
 const rows=[{quantity:2,price:25000,method:'Efectivo'},{quantity:1,price:10000,method:'Transferencia'},{quantity:4,price:10000,method:'Efectivo',voided:true}]
 assert.deepEqual(totals(rows),{pieces:3,cents:60000,methods:{Efectivo:50000,Transferencia:10000}})
})
test('los precios se capturan en pesos y se guardan en centavos',()=>{
 assert.equal(cents('250'),25000)
 assert.equal(cents('19.99'),1999)
 assert.ok(Number.isNaN(cents('')))
 assert.deepEqual(categoriesOf([{category:'B'},{category:''},{category:'A'},{category:'B'}]),['A','B'])
})
