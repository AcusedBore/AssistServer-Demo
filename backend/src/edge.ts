// Punto de entrada en Supabase Edge Functions. Los valores salen de Edge Functions > Secrets.
import {postgres} from './db.js'
import {masterKey} from './crypto.js'
import {handler} from './http.js'
import {Store} from './store.js'

declare const Deno:{env:{get(name:string):string|undefined},serve(run:(req:Request)=>Promise<Response>):void}

function need(name:string){
 const value=Deno.env.get(name)
 if(!value)throw Error('Falta el secreto '+name)
 return value
}
const origin=new URL(need('APP_ORIGIN')).origin
// Pocas conexiones: Supabase puede levantar varias copias de la función a la vez.
const db=postgres(need('DATABASE_URL'),need('DATABASE_CA').replaceAll('\\n','\n'),2)
const store=new Store(db,masterKey(need('ARCM_MASTER_KEY')))

Deno.serve(handler(store,{origin,secureCookie:origin.startsWith('https:')}))
