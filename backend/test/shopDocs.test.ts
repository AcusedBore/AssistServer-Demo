import test from 'node:test'
import assert from 'node:assert/strict'
import {canReadDoc,checkDoc} from '../src/docs.js'
import type {Role} from '../src/permissions.js'

const today='2026-12-29'
const item={id:'a',code:'PR-0001',name:'Cuerda',category:'Refacciones',quantity:5,price:25000,history:[],extra:[]}
const list=(items:unknown[],next=2)=>({next,items})
const sale={id:'s1',product:'a',code:'PR-0001',name:'Cuerda',quantity:1,price:25000,method:'Efectivo',time:'10:00'}
const status=(role:Role,key:string,before:unknown,after:unknown)=>{
 try{checkDoc(role,key,before,after,today);return 200}catch(error){return (error as {status:number}).status}
}

test('el entrenador no ve inventario, productos ni ventas',()=>{
 for(const key of ['inventory.v1','products.v1','sales.v1.'+today]){
  assert.equal(canReadDoc('coach',key,today),false)
  assert.equal(status('coach',key,undefined,key.startsWith('sales.')?[]:list([])),403)
 }
})
test('el administrador ve solo las ventas de hoy; dueño y consulta ven todas',()=>{
 assert.equal(canReadDoc('admin','sales.v1.'+today,today),true)
 assert.equal(canReadDoc('admin','sales.v1.2026-12-28',today),false)
 assert.equal(canReadDoc('owner','sales.v1.2026-12-28',today),true)
 assert.equal(canReadDoc('viewer','sales.v1.2026-12-28',today),true)
 assert.equal(status('viewer','products.v1',undefined,list([item])),403)
})
test('el administrador agrega y edita productos, pero no elimina ni reinicia los ID',()=>{
 for(const key of ['inventory.v1','products.v1']){
  assert.equal(status('admin',key,undefined,list([item])),200)
  assert.equal(status('admin',key,list([item]),list([{...item,price:30000}])),200)
  assert.equal(status('admin',key,list([item]),list([])),403)
  assert.equal(status('owner',key,list([item]),list([])),200)
  assert.equal(status('owner',key,list([item],5),list([item],2)),400)
 }
})
test('no se guardan existencias negativas, precios raros ni ID repetidos',()=>{
 for(const bad of [{...item,quantity:-1},{...item,quantity:1.5},{...item,price:-1},{...item,name:' '}])
  assert.equal(status('owner','products.v1',undefined,list([bad])),400)
 assert.equal(status('owner','products.v1',undefined,list([item,item])),400)
 assert.equal(status('owner','products.v1',undefined,[item]),400)
})
test('el administrador registra ventas de hoy y no altera las hechas',()=>{
 const key='sales.v1.'+today
 assert.equal(status('admin',key,undefined,[sale]),200)
 assert.equal(status('admin',key,[sale],[sale,{...sale,id:'s2'}]),200)
 assert.equal(status('admin',key,[sale],[]),403)
 assert.equal(status('admin',key,[sale],[{...sale,voided:true}]),403)
 assert.equal(status('admin','sales.v1.2026-12-28',undefined,[sale]),403)
 assert.equal(status('owner',key,[sale],[{...sale,voided:true}]),200)
 assert.equal(status('owner',key,undefined,[{...sale,quantity:0}]),400)
})
