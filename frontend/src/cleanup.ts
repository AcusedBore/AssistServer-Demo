// Saca del navegador lo que versiones anteriores guardaban ahí, sin perder lo que aún no está en la base.
import {merge} from './merge.ts'

// Registros que se guardan en la base (ver backend/src/docs.ts).
export const synced=/^(payments|coaches|events|meets|categories|settings)\.v1$|^attendance\.v[12]\.\d{4}-\d{2}-\d{2}$/
const names=(db:Storage)=>Array.from({length:db.length},(_,i)=>db.key(i)!)

// Al abrir: borra las copias de la base y los datos ficticios de las academias de prueba.
export function clean(db:Storage){
 const keys=names(db)
 for(const marker of keys){
  const found=/^(assistserver\.[^.]+\.)(synced|demo)\.v1$/.exec(marker)
  if(!found)continue
  const [,base,kind]=found
  if(kind==='demo'){keys.filter(k=>k.startsWith(base)).forEach(k=>db.removeItem(k));continue}
  try{
   for(const key of JSON.parse(db.getItem(marker)!) as string[])db.removeItem(base+key)
   db.removeItem(marker)
  }catch{/* lista ilegible: mejor no borrar nada */}
 }
}

// Lo nunca subido pasa a "local.<clave>"; se borra solo cuando la base confirma que lo guardó.
export function setAside(db:Storage,base:string){
 for(const full of names(db)){
  const key=full.slice(base.length)
  if(!full.startsWith(base)||!synced.test(key))continue
  const stash=base+'local.'+key,held=db.getItem(stash),raw=db.getItem(full)!
  try{db.setItem(stash,held===null?raw:JSON.stringify(merge(key,JSON.parse(held),JSON.parse(raw))))}
  catch{continue}
  db.removeItem(full)
 }
}
