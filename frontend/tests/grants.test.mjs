import test from 'node:test'
import assert from 'node:assert/strict'
import {grantOptions,isExempt} from '../src/grantOptions.ts'

const items=[{name:'Medallista',active:false,exempt:true},{name:'Talento local',active:true,exempt:false}]
test('ofrece becas activas y conserva la asignación inactiva o importada',()=>{
 assert.deepEqual(grantOptions(items),['Sin beca','Talento local'])
 assert.deepEqual(grantOptions(items,'Medallista'),['Sin beca','Talento local','Medallista'])
 assert.deepEqual(grantOptions(items,'Importada'),['Sin beca','Talento local','Importada'])
 assert.deepEqual(grantOptions(items,'Talento local'),['Sin beca','Talento local'])
})
test('la exención depende de la configuración de cada academia y conserva becas inactivas',()=>{
 assert.equal(isExempt(items,'Medallista'),true)
 assert.equal(isExempt(items,'Talento local'),false)
 assert.equal(isExempt([],'Medallista'),false)
 assert.equal(isExempt(items,'Sin beca'),false)
})
