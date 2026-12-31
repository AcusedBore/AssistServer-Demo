import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {setImmediate as tick} from 'node:timers/promises'
import ts from 'typescript'

const source=ts.transpileModule(readFileSync(new URL('../src/pwa.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
function client({waiting=false,controlled=true,fail=false}={}){
 const window=new EventTarget(),serviceWorker=new EventTarget(),installing=new EventTarget(),registration=new EventTarget(),messages=[]
 let reloads=0,prompts=0
 installing.state='installing'
 registration.installing=installing
 registration.waiting=waiting?{postMessage:message=>messages.push(message)}:null
 serviceWorker.controller=controlled?{}:null
 serviceWorker.register=async()=>{if(fail)throw Error('sin red');return registration}
 const exports={}
 vm.runInNewContext(source,{exports,window,navigator:{serviceWorker,onLine:true},matchMedia:()=>({matches:false,addEventListener(){}}),document:{readyState:'complete'},location:{reload:()=>reloads++},Date,Set})
 const install=new Event('beforeinstallprompt',{cancelable:true})
 install.prompt=async()=>prompts++
 install.userChoice=Promise.resolve({outcome:'dismissed'})
 return {api:exports,window,serviceWorker,installing,install,messages,get reloads(){return reloads},get prompts(){return prompts}}
}
test('avisa de una versión en espera y solo recarga al confirmar en esa pestaña',async()=>{
 const app=client({waiting:true})
 app.api.startPwa();await tick()
 assert.equal(app.api.getPwaState().update,true)
 assert.equal(app.reloads,0)
 app.api.applyPwaUpdate()
 assert.equal(app.messages[0].type,'SKIP_WAITING')
 assert.equal(app.reloads,0)
 app.serviceWorker.dispatchEvent(new Event('controllerchange'))
 assert.equal(app.reloads,1)
})
test('una actualización activada por otra pestaña y la primera instalación no fuerzan recarga',async()=>{
 const app=client()
 app.api.startPwa();await tick()
 app.serviceWorker.dispatchEvent(new Event('controllerchange'))
 assert.equal(app.reloads,0)
 assert.equal(app.api.getPwaState().update,true)
 const initial=client({controlled:false})
 initial.api.startPwa();await tick()
 initial.serviceWorker.dispatchEvent(new Event('controllerchange'))
 assert.equal(initial.reloads,0)
 assert.equal(initial.api.getPwaState().update,false)
})
test('detecta una instalación que ya estaba en curso al registrarse',async()=>{
 const app=client()
 app.api.startPwa();await tick()
 app.installing.state='installed'
 app.installing.dispatchEvent(new Event('statechange'))
 assert.equal(app.api.getPwaState().update,true)
 assert.equal(app.reloads,0)
})
test('el diálogo nativo de instalación solo se llama desde la acción del usuario',async()=>{
 const app=client()
 app.api.startPwa();await tick()
 app.window.dispatchEvent(app.install)
 assert.equal(app.install.defaultPrevented,true)
 assert.equal(app.prompts,0)
 assert.equal(app.api.getPwaState().installable,true)
 assert.equal(await app.api.installPwa(),true)
 assert.equal(app.prompts,1)
 assert.equal(await app.api.installPwa(),false)
 app.window.dispatchEvent(new Event('appinstalled'))
 assert.equal(app.api.getPwaState().installed,true)
})
test('un fallo de registro se informa sin cerrar sesión ni recargar',async()=>{
 const app=client({fail:true})
 app.api.startPwa();await tick()
 assert.equal(app.api.getPwaState().error,true)
 assert.equal(app.reloads,0)
})
