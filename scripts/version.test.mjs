import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {check,setVersion} from './version.mjs'

function fixture(t){
 const base=mkdtempSync(join(tmpdir(),'arcm version '))
 t.after(()=>rmSync(base,{recursive:true,force:true}))
 writeFileSync(join(base,'VERSION'),'0.1.0\n')
 for(const part of ['frontend','backend']){
  mkdirSync(join(base,part))
  writeFileSync(join(base,part,'package.json'),JSON.stringify({version:'0.1.0',dependencies:{example:'1.2.3'}}))
  writeFileSync(join(base,part,'package-lock.json'),JSON.stringify({version:'0.1.0',packages:{'':{version:'0.1.0'},'node_modules/example':{version:'1.2.3'}}}))
 }
 return base
}
test('detecta diferencias también dentro del paquete raíz del lock',t=>{
 const base=fixture(t)
 assert.equal(check(base),'0.1.0')
 const path=join(base,'backend/package-lock.json'),data=JSON.parse(readFileSync(path))
 data.packages[''].version='0.0.9';writeFileSync(path,JSON.stringify(data))
 assert.throws(()=>check(base),/backend\/package-lock.json/)
})
test('prepara ambas versiones sin modificar dependencias, incluso con rutas con espacios',t=>{
 const base=fixture(t)
 assert.equal(setVersion('0.2.0',base),'0.2.0')
 for(const part of ['frontend','backend']){
  const pkg=JSON.parse(readFileSync(join(base,part,'package.json')))
  const lock=JSON.parse(readFileSync(join(base,part,'package-lock.json')))
  assert.equal(pkg.dependencies.example,'1.2.3')
  assert.equal(lock.packages['node_modules/example'].version,'1.2.3')
 }
 assert.throws(()=>setVersion('01.2.3',base),/X.Y.Z/)
 assert.throws(()=>setVersion('1.2.3\n',base),/X.Y.Z/)
 assert.equal(check(base),'0.2.0')
})
