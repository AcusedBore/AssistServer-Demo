// Junta lo que un equipo tenía guardado solo en su navegador con lo que ya está en la base.
type Row={id?:string,archerId?:string}
export function merge(key:string,server:unknown,local:unknown):unknown{
 if(server===undefined)return local
 if(key==='settings.v1'||key==='categories.v1')return server
 const same=(x:Row)=>key==='payments.v1'?JSON.stringify(x):key.startsWith('attendance.')?x.archerId:x.id
 const known=new Set((server as Row[]).map(same))
 return [...server as Row[],...(local as Row[]).filter(x=>!known.has(same(x)))]
}
