import {test} from 'node:test'
import assert from 'node:assert/strict'
import { division,age,gearFields,modes,upcoming } from '../src/archers/model.ts'
test('año deportivo y edad cronológica',()=>{
 assert.equal(division('2013-12-31',2026),'Sub 15')
 assert.equal(age('2013-12-31',new Date(2026,0,1)),12)
 for(const [n,d] of [[12,'Sub 13'],[15,'Sub 18'],[18,'Sub 21'],[21,'Sub 24'],[24,'Mayor'],[30,'Máster']])assert.equal(division(String(2026-n),2026),d)
 assert.equal(division('1996',2026,50),'Mayor')
 assert.equal(division('1976',2026,50),'Máster')
})
test('equipo por modalidad',()=>{
 assert.ok(gearFields(modes[0],2)['Lateral 2'])
 assert.ok(!gearFields(modes[0],1)['Lateral 2'])
 assert.ok(gearFields(modes[1],0).Pesos)
 assert.ok(gearFields(modes[2],0).Scope)
})
test('inicio sin arqueros',()=>assert.deepEqual(upcoming([],new Date()),[]))
