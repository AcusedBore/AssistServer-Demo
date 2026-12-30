export type Me={id?:string,name:string,role:'superadmin'|'owner'|'admin'|'coach'|'seller'|'viewer',permissions?:string[],academy:{id:string,name:string,off?:string[]}|null,medicalPrivacy?:boolean}
export class ApiError extends Error{
 constructor(public status:number,message:string){super(message)}
}
export async function api<T=unknown>(path:string,method='GET',body?:unknown):Promise<T>{
 const unavailable='El servidor de ARCM no respondió correctamente. Intenta de nuevo más tarde.'
 let response:Response
 try{
  response=await fetch('/api/'+path,{method,headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)})
 }catch{
  // Avisa para ofrecer la captura sin internet.
  globalThis.dispatchEvent?.(new Event('unreachable'))
  throw new ApiError(0,'No se pudo conectar con el servidor.')
 }
 globalThis.dispatchEvent?.(new Event('reachable'))
 if(!response.headers.get('content-type')?.includes('application/json'))throw new ApiError(503,unavailable)
 const data=await response.json().catch(()=>{throw new ApiError(503,unavailable)})
 if(!response.ok)throw new ApiError(response.status,response.status===429?'Demasiados intentos. Espera un minuto.':
  data?.message&&response.status<500?data.message:'No se pudo conectar con el servidor.')
 return data as T
}

export async function profile(path:'me'|'context'|'login',method='GET',body?:unknown):Promise<Me>{
 const data=await api<Me|null>(path,method,body)
 if(!data||typeof data.name!=='string'||!['superadmin','owner','admin','coach','seller','viewer'].includes(data.role)||
  (data.academy!==null&&(!data.academy||typeof data.academy.id!=='string'||typeof data.academy.name!=='string'))){
  throw new ApiError(503,'El servidor de ARCM no devolvió un perfil válido.')
 }
 return data
}
