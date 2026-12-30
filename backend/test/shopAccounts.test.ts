import test from 'node:test'
import assert from 'node:assert/strict'
import {canReadDoc,checkDoc,type Rules} from '../src/docs.js'
import type {Role} from '../src/permissions.js'
import {Store} from '../src/store.js'
import {handler} from '../src/http.js'
import {memory} from './support.js'
import {randomBytes} from 'node:crypto'

const today='2026-12-29'
const status=(role:Role,key:string,before:unknown,after:unknown,rules:Rules={})=>{
 try{checkDoc(role,key,before,after,today,rules);return 200}catch(error){return (error as {status:number}).status}
}
const line={product:'a',code:'PR-0001',name:'Cuerda',quantity:2,price:10000,discount:0}
const pay={id:'p1',date:today,time:'10:00',amount:5000,method:'Efectivo'}
const account={id:'c1',name:'Ana',phone:'',note:'',type:'fiado',lines:[line],total:20000,created:today,due:'2027-01-15',next:'2027-01-01',payments:[] as unknown[]}

test('costos y descuento de empleado: el Administrador no ve costos ni cambia el porcentaje',()=>{
 assert.equal(canReadDoc('admin','costs.v1'),false)
 assert.equal(canReadDoc('viewer','costs.v1'),true)
 assert.equal(status('admin','costs.v1',undefined,{a:[[today,100]]}),403)
 assert.equal(status('owner','costs.v1',undefined,{a:[[today,100]]}),200)
 assert.equal(status('owner','costs.v1',undefined,{a:[[today,-1]]}),400)
 assert.equal(canReadDoc('admin','shop.v1'),true)
 assert.equal(status('admin','shop.v1',undefined,{employee:50}),403)
 assert.equal(status('owner','shop.v1',undefined,{employee:101}),400)
 assert.equal(status('owner','shop.v1',undefined,{employee:10}),200)
})
test('cuentas: total correcto y nunca se abona de más',()=>{
 assert.equal(status('owner','accounts.v1',undefined,[account]),200)
 for(const bad of [{total:1},{name:' '},{type:'otro'},{lines:[]},{payments:[{...pay,amount:20001}]},{payments:[{...pay,amount:0}]}])
  assert.equal(status('owner','accounts.v1',undefined,[{...account,...bad}]),400)
 assert.equal(status('coach','accounts.v1',undefined,[account]),403)
})
test('el Administrador abona y mueve el próximo pago, pero no altera ni cancela',()=>{
 const paid={...account,payments:[pay],next:'2027-01-08'}
 assert.equal(status('admin','accounts.v1',[account],[paid]),200)
 assert.equal(status('admin','accounts.v1',[paid],[account]),403)
 assert.equal(status('admin','accounts.v1',[account],[{...account,cancelled:true}]),403)
 assert.equal(status('admin','accounts.v1',[account],[{...account,due:'2027-05-01'}]),403)
 assert.equal(status('admin','accounts.v1',[account],[]),403)
 assert.equal(status('admin','accounts.v1',[account],[{...paid,payments:[{...pay,date:'2026-12-01'}]}]),403)
 assert.equal(status('owner','accounts.v1',[account],[{...account,cancelled:true}]),200)
})
test('el Administrador solo da el descuento de empleado',()=>{
 const sale={id:'s',product:'a',code:'PR-0001',name:'Cuerda',quantity:2,price:10000,method:'Efectivo',time:'10:00'}
 const key='sales.v1.'+today
 assert.equal(status('admin',key,undefined,[{...sale,discount:2000}],{employee:10}),200)
 assert.equal(status('admin',key,undefined,[{...sale,discount:5000}],{employee:10}),403)
 assert.equal(status('owner',key,undefined,[{...sale,discount:5000}]),200)
 assert.equal(status('owner',key,undefined,[{...sale,discount:20001}]),400)
 const discounted={...account,lines:[{...line,discount:5000}],total:15000}
 assert.equal(status('admin','accounts.v1',[],[discounted],{employee:10}),403)
 // Al terminar de pagar un apartado se anota con el descuento que dio el Dueño.
 assert.equal(status('admin',key,undefined,[{...sale,discount:5000,account:'c1'}],{employee:10,accounts:[discounted]}),200)
})
test('una función apagada no deja guardar',()=>{
 const off=(name:string)=>({off:[name]})
 assert.equal(status('owner','payments.v1',undefined,[],off('mensualidades')),403)
 assert.equal(status('owner','attendance.v2.'+today,undefined,[],off('asistencia')),403)
 assert.equal(status('owner','products.v1',undefined,{next:1,items:[]},off('tienda')),403)
 assert.equal(status('owner','accounts.v1',undefined,[],off('cuentas')),403)
 assert.equal(status('owner','accounts.v1',undefined,[],off('tienda')),403)
 assert.equal(status('owner','accounts.v1',undefined,[{...account,lines:[{...line,discount:1}],total:19999}],off('descuentos')),403)
 const meet={id:'m',kind:'Competencia',rows:[]}
 assert.equal(status('owner','meets.v1',[],[meet],off('competencias')),403)
 assert.equal(status('owner','meets.v1',[meet],[meet,{id:'n',kind:'Control',rows:[]}],off('competencias')),200)
 assert.equal(status('owner','features.v1',undefined,{off:[]}),403)
 assert.equal(status('superadmin','features.v1',undefined,{off:[]}),403)
})
test('solo el Superadministrador apaga funciones, y el Dueño lo nota',async()=>{
 const {db}=await memory()
 const store=new Store(db,randomBytes(32))
 await store.addAccount(null,'superadmin','Super','super@x.test','clave-larga-1')
 const app=handler(store,{origin:'http://x.test',secureCookie:false})
 const call=async(cookie:string,method:string,path:string,body?:unknown)=>{
  const res=await app(new Request('http://x.test/api/'+path,{method,body:body===undefined?undefined:JSON.stringify(body),
   headers:{origin:'http://x.test',cookie,'content-type':'application/json'}}))
  return {status:res.status,body:await res.json() as any,cookie:res.headers.get('set-cookie')?.split(';')[0]??''}
 }
 const login=async(email:string)=>(await call('','POST','login',{email,password:'clave-larga-1'})).cookie
 const boss=await login('super@x.test')
 const {body:{id}}=await call(boss,'POST','academies',{name:'Club'})
 await store.addAccount(id,'owner','Dueña','owner@x.test','clave-larga-1')
 const owner=await login('owner@x.test')
 assert.equal((await call(owner,'PUT','academies/'+id+'/features',{off:[]})).status,403)
 assert.equal((await call(boss,'PUT','academies/'+id+'/features',{off:['nada']})).status,400)
 assert.equal((await call(boss,'PUT','academies/'+id+'/features',{off:['tienda','importar']})).status,200)
 assert.deepEqual((await call(boss,'GET','academies/'+id+'/features')).body,{off:['tienda','importar']})
 assert.deepEqual((await call(owner,'GET','me')).body.academy.off,['tienda','importar'])
 assert.equal((await call(owner,'PUT','docs',{changes:[{key:'products.v1',version:0,value:{next:1,items:[]}}]})).status,403)
 assert.equal((await call(owner,'POST','import/check',{})).status,403)
 assert.equal((await call(boss,'PUT','academies/'+id+'/features',{off:[]})).status,200)
 assert.equal((await call(owner,'PUT','docs',{changes:[{key:'products.v1',version:0,value:{next:1,items:[]}}]})).status,200)
})
