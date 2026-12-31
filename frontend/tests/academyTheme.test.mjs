import test from 'node:test'
import assert from 'node:assert/strict'
import {academyTheme} from '../src/academyTheme.ts'

test('la paleta de ARCUM no se aplica a ARCM, otras academias ni fuera de una academia',()=>{
 for(const name of ['ARCUM','Arcum',' arcum '])assert.equal(academyTheme(name),'arcum')
 for(const name of ['ARCM','Arcum-Beta','Academia de práctica','Scott Academy','',null,undefined])assert.equal(academyTheme(name),undefined)
})
