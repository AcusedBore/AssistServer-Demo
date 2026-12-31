import test from 'node:test'
import assert from 'node:assert/strict'
import {themeFrom,themeCookie,choose} from '../src/theme.ts'

test('sin preferencia sigue al dispositivo',()=>{
 assert.equal(themeFrom(''),'auto')
 assert.equal(themeFrom('arcm_tema=morado'),'auto')
})
test('lee la preferencia entre otras cookies',()=>{
 assert.equal(themeFrom('a=1; arcm_tema=dark; b=2'),'dark')
 assert.equal(themeFrom('arcm_tema=light'),'light')
 assert.equal(themeFrom('otra_arcm_tema=dark'),'auto')
})
test('recordar dura un año y "según el dispositivo" borra la cookie',()=>{
 assert.match(themeCookie('dark'),/^arcm_tema=dark; Max-Age=31536000;/)
 assert.match(themeCookie('auto'),/^arcm_tema=; Max-Age=0;/)
})
test('elegir lo mismo que el dispositivo vuelve a seguirlo',()=>{
 assert.equal(choose('dark',false),'dark')
 assert.equal(choose('light',true),'light')
 assert.equal(choose('dark',true),'auto')
 assert.equal(choose('light',false),'auto')
})
