// Punto de entrada en Supabase Edge Functions. Los valores salen de Edge Functions > Secrets.
import {postgres} from './db.js'
import {masterKey} from './crypto.js'
import {handler} from './http.js'
import {Store} from './store.js'
import {backup} from './backup.js'
import {firestore} from './firestore.js'

declare const Deno:{env:{get(name:string):string|undefined},serve(run:(req:Request)=>Promise<Response>):void}

function need(name:string){
 const value=Deno.env.get(name)
 if(!value)throw Error('Falta el secreto '+name)
 return value
}
const origin=new URL(need('APP_ORIGIN')).origin
// Pocas conexiones: Supabase puede levantar varias copias de la función a la vez.
const db=postgres(need('DATABASE_URL'),need('DATABASE_CA').replaceAll('\\n','\n'),2)
const master=masterKey(need('ARCM_MASTER_KEY'))
const store=new Store(db,master)
// Sin el secreto de Firebase todo funciona igual; solo no hay respaldos.
const account=Deno.env.get('FIREBASE_SERVICE_ACCOUNT')

Deno.serve(handler(store,{origin,secureCookie:origin.startsWith('https:'),
 backup:account?()=>backup(db,master,firestore(account)):undefined}))
