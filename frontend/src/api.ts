export type Me={name:string,role:'superadmin'|'owner'|'admin'|'coach',academy:{id:string,name:string}|null}
export class ApiError extends Error{
 constructor(public status:number,message:string){super(message)}
}
export async function api<T=unknown>(path:string,method='GET',body?:unknown):Promise<T>{
 let response:Response
 try{
  response=await fetch('/api/'+path,{method,headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)})
 }catch{throw new ApiError(0,'No se pudo conectar con el servidor.')}
 const data=await response.json().catch(()=>null)
 // Una página sin servidor detrás contesta HTML: no es una respuesta válida.
 if(!response.ok||data===null)throw new ApiError(response.status,response.status===429?'Demasiados intentos. Espera un minuto.':
  data?.message&&response.status<500?data.message:'No se pudo conectar con el servidor.')
 return data as T
}
