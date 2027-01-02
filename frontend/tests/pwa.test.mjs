import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import pwa from '../build/pwa.mjs'

const template=readFileSync(new URL('../public/sw.js',import.meta.url),'utf8')
function worker({network=true,stored={}}={}){
 const handlers={},deleted=[],fetched=[],buckets=new Map(Object.entries(stored).map(([key,files])=>[key,new Map(Object.entries(files))]))
 let skipped=0,claimed=0
 const cache=name=>{
  if(!buckets.has(name))buckets.set(name,new Map())
  const bucket=buckets.get(name)
  return {addAll:async paths=>{if(!network)throw Error('sin conexión');for(const path of paths)bucket.set(path,'cached '+path)},match:async key=>bucket.get(key),put:async(key,value)=>bucket.set(key,value)}
 }
 vm.runInNewContext(template.replace("'__ARCM_VERSION__'",'"new"').replace("'__ARCM_ASSETS__'",JSON.stringify(['/','/index.html','/assets/current.js'])),{
  URL,Set,Promise,
  self:{location:{origin:'https://academia.test'},addEventListener:(name,fn)=>handlers[name]=fn,skipWaiting:async()=>skipped++,clients:{claim:async()=>claimed++}},
  caches:{open:async name=>cache(name),keys:async()=>[...buckets.keys()],delete:async name=>{deleted.push(name);return buckets.delete(name)}},
  fetch:async request=>{fetched.push(request.url);if(!network)throw Error('sin conexión');return {ok:true,type:'basic',clone:()=> 'network '+request.url}}
 })
 const lifecycle=async(name,data)=>{let waiting;handlers[name]({data,waitUntil:value=>waiting=value});await waiting}
 const request=(path,options={})=>{
  let response
  handlers.fetch({request:{url:new URL(path,'https://academia.test').href,method:'GET',mode:'cors',...options},respondWith:value=>response=value})
  return response
 }
 return {lifecycle,request,deleted,fetched,buckets,get skipped(){return skipped},get claimed(){return claimed}}
}

test('la API, datos privados, solicitudes externas y escrituras no pasan por la caché de la PWA',()=>{
 const sw=worker()
 for(const path of ['/api','/api/archers','/api/docs','/api/payments','/otra-ruta','https://otra.test/assets/current.js','/assets/current.js?token=privado'])assert.equal(sw.request(path),undefined)
 assert.equal(sw.request('/assets/current.js',{method:'POST'}),undefined)
 assert.equal(sw.request('/assets/current.js',{method:'PUT'}),undefined)
 assert.equal(sw.fetched.length,0)
})
test('sin internet abre la página y archivos de una pestaña anterior sin consultar datos de academia',async()=>{
 const sw=worker({network:false,stored:{'arcm-shell-new':{'/index.html':'shell'},'arcm-shell-previous':{'/assets/old.js':'old code'}}})
 assert.equal(await sw.request('/',{mode:'navigate'}),'shell')
 assert.equal(await sw.request('/assets/old.js'),'old code')
 assert.equal(sw.fetched.length,0)
})
test('instalar exige todos los archivos y no activa una actualización sin clic',async()=>{
 const sw=worker()
 await sw.lifecycle('install')
 assert.equal(await sw.request('/assets/current.js'),'cached /assets/current.js')
 assert.equal(sw.skipped,0)
 await sw.lifecycle('message',{otro:'mensaje'})
 assert.equal(sw.skipped,0)
 await sw.lifecycle('message',{type:'SKIP_WAITING'})
 assert.equal(sw.skipped,1)
 await assert.rejects(worker({network:false}).lifecycle('install'),/sin conexión/)
})
test('limpiar versiones conserva la anterior y no elimina cachés ajenas',async()=>{
 const sw=worker({stored:{'ajena':{},'arcm-pagina':{},'arcm-shell-oldest':{},'arcm-shell-previous':{},'arcm-shell-new':{}}})
 await sw.lifecycle('activate')
 assert.deepEqual(sw.deleted.sort(),['arcm-pagina','arcm-shell-oldest'])
 assert.ok(sw.buckets.has('ajena'))
 assert.ok(sw.buckets.has('arcm-shell-previous'))
 assert.equal(sw.claimed,1)
})
test('manifest e iconos tienen tamaños y usos para instalación normal y maskable',()=>{
 const manifest=JSON.parse(readFileSync(new URL('../public/manifest.webmanifest',import.meta.url)))
 assert.equal(manifest.display,'standalone')
 assert.equal(manifest.scope,'/')
 assert.equal(manifest.start_url,'/#inicio')
 assert.ok(manifest.icons.some(icon=>icon.purpose==='maskable'))
 for(const icon of [...manifest.icons,{src:'/icons/arcm-logo-apple-touch.png',sizes:'180x180'}]){
  const png=readFileSync(new URL('../public'+icon.src,import.meta.url))
  const [width,height]=icon.sizes.split('x').map(Number)
  assert.equal(png.readUInt32BE(16),width)
  assert.equal(png.readUInt32BE(20),height)
 }
})
test('el compilador incluye los archivos y renueva la versión al cambiar contenido',()=>{
 const build=code=>{
  let file
  pwa().generateBundle.call({emitFile:value=>file=value},{},{'assets/current.js':{type:'chunk',code}})
  return file.source
 }
 const source=build('v1')
 assert.doesNotMatch(source,/__ARCM_(VERSION|ASSETS)__/)
 assert.match(source,/"\/assets\/current.js"/)
 assert.match(source,/"\/icons\/arcm-logo-maskable-512.png"/)
 assert.notEqual(source.match(/const VERSION=(.*)/)[1],build('v2').match(/const VERSION=(.*)/)[1])
})
