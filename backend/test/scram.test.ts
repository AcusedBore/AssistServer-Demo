import test from 'node:test'
import assert from 'node:assert/strict'
import {createHmac} from 'node:crypto'
import {scram} from '../src/scram.js'

test('verificador SCRAM según el ejemplo del RFC 7677',()=>{
 const verifier=scram('pencil',Buffer.from('W22ZaJ0SNY7soEsUEjb6gQ==','base64'))
 assert.match(verifier,/^SCRAM-SHA-256\$4096:W22ZaJ0SNY7soEsUEjb6gQ==\$/)
 const server=Buffer.from(verifier.split(':').at(-1)!,'base64')
 const nonce='rOprNGfwEbeRWgbNEkqO%hvYDpWUa2RaTCAfuxFIlj)hNlF$k0'
 const message=`n=user,r=rOprNGfwEbeRWgbNEkqO,r=${nonce},s=W22ZaJ0SNY7soEsUEjb6gQ==,i=4096,c=biws,r=${nonce}`
 assert.equal(createHmac('sha256',server).update(message).digest('base64'),'6rriTRBi23WpRR/wtup+mMhUZUn/dB5nLTJRsjl95G4=')
})
