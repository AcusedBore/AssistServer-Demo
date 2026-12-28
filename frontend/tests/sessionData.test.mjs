import test from 'node:test'
import assert from 'node:assert/strict'
import {createDataLoader,emptyDataStates,pageResources,resetDataAccess,setDataAccess,assertDataReady} from '../src/sessionData.ts'

test('un fallo de datos conserva los demás recursos y permite reintentar sin cerrar sesión',async()=>{
 for(const status of [undefined,403,404,503]){
  const states=emptyDataStates();let expired=0,fail=true
  const loader=createDataLoader({archers:async()=>{},docs:async()=>{},grants:async()=>{if(fail)throw Object.assign(Error('Sin conexión'),{status})}},(key,state)=>states[key]=state,()=>expired++)
  await loader.load()
  assert.equal(expired,0);assert.equal(states.archers.ready,true);assert.equal(states.docs.ready,true)
  assert.equal(states.grants.ready,false);assert.equal(states.grants.hasData,false)
  fail=false;await loader.load(['grants']);assert.equal(states.grants.ready,true)
 }
})

test('solo 401 caduca la sesión y descarta las respuestas pendientes',async()=>{
 let finish,expired=0;const updates=[]
 const loader=createDataLoader({archers:async()=>{throw {status:401}},docs:()=>new Promise(resolve=>finish=resolve),grants:async()=>{}},(key,state)=>updates.push([key,state.phase]),()=>expired++)
 const pending=loader.load(['archers','docs']);await new Promise(resolve=>setImmediate(resolve))
 finish();await pending
 assert.equal(expired,1);assert.equal(loader.isActive(),false)
 assert.equal(updates.some(([key,phase])=>key==='docs'&&phase==='ready'),false)
})

test('una actualización fallida conserva los datos anteriores y deduplica solicitudes',async()=>{
 let calls=0,finish;const states=emptyDataStates()
 const loader=createDataLoader({archers:async()=>{},grants:async()=>{},docs:async()=>{calls++;if(calls>1)await new Promise((_,reject)=>finish=()=>reject(Error('Fallo temporal')))}},(key,state)=>states[key]=state,()=>{})
 await loader.load(['docs'])
 const first=loader.load(['docs']),second=loader.load(['docs'])
 await Promise.resolve();assert.equal(calls,2);assert.equal(states.docs.ready,true)
 finish();await Promise.all([first,second])
 assert.equal(states.docs.hasData,true);assert.equal(states.docs.ready,false)
 loader.dispose();await loader.load();assert.equal(calls,2)
})

test('las secciones independientes siguen disponibles y se bloquean escrituras incompletas',()=>{
 assert.deepEqual(pageResources('usuarios'),[])
 assert.deepEqual(pageResources('configuracion'),['docs'])
 assert.deepEqual(pageResources('arqueros'),['archers','docs','grants'])
 resetDataAccess();assert.throws(()=>assertDataReady(['docs']),/Reintentar/)
 setDataAccess('docs',true);assert.doesNotThrow(()=>assertDataReady(['docs']))
 resetDataAccess();assert.throws(()=>assertDataReady(['docs']))
})
