import test from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {memory} from './support.js'
import {abrir} from './ver.js'
import {Store,type User} from '../src/store.js'
import {backup,type Shelf} from '../src/backup.js'

const boss:User={id:'00000000-0000-4000-8000-000000000001',role:'superadmin',name:'Jefa',academyId:null,acting:null}

async function copies(){
 const days=new Map<string,string[]>(),master=randomBytes(32),source=await memory(),store=new Store(source.db,master)
 const shelf:Shelf={list:async()=>[...days.keys()].sort(),read:async d=>days.get(d),
  write:async(d,parts)=>{days.set(d,parts)},remove:async d=>{days.delete(d)}}
 const {id}=await store.createAcademy(boss,'Academia de ayer')
 await store.addAccount(id,'owner','Persona Dueña','duena@ejemplo.test','clave-de-prueba-123')
 await backup(source.db,master,shelf,new Date('2026-12-29T10:00:00Z'))
 await store.createAcademy(boss,'Academia de hoy')
 await backup(source.db,master,shelf,new Date('2026-12-30T10:00:00Z'))
 return {shelf,master}
}

test('ver abre la copia del día pedido y deja entrar con la cuenta de esa copia',async()=>{
 const {shelf,master}=await copies()
 const copy=await abrir(shelf,master,'2026-12-29')
 assert.equal(copy.day,'2026-12-29')
 assert.equal(copy.academies,1)
 await copy.app.listen(0,'127.0.0.1')
 try{
  const response=await fetch(await copy.app.getUrl()+'/api/login',{method:'POST',
   headers:{'content-type':'application/json',origin:'http://localhost:5173'},
   body:JSON.stringify({email:'duena@ejemplo.test',password:'clave-de-prueba-123'})})
  assert.equal(response.status,200)
 }finally{await copy.app.close()}
})

test('ver sin fecha abre la copia más reciente, y con una que no existe dice cuáles hay',async()=>{
 const {shelf,master}=await copies()
 const copy=await abrir(shelf,master)
 assert.deepEqual([copy.day,copy.academies],['2026-12-30',2])
 await assert.rejects(abrir(shelf,master,'2026-01-01'),/2026-12-29, 2026-12-30/)
})
