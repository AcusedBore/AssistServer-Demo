export const resources=['archers','grants','docs'] as const
export type Resource=typeof resources[number]
export type DataState={phase:'loading'|'ready'|'error',ready:boolean,hasData:boolean,message?:string}
export type DataStates=Record<Resource,DataState>
export const resourceLabels:Record<Resource,string>={archers:'Directorio de arqueros',grants:'Becas',docs:'Registros de la academia'}
export const emptyDataStates=():DataStates=>Object.fromEntries(resources.map(key=>[key,{phase:'loading',ready:false,hasData:false}])) as DataStates
export const sessionExpired=(error:unknown)=>typeof error==='object'&&error!==null&&'status' in error&&error.status===401

const access:Record<Resource,boolean>={archers:false,grants:false,docs:false}
export const resetDataAccess=()=>resources.forEach(key=>{access[key]=false})
export const setDataAccess=(key:Resource,ready:boolean)=>{access[key]=ready}
export function assertDataReady(keys:Resource[]){
 const missing=keys.filter(key=>!access[key])
 if(missing.length)throw Error('Falta actualizar '+missing.map(key=>resourceLabels[key].toLowerCase()).join(', ')+'. Usa Reintentar antes de guardar.')
}

export function pageResources(page:string):Resource[]{
 if(page==='usuarios')return []
 if(page==='entrenadores'||page==='configuracion'||page==='calendario'||page==='inventario'||page==='tienda'||page==='productos')return ['docs']
 if(page==='importar')return ['archers']
 if(page==='arqueros')return ['archers','docs','grants']
 return ['archers','docs']
}

// Una petición por recurso a la vez. Un fallo conserva la identidad y los datos anteriores.
export function createDataLoader(operations:Record<Resource,()=>Promise<void>>,onState:(key:Resource,state:DataState)=>void,onExpired:()=>void){
 const states=emptyDataStates(),pending=new Map<Resource,Promise<void>>()
 let active=true
 function update(key:Resource,state:DataState){if(active){states[key]=state;onState(key,state)}}
 function run(key:Resource):Promise<void>{
  if(!active)return Promise.resolve()
  const current=pending.get(key)
  if(current)return current
  update(key,{...states[key],phase:'loading',message:undefined})
  const request=Promise.resolve().then(()=>operations[key]()).then(()=>{
   update(key,{phase:'ready',ready:true,hasData:true})
  }).catch(error=>{
   if(!active)return
   if(sessionExpired(error)){active=false;onExpired();return}
   update(key,{phase:'error',ready:false,hasData:states[key].hasData,message:error instanceof Error?error.message:'No se pudo completar la carga.'})
  }).finally(()=>pending.delete(key))
  pending.set(key,request)
  return request
 }
 return {load:async(keys:Resource[]=[...resources])=>{await Promise.all(resources.filter(key=>keys.includes(key)).map(run))},dispose:()=>{active=false},isActive:()=>active}
}
