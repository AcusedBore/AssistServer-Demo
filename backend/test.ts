import test from 'node:test'
import assert from 'node:assert/strict'
import {hash} from 'argon2'
import {randomUUID} from 'node:crypto'
import {appFor} from './main'
import {Store} from './db'

test('Sesiones, permisos y aislamiento de ARCUM',async t=>{
 const id=randomUUID(),password=randomUUID(),email='test@example.org'
 const passwordHash=await hash(password)
 let role='coach',saved=''
 const app=await appFor({
  account:()=>({id,passwordHash}),
  issue:(_:string,d:string)=>saved=d,
  revoke:()=>saved='',
  session:(d:string)=>d===saved?{role,academyId:id}:null,
  academies:()=>[{code:'ARCUM',id}],
  places:(code:string)=>{assert.equal(code,'ARCUM');return ['UAT']},
  users:()=>[]
 } as unknown as Store)
 await app.listen(0,'127.0.0.1')
 t.after(()=>app.close())
 const url=await app.getUrl()+'/api/'
 let token=''
 const call=(path:string,body?:object)=>fetch(url+path,{method:body?'POST':'GET',
  headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(body)})
 assert.equal((await call('me')).status,401)
 assert.equal((await call('login',{email,password:'incorrecta'})).status,401)
 token=(await (await call('login',{email,password})).json()).accessToken
 assert.ok(token&&saved&&token!==saved)
 const prefix='academies/'+id
 assert.deepEqual(await (await call(prefix+'/places')).json(),['UAT'])
 assert.equal((await call('academies/'+randomUUID()+'/places')).status,403)
 for(role of ['coach','admin'])assert.equal((await call(prefix+'/users')).status,403)
 for(role of ['root','owner'])assert.equal((await call(prefix+'/users')).status,200)
 assert.equal((await call(prefix+'/users',{email,password,name:'Test',role:'owner'})).status,403)
 assert.equal((await call(prefix+'/users',{email,password,name:'Test',role:'root'})).status,400)
 await call('logout',{})
 assert.equal((await call('me')).status,401)
})
