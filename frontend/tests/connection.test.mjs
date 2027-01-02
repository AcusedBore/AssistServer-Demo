import test from 'node:test'
import assert from 'node:assert/strict'
import {due,reachable} from '../src/offline/connection.ts'

test('con señal pero sin internet, la comprobación se rinde en vez de esperar para siempre',async()=>{
 // Como un teléfono con barras pero sin datos: la petición nunca contesta.
 const hung=(_url,{signal})=>new Promise((_ok,no)=>signal.addEventListener('abort',()=>no(new Error('abort'))))
 const alive=setTimeout(()=>{},2000)
 assert.equal(await reachable(hung,50),false)
 clearTimeout(alive)
})
test('solo hay conexión si el servidor contesta bien',async()=>{
 assert.equal(await reachable(async()=>({ok:true})),true)
 assert.equal(await reachable(async()=>({ok:false})),false)
 assert.equal(await reachable(async()=>{throw new Error('sin red')}),false)
})
test('se sigue preguntando aunque todo parezca bien',()=>{
 assert.equal(due(false,19000,0),false)
 assert.equal(due(false,20000,0),true)
 // Ya sin conexión se pregunta en cada vuelta para avisar pronto del regreso.
 assert.equal(due(true,5000,0),true)
})
