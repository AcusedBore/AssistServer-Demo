import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const css=readFileSync(new URL('../src/arcum.css',import.meta.url),'utf8')
const rule=selector=>{
 const line=css.split(/\r?\n/).find(l=>l.startsWith(selector+'{'))
 assert.ok(line,'No existe la regla '+selector)
 return line.slice(selector.length+1,-1)
}
const value=(body,property)=>new RegExp('(?:^|;)'+property+':([^;]+)').exec(body)[1]
// light-dark(claro,oscuro) o un color fijo.
const inMode=(color,mode)=>{const pair=/^light-dark\((#\w+),(#\w+)\)$/.exec(color);return pair?pair[mode==='light'?1:2]:color}
const luminance=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)
 .map(c=>c<=.03928?c/12.92:((c+.055)/1.055)**2.4).reduce((sum,c,i)=>sum+c*[.2126,.7152,.0722][i],0)
const contrast=(a,b)=>{const [hi,lo]=[luminance(a),luminance(b)].sort((x,y)=>y-x);return (hi+.05)/(lo+.05)}

test('ARCUM: la pestaña activa se lee sobre el amarillo en claro y en oscuro',()=>{
 const tab='[data-academy-theme="arcum"] .shop-tabs'
 const text=value(rule(tab+' button[aria-selected=true]'),'color')
 const background=value(rule(tab+' .tab-slider'),'background')
 for(const mode of ['light','dark']){
  const ratio=contrast(inMode(text,mode),inMode(background,mode))
  assert.ok(ratio>=4.5,`${mode}: contraste ${ratio.toFixed(2)}`)
 }
})

test('ARCUM: todas las pestañas comparten el estilo de las de Tienda',()=>{
 assert.equal(value(rule('[data-academy-theme="arcum"] .shop-tabs .tab-slider'),'background'),'light-dark(#24292f,#39414d)')
 assert.doesNotMatch(css,/#tienda>\.shop-tabs|\.billing-directory>\.shop-tabs/)
})

test('ARCUM: los nombres y descripciones seleccionados de Mensualidades se leen en ambos modos',()=>{
 const selected='[data-academy-theme="arcum"] .billing-directory .billing-types .billing-type-card[aria-pressed=true]'
 const background=value(rule(selected),'background')
 const texts=[value(rule(selected+' :is(.type-count,.type-name)'),'color'),value(rule(selected+' small'),'color')]
 for(const mode of ['light','dark'])for(const text of texts){
  const ratio=contrast(inMode(text,mode),inMode(background,mode))
  assert.ok(ratio>=4.5,`${mode}: contraste de tarjeta ${ratio.toFixed(2)}`)
 }
})
