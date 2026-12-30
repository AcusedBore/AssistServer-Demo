import test from 'node:test'
import assert from 'node:assert/strict'
import {newKey} from '../src/crypto.js'
import {Store} from '../src/store.js'
import {appFor} from '../src/api.js'
import {mexicoToday} from '../src/docs.js'
import {memory} from './support.js'

const origin='http://localhost:5173'
const secret='clave de prueba muy larga'
const info={Nombre:'Xiomara',Apellidos:'Zzyzx',Nacimiento:'2012-05-10',Celular:'8331234567',Mensualidad:'1200'}

test('perfil Tienda y permisos especiales',async t=>{
 const {db}=await memory()
 const store=new Store(db,newKey())
 await store.addAccount(null,'superadmin','Raíz','root@prueba.test',secret)
 const app=await appFor(store,{origin,secureCookie:false,loginLimit:50})
 await app.listen(0,'127.0.0.1')
 const base=await app.getUrl()
 t.after(()=>app.close())

 async function call(method:string,path:string,cookie?:string,body?:unknown){
  const response=await fetch(base+'/api/'+path,{method,body:body===undefined?undefined:JSON.stringify(body),
   headers:{'Content-Type':'application/json',Origin:origin,...cookie?{Cookie:cookie}:{}}})
  return {status:response.status,body:await response.json().catch(()=>null) as any,set:response.headers.get('set-cookie')}
 }
 const login=async(who:string)=>(await call('POST','login',undefined,{email:who+'@prueba.test',password:secret})).set!.split(';')[0]
 const account=(who:string,role:string,permissions?:string[])=>({name:who,email:who+'@prueba.test',password:secret,role,...permissions?{permissions}:{}})
 const put=(who:string,...changes:[string,number,unknown][])=>call('PUT','docs',who,{changes:changes.map(([key,version,value])=>({key,version,value}))})
 const keys=async(who:string)=>(await call('GET','docs',who)).body.map((d:any)=>d.key).sort()

 const root=await login('root')
 const academy=(await call('POST','academies',root,{name:'Academia'})).body.id
 await call('POST','context',root,{academyId:academy})
 await call('POST','users',root,account('owner','owner'))
 const owner=await login('owner')
 for(const role of ['admin','coach','seller'])assert.equal((await call('POST','users',owner,account(role,role))).status,201)
 const admin=await login('admin'),coach=await login('coach'),seller=await login('seller')
 const id=(await call('POST','archers',owner,{info,kits:[],primary:0})).body.id

 const today=mexicoToday(),day='sales.v1.'+today
 const item={id:'p',code:'PR-0001',name:'Cuerda',category:'Refacciones',quantity:5,price:100,history:[],extra:[]}
 const stock=(change:object={})=>({next:2,items:[{...item,...change}]})
 const sale=(sid:string,more:object={})=>({id:sid,product:'p',code:'PR-0001',name:'Cuerda',quantity:1,price:100,method:'Efectivo',time:'10:00',...more})
 const account1={id:'c1',name:'Pedro',phone:'',note:'',type:'fiado',created:today,due:'',next:'',total:100,payments:[],
  lines:[{product:'p',code:'PR-0001',name:'Cuerda',quantity:1,price:100}]}
 assert.equal((await put(owner,['products.v1',0,stock()],['costs.v1',0,{}],['payments.v1',0,[]],['events.v1',0,[]])).status,200)

 await t.test('Tienda solo ve lo de vender',async()=>{
  assert.deepEqual(await keys(seller),['products.v1'])
  for(const path of ['archers','roster','grants','users'])assert.equal((await call('GET',path,seller)).status,403,path)
  assert.equal((await call('GET','me',seller)).body.role,'seller')
 })

 await t.test('Tienda vende, pero no cambia precios, inventario ni ventas anteriores',async()=>{
  assert.equal((await put(seller,['products.v1',1,stock({quantity:4})],[day,0,[sale('s1')]])).status,200)
  assert.equal((await put(seller,['products.v1',2,stock({quantity:4,price:1})])).status,403)
  assert.equal((await put(seller,['products.v1',2,stock({quantity:50})])).status,403)
  assert.equal((await put(seller,['products.v1',2,{next:2,items:[]}])).status,403)
  assert.equal((await put(seller,[day,1,[]])).status,403)
  assert.equal((await put(seller,[day,1,[sale('s1'),sale('s2',{discount:50})]])).status,403)
  assert.equal((await put(seller,['accounts.v1',0,[account1]])).status,403)
  for(const key of ['inventory.v1','payments.v1','events.v1','settings.v1'])assert.equal((await put(seller,[key,0,[]])).status>=400,true,key)
  assert.equal((await call('POST','archers',seller,{info,kits:[],primary:0})).status,403)
 })

 await t.test('solo el Dueño y el Superadministrador dan permisos, y solo los que van con el perfil',async()=>{
  const users=(await call('GET','users',owner)).body
  const of=(who:string)=>users.find((u:any)=>u.name===who)
  const edit=(by:string,who:string,role:string,permissions:string[])=>call('PUT','users/'+of(who).id,by,{name:who,email:who+'@prueba.test',role,permissions})
  for(const cookie of [admin,coach,seller])assert.equal((await edit(cookie,'coach','coach',['arqueros'])).status,403)
  assert.equal((await edit(owner,'coach','coach',['inventado'])).status,400)
  assert.equal((await edit(owner,'seller','seller',['eventos','cuentas'])).status,200)
  assert.deepEqual((await call('GET','users',owner)).body.find((u:any)=>u.name==='seller').permissions,['cuentas'])
  // Con permisos nuevos tiene que volver a entrar.
  assert.equal((await call('GET','me',seller)).status,401)
 })

 await t.test('Tienda con permiso de cuentas abre fiados',async()=>{
  const again=await login('seller')
  assert.deepEqual((await call('GET','me',again)).body.permissions,['cuentas'])
  assert.equal((await put(again,['accounts.v1',0,[account1]])).status,200)
  assert.equal((await put(again,['accounts.v1',1,[]])).status,403)
 })

 await t.test('un Entrenador con permisos hace más, sin borrar lo que no ve',async()=>{
  const coachId=(await call('GET','users',owner)).body.find((u:any)=>u.name==='coach').id
  assert.equal((await call('POST','archers',coach,{info,kits:[],primary:0})).status,403)
  assert.equal((await put(coach,['events.v1',1,[]])).status,403)
  assert.equal((await call('PUT','users/'+coachId,owner,{name:'coach',email:'coach@prueba.test',role:'coach',permissions:['arqueros','eventos','vender']})).status,200)
  const more=await login('coach')
  const seen=(await call('GET','archers',more)).body[0]
  assert.equal(seen.info.Mensualidad,undefined)
  assert.equal((await call('PUT','archers/'+id,more,{info:{...seen.info,Celular:'8110000000'},kits:[],primary:0})).status,200)
  const kept=(await call('GET','archers',owner)).body[0].info
  assert.equal(kept.Celular,'8110000000')
  assert.equal(kept.Mensualidad,'1200')
  // Tampoco puede poner cuotas que no ve, ni borrar arqueros.
  await call('PUT','archers/'+id,more,{info:{...seen.info,Mensualidad:'1'},kits:[],primary:0})
  assert.equal((await call('GET','archers',owner)).body[0].info.Mensualidad,'1200')
  assert.equal((await call('DELETE','archers/'+id,more)).status,403)
  assert.equal((await put(more,['events.v1',1,[]])).status,200)
  assert.equal((await put(more,['products.v1',2,stock({quantity:3})],[day,1,[sale('s1'),sale('s2')]])).status,200)
  assert.equal((await put(more,['payments.v1',1,[]])).status,403)
  assert.equal((await put(more,['settings.v1',0,{}])).status,403)
 })

 await t.test('el permiso de mensualidades deja registrar pagos, no anularlos',async()=>{
  const coachId=(await call('GET','users',owner)).body.find((u:any)=>u.name==='coach').id
  await call('PUT','users/'+coachId,owner,{name:'coach',email:'coach@prueba.test',role:'coach',permissions:['mensualidades']})
  const more=await login('coach')
  assert.equal((await call('GET','archers',more)).body[0].info.Mensualidad,'1200')
  const payment={id,month:'2026-12',date:today,amount:20000,method:'Efectivo',rate:0,partial:true}
  assert.equal((await put(more,['payments.v1',1,[payment]])).status,200)
  assert.equal((await put(more,['payments.v1',2,[]])).status,403)
  assert.equal((await put(more,['events.v1',2,[]])).status,403)
 })

 await t.test('el Administrador con finanzas anula pagos y ve costos',async()=>{
  assert.equal((await keys(admin)).includes('costs.v1'),false)
  const adminId=(await call('GET','users',owner)).body.find((u:any)=>u.name==='admin').id
  await call('PUT','users/'+adminId,root,{name:'admin',email:'admin@prueba.test',role:'admin',permissions:['finanzas']})
  const more=await login('admin')
  assert.equal((await keys(more)).includes('costs.v1'),true)
  assert.equal((await put(more,['payments.v1',2,[]])).status,200)
  assert.equal((await call('GET','users',more)).status,403)
 })
})
