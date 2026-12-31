import test from 'node:test'
import assert from 'node:assert/strict'
import {generateKeyPairSync,randomBytes} from 'node:crypto'
import {memory} from './support.js'
import {Store,type User} from '../src/store.js'
import {backup,restore,type Shelf} from '../src/backup.js'
import {firestore} from '../src/firestore.js'
import {handler} from '../src/http.js'

function shelf(){
 const days=new Map<string,string[]>()
 const s:Shelf={list:async()=>[...days.keys()].sort(),read:async d=>days.get(d),
  write:async(d,parts)=>{days.set(d,parts)},remove:async d=>{days.delete(d)}}
 return {...s,days}
}
const boss:User={id:'00000000-0000-4000-8000-000000000001',role:'superadmin',name:'Jefa',academyId:null,acting:null}

async function filled(){
 const master=randomBytes(32),source=await memory(),store=new Store(source.db,master)
 const {id}=await store.createAcademy(boss,'Academia Respaldo')
 await store.addAccount(id,'owner','Persona Dueña','duena@ejemplo.test','clave-de-prueba-123')
 const academy=await store.academy(id)
 await store.saveDocs(academy!,[{key:'payments.v1',version:0,value:[{id:'p1',amount:700}]}],()=>{})
 return {master,source,store,id}
}

test('el respaldo restaura academias, cuentas y registros en una base vacía',async()=>{
 const {master,source,id}=await filled(),s=shelf()
 assert.deepEqual(await backup(source.db,master,s,new Date('2026-12-30T10:00:00Z')),{status:'ok',day:'2026-12-30',made:true})
 const target=await memory()
 await target.asAdmin()
 await restore(target.db,master,s,'2026-12-30')
 await target.asServer()
 const copy=new Store(target.db,master)
 assert.equal((await copy.academy(id))!.name,'Academia Respaldo')
 assert.deepEqual((await copy.users(id)).map(u=>u.email),['duena@ejemplo.test'])
 assert.deepEqual((await copy.docs((await copy.academy(id))!)).find(d=>d.key==='payments.v1')!.value,[{id:'p1',amount:700}])
 assert.ok(await copy.login('duena@ejemplo.test','clave-de-prueba-123'))
})

test('lo que sale de la base no se puede leer sin la llave',async()=>{
 const {master,source,id}=await filled(),s=shelf()
 await backup(source.db,master,s,new Date('2026-12-30T10:00:00Z'))
 const stored=s.days.get('2026-12-30')!.join('')
 assert.ok(!Buffer.from(stored,'base64').toString('latin1').includes(id))
 const target=await memory()
 await target.asAdmin()
 await assert.rejects(restore(target.db,randomBytes(32),s,'2026-12-30'))
})

test('una copia al día y solo las últimas siete',async()=>{
 const {master,source,store}=await filled(),s=shelf()
 for(let day=1;day<=9;day++){
  await store.createAcademy(boss,'Academia '+day)
  await backup(source.db,master,s,new Date(Date.UTC(2026,0,day)))
 }
 assert.deepEqual((await backup(source.db,master,s,new Date(Date.UTC(2026,0,9,20)))).made,false)
 assert.deepEqual(await s.list(),[3,4,5,6,7,8,9].map(d=>'2026-01-0'+d))
})

test('sin cambios en los datos no guarda otra copia, aunque alguien entre a la página',async()=>{
 const {master,source,store,id}=await filled(),s=shelf()
 await store.addAccount(id,'admin','Persona Admin','admin@ejemplo.test','clave-de-prueba-123')
 await backup(source.db,master,s,new Date('2026-12-01T10:00:00Z'))
 assert.ok(await store.login('duena@ejemplo.test','clave-de-prueba-123'))
 await store.enter(boss,'ficha-de-prueba',id)
 assert.deepEqual(await backup(source.db,master,s,new Date('2026-12-02T10:00:00Z')),{status:'ok',day:'2026-12-02',made:false})
 assert.deepEqual(await s.list(),['2026-12-01'])
})

