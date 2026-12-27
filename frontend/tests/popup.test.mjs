import test from 'node:test'
import assert from 'node:assert/strict'
import {ask,fail,answer,current,release,dismissAll,explain} from '../src/popup.ts'

test('las ventanas salen de una en una y devuelven lo elegido',async()=>{
 const first=ask('¿Uno?'),second=fail('Dos')
 assert.equal(current().kind,'confirm');assert.equal(current().text,'¿Uno?')
 answer(true)
 assert.equal(await first,true)
 assert.equal(current().kind,'error')
 answer(false)
 assert.equal(await second,false)
 assert.equal(current(),undefined)
 answer(true)
})
test('al cambiar de sección nada se confirma solo',async()=>{
 const a=ask('a'),b=ask('b')
 dismissAll()
 assert.deepEqual(await Promise.all([a,b]),[false,false])
 assert.equal(current(),undefined)
})
test('los campos mal llenados se explican en español',()=>{
 assert.equal(explain({valueMissing:true},'Nombre *',{}),'Falta llenar «Nombre».')
 assert.equal(explain({typeMismatch:true},'Correo',{type:'email'}),'Escribe un correo válido en «Correo».')
 assert.equal(explain({tooShort:true},'Contraseña',{minLength:8}),'«Contraseña» necesita al menos 8 caracteres.')
 assert.equal(explain({rangeUnderflow:true},'Puntos',{min:'0'}),'«Puntos» no puede ser menor que 0.')
 assert.equal(explain({rangeOverflow:true},'Puntos',{max:'300'}),'«Puntos» no puede ser mayor que 300.')
 assert.equal(explain({patternMismatch:true},'Nombre',{}),'Revisa «Nombre»: no puede quedar en blanco.')
 assert.equal(explain({},'',{}),'Revisa el campo marcado.')
})

test("al aceptar, la respuesta llega cuando la flecha pega, y solo a su ventana",async t=>{
 t.mock.timers.enable({apis:["setTimeout"]})
 const first=ask("uno")
 release(current(),1000)
 assert.equal(current().text,"uno")
 t.mock.timers.tick(1000)
 assert.equal(await first,true)
 const gone=ask("dos")
 release(current(),1000)
 dismissAll()
 const next=ask("tres")
 t.mock.timers.tick(1000)
 assert.equal(await gone,false)
 assert.equal(current().text,"tres")
 answer(false)
 assert.equal(await next,false)
})
