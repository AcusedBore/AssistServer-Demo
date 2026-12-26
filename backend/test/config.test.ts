import test from 'node:test'
import assert from 'node:assert/strict'
import {writeFileSync,rmSync,mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {certificate,origin} from '../src/config.js'

const pem='-----BEGIN CERTIFICATE-----\nabc\n-----END CERTIFICATE-----'

test('el certificado puede venir como texto (hosting) o como ruta (tu computadora)',()=>{
 assert.equal(certificate(pem),pem)
 assert.equal(certificate(pem.replaceAll('\n','\\n')),pem)
 const dir=mkdtempSync(join(tmpdir(),'arcm-'))
 try{
  writeFileSync(join(dir,'ca.crt'),pem)
  assert.equal(certificate(join(dir,'ca.crt')),pem)
 }finally{rmSync(dir,{recursive:true})}
})
test('la dirección de la página se acepta con o sin diagonal final',()=>{
 assert.equal(origin('https://mi-pagina.vercel.app/'),'https://mi-pagina.vercel.app')
 assert.equal(origin('http://localhost:5173'),'http://localhost:5173')
})
