import test from 'node:test'
import assert from 'node:assert/strict'
import {createDemo,removeDemo} from '../src/demo.js'
import {newKey} from '../src/crypto.js'
import {Store} from '../src/store.js'
import {memory} from './support.js'

test('los datos de prueba se crean y se borran sin tocar lo demás',async()=>{
 const {db,asAdmin,asServer}=await memory()
 const store=new Store(db,newKey())
 const root=await store.addAccount(null,'superadmin','Raíz','root@prueba.test','clave de prueba')
 const user={id:root.id,role:'superadmin' as const,name:'Raíz',academyId:null,acting:null}
 const real=await store.createAcademy(user,'Academia real')
 const ids:string[]=[]
 await createDemo(store,user,id=>ids.push(id))
 assert.deepEqual((await store.dashboard()).academies.map(a=>a.archers),[0,26,15,7])
 await store.addAccount(ids[0],'owner','Dueño','dueno@prueba.test','clave de prueba')

 await asAdmin()
 await assert.rejects(removeDemo(db,store,[real.id]),/no es una academia de prueba/)
 assert.equal(await removeDemo(db,store,ids),3)
 assert.equal((await db.query("SELECT 1 FROM pg_roles WHERE rolname LIKE 'academy\\_%'")).length,1)
 assert.equal((await db.query("SELECT 1 FROM pg_namespace WHERE nspname LIKE 'academy\\_%'")).length,1)
 await asServer()
 assert.deepEqual((await store.academies()).map(a=>a.name),['Academia real'])
})
