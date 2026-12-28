import test from 'node:test'
import assert from 'node:assert/strict'
import {seal,open,aad,newKey,wrapKey,unwrapKey,blindIndex,hashPassword,verifyPassword} from '../src/crypto.js'
import {can} from '../src/permissions.js'

test('cifra y descifra solo en su mismo contexto',()=>{
 const key=newKey(),context=aad('a','archers','data','1')
 const blob=seal(key,1,'Ana Pérez',context)
 assert.equal(open(key,blob,context),'Ana Pérez')
 assert.ok(!blob.includes(Buffer.from('Ana')))
 assert.notDeepEqual(seal(key,1,'Ana Pérez',context),blob)
 assert.throws(()=>open(key,blob,aad('a','archers','data','2')))
 const altered=Buffer.from(blob);altered[14]^=1
 assert.throws(()=>open(key,altered,context))
 assert.throws(()=>open(newKey(),blob,context))
})
test('la llave de academia queda ligada a su academia',()=>{
 const master=newKey(),key=newKey(),wrapped=wrapKey(master,key,'a')
 assert.deepEqual(unwrapKey(master,wrapped,'a'),key)
 assert.throws(()=>unwrapKey(master,wrapped,'b'))
})
test('la huella ignora acentos, mayúsculas y espacios',()=>{
 const key=newKey()
 assert.deepEqual(blindIndex(key,' José  PÉREZ '),blindIndex(key,'jose perez'))
 assert.notDeepEqual(blindIndex(key,'jose perez'),blindIndex(newKey(),'jose perez'))
})
test('contraseñas con Argon2id y sal propia',async()=>{
 const a=await hashPassword('una clave bastante larga'),b=await hashPassword('una clave bastante larga')
 assert.match(a,/^\$argon2id\$/)
 assert.notEqual(a,b)
 assert.equal(await verifyPassword(a,'una clave bastante larga'),true)
 assert.equal(await verifyPassword(a,'otra clave bastante larga'),false)
})
test('permisos por perfil',()=>{
 assert.equal(can('coach','billing','read'),false)
 assert.equal(can('coach','archers','read'),true)
 for(const action of ['write','toggle','remove'])assert.equal(can('coach','archers',action),false)
 assert.equal(can('coach','roster','read'),true)
 assert.equal(can('admin','users','manage'),false)
 assert.equal(can('admin','archers','remove'),false)
 assert.equal(can('owner','archers','remove'),true)
 assert.equal(can('owner','academies','manage'),false)
 assert.equal(can('admin','archers','toString'),false)
})

test('las contraseñas guardadas con la librería anterior siguen sirviendo',async()=>{
 const old='$argon2id$v=19$m=65536,t=3,p=4$LDuZfXGOkkpApH9kh590Pg$bAEcw2Y/cRw8DUJCs8N9UhJ007oT9L1q4CPoBT19D9I'
 assert.equal(await verifyPassword(old,'contrasena-inventada'),true)
 assert.equal(await verifyPassword(old,'otra-contrasena'),false)
})
