import {connect,Store} from './db'
import assert from 'node:assert/strict'

async function check(){
 const master=await connect()
 try{
  const local=await connect('ARCM_ARCUM')
  try{
   const store=new Store(master,new Map([['ARCUM',local]]))
   const arcum=(await store.academies(null)).find(a=>a.code==='ARCUM')
   assert.ok(arcum)
   assert.equal((await store.academies(arcum.id)).length,1)
   await store.users(arcum.id)
   await store.places(arcum.code)
   console.log('ARCM_Master y ARCM_ARCUM disponibles.')
  }finally{await local.close()}
 }finally{await master.close()}
}
check().catch(()=>{console.error('Falló la verificación de SQL Server.');process.exitCode=1})