test('volver a guardar lo mismo no cuenta como cambio',async()=>{
 const {master,source,store,id}=await filled(),s=shelf()
 await backup(source.db,master,s,new Date('2026-12-01T10:00:00Z'))
 const academy=(await store.academy(id))!
 const [doc]=(await store.docs(academy)).filter(d=>d.key==='payments.v1')
 await store.saveDocs(academy,[{key:'payments.v1',version:doc.version,value:doc.value}],()=>{})
 assert.equal((await backup(source.db,master,s,new Date('2026-12-02T10:00:00Z'))).made,false)
})

test('un cambio en los datos sí guarda una copia nueva',async()=>{
 const {master,source,store,id}=await filled(),s=shelf()
 await backup(source.db,master,s,new Date('2026-12-01T10:00:00Z'))
 const academy=(await store.academy(id))!
 const [doc]=(await store.docs(academy)).filter(d=>d.key==='payments.v1')
 await store.saveDocs(academy,[{key:'payments.v1',version:doc.version,value:[{id:'p1',amount:900}]}],()=>{})
 assert.equal((await backup(source.db,master,s,new Date('2026-12-02T10:00:00Z'))).made,true)
 assert.deepEqual(await s.list(),['2026-12-01','2026-12-02'])
})

test('si la última copia no se puede abrir, guarda una nueva',async()=>{
 const {master,source}=await filled(),s=shelf()
 await s.write('2026-12-01',['dañada'])
 assert.equal((await backup(source.db,master,s,new Date('2026-12-02T10:00:00Z'))).made,true)
})

test('no restaura encima de una base con datos',async()=>{
 const {master,source}=await filled(),s=shelf()
 await backup(source.db,master,s,new Date('2026-12-30T10:00:00Z'))
 await source.asAdmin()
 await assert.rejects(restore(source.db,master,s,'2026-12-30'),/vacía/)
})

test('la ruta avisa si no hay respaldo configurado',async()=>{
 const {store}=await filled()
 const call=(run?:()=>Promise<unknown>)=>handler(store,{origin:'http://localhost:5173',secureCookie:false,backup:run})(new Request('http://localhost:5173/api/respaldo'))
 assert.equal((await call()).status,503)
 assert.equal((await call(async()=>({status:'ok'}))).status,200)
})

test('Firestore: guarda las partes antes del índice y las lee de vuelta',async()=>{
 const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048,privateKeyEncoding:{type:'pkcs8',format:'pem'},publicKeyEncoding:{type:'spki',format:'pem'}})
 const docs=new Map<string,any>(),writes:string[]=[]
 const fake=async(input:any,init:any={})=>{
  const url=new URL(String(input))
  if(url.host==='oauth2.googleapis.com')return Response.json({access_token:'ficha',expires_in:3600})
  assert.equal(init.headers.Authorization,'Bearer ficha')
  const path=url.pathname.split('/documents/')[1],method=init.method??'GET'
  if(method==='PATCH'){writes.push(path);docs.set(path,JSON.parse(init.body));return Response.json({})}
  if(method==='DELETE'){docs.delete(path);return Response.json({})}
  if(path==='respaldos')return Response.json({documents:[...docs.keys()].filter(k=>k.split('/').length===2).map(k=>({name:'x/'+k}))})
  return docs.has(path)?Response.json(docs.get(path)):new Response('',{status:404})
 }
 const s=firestore(JSON.stringify({project_id:'demo',client_email:'robot@demo.test',private_key:privateKey}),fake as typeof fetch)
 await s.write('2026-12-30',['uno','dos'])
 assert.deepEqual(writes,['respaldos/2026-12-30/partes/0','respaldos/2026-12-30/partes/1','respaldos/2026-12-30'])
 assert.deepEqual(await s.list(),['2026-12-30'])
 assert.deepEqual(await s.read('2026-12-30'),['uno','dos'])
 assert.equal(await s.read('2026-01-01'),undefined)
 await s.remove('2026-12-30')
 assert.equal(docs.size,0)
})
