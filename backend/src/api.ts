// Sirve las rutas en tu computadora (desarrollo y pruebas). En internet las sirve Supabase: ver edge.ts.
import {createServer} from 'node:http'
import type {AddressInfo} from 'node:net'
import {Readable} from 'node:stream'
import {handler,type Options} from './http.js'
import type {Store} from './store.js'

export {password,type Options} from './http.js'

export async function appFor(store:Store,options:Options){
 const handle=handler(store,options)
 const server=createServer(async(req,res)=>{
  try{
   const headers=new Headers()
   for(const [key,value] of Object.entries(req.headers))if(value!==undefined)headers.set(key,String(value))
   const hasBody=!['GET','HEAD'].includes(req.method!)
   const response=await handle(new Request('http://local'+req.url,{method:req.method,headers,
    body:hasBody?Readable.toWeb(req) as any:undefined,duplex:'half'} as RequestInit))
   res.statusCode=response.status
   response.headers.forEach((value,key)=>res.setHeader(key,value))
   res.end(Buffer.from(await response.arrayBuffer()))
   req.resume()
  }catch(error){
   console.error((error as Error).message)
   res.statusCode=500;res.end()
  }
 })
 return {
  listen:(port:number,host:string)=>new Promise<void>((done,fail)=>{server.once('error',fail);server.listen(port,host,done)}),
  getUrl:async()=>'http://127.0.0.1:'+(server.address() as AddressInfo).port,
  close:()=>new Promise<void>(done=>{server.closeAllConnections();server.close(()=>done())})
 }
}
