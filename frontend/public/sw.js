// Guarda la página para abrirla sin internet. Las respuestas de /api nunca se guardan.
const name='arcm-pagina'
self.addEventListener('install',()=>self.skipWaiting())
self.addEventListener('activate',event=>event.waitUntil(clients.claim()))
self.addEventListener('message',event=>event.waitUntil(caches.open(name).then(cache=>cache.addAll(event.data))))
self.addEventListener('fetch',event=>{
 const {request}=event,url=new URL(request.url)
 if(request.method!=='GET'||url.origin!==location.origin||url.pathname.startsWith('/api/'))return
 // Primero la red, para no quedarse con una versión vieja; la copia es solo el respaldo.
 event.respondWith(fetch(request).then(response=>{
  if(response.ok){const copy=response.clone();caches.open(name).then(cache=>cache.put(request,copy))}
  return response
 }).catch(async()=>await caches.match(request,{ignoreVary:true})??(request.mode==='navigate'?await caches.match('/'):undefined)??Response.error()))
})
