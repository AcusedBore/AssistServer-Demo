// El compilador sustituye estos valores. Solo se guarda la página, nunca respuestas de la API.
const VERSION='__ARCM_VERSION__'
const PRECACHE='__ARCM_ASSETS__'
const PREFIX='arcm-shell-'
const CACHE=PREFIX+VERSION
const paths=new Set(PRECACHE)

const staticUrl=value=>{
 try{
  const url=new URL(value,self.location.origin)
  return url.origin===self.location.origin&&paths.has(url.pathname)&&!url.search?url:undefined
 }catch{return undefined}
}

self.addEventListener('install',event=>{
 // Si falla una descarga, no sustituye la versión que ya funciona.
 event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(PRECACHE)).catch(async error=>{
  await caches.delete(CACHE)
  throw error
 }))
})
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const keys=await caches.keys()
 // Conservar una versión anterior permite terminar de usar pestañas que ya estaban abiertas.
 const old=keys.filter(key=>key.startsWith(PREFIX)&&key!==CACHE)
 await Promise.all(old.slice(0,-1).map(key=>caches.delete(key)))
 await caches.delete('arcm-pagina')
 await self.clients.claim()
})()))
self.addEventListener('message',event=>{
 // Actualizar requiere un clic en la aplicación. No se toca IndexedDB ni lo pendiente de subir.
 if(event.data?.type==='SKIP_WAITING')event.waitUntil(self.skipWaiting())
})
self.addEventListener('fetch',event=>{
 const {request}=event,url=new URL(request.url)
 if(request.method!=='GET'||url.origin!==self.location.origin||url.pathname==='/api'||url.pathname.startsWith('/api/'))return
 const current=staticUrl(request.url)
 // Las pestañas abiertas pueden pedir archivos con el hash de la versión anterior.
 const previousAsset=!url.search&&/^\/assets\/[^/]+\.(js|css|woff2?|svg|png)$/.test(url.pathname)
 if(!current&&!previousAsset)return
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE)
  const key=request.mode==='navigate'?'/index.html':url.pathname
  const cached=await cache.match(key)
  if(cached)return cached
  if(previousAsset){
   const keys=await caches.keys()
   for(const name of keys.filter(name=>name.startsWith(PREFIX)&&name!==CACHE).reverse()){
    const prior=await (await caches.open(name)).match(key)
    if(prior)return prior
   }
  }
  const response=await fetch(request)
  if(current&&response.ok&&response.type==='basic')await cache.put(key,response.clone())
  return response
 })())
})
