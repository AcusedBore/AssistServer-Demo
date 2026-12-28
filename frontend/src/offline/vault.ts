// Guarda cifrado en IndexedDB. La llave no se puede exportar desde el navegador.
export type Disk={get:(k:string)=>Promise<any>,set:(k:string,v:unknown)=>Promise<unknown>,del:(k:string)=>Promise<unknown>}

export function vault(disk:Disk){
 let ready:Promise<CryptoKey>|undefined
 const key=()=>ready??=(async()=>{
  const saved=await disk.get('key')
  if(saved)return saved as CryptoKey
  const made=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt'])
  await disk.set('key',made)
  return made
 })()
 return {
  async set(name:string,value:unknown){
   const iv=crypto.getRandomValues(new Uint8Array(12))
   const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode(name)},await key(),new TextEncoder().encode(JSON.stringify(value)))
   await disk.set(name,{iv,data})
  },
  async get<T=any>(name:string):Promise<T|undefined>{
   const saved=await disk.get(name)
   if(!saved)return undefined
   const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:saved.iv,additionalData:new TextEncoder().encode(name)},await key(),saved.data)
   return JSON.parse(new TextDecoder().decode(plain))
  },
  del:(name:string)=>disk.del(name)
 }
}

export function indexed():Disk{
 const open=()=>new Promise<IDBDatabase>((done,fail)=>{
  const request=indexedDB.open('arcm',1)
  request.onupgradeneeded=()=>request.result.createObjectStore('vault')
  request.onsuccess=()=>done(request.result)
  request.onerror=()=>fail(request.error)
 })
 async function run<T>(mode:IDBTransactionMode,act:(s:IDBObjectStore)=>IDBRequest<T>){
  const db=await open()
  try{
   return await new Promise<T>((done,fail)=>{
    const tx=db.transaction('vault',mode),request=act(tx.objectStore('vault'))
    tx.oncomplete=()=>done(request.result)
    tx.onerror=tx.onabort=()=>fail(tx.error)
   })
  }finally{db.close()}
 }
 return {get:k=>run('readonly',s=>s.get(k)),set:(k,v)=>run('readwrite',s=>s.put(v,k)),del:k=>run('readwrite',s=>s.delete(k))}
}
