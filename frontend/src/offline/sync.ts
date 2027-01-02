// Sube las capturas una por una sobre la versión actual de cada registro.
import {apply,docKey,type Op} from './ops.ts'

export type IO={
 read:(key:string)=>Promise<{version:number,value:unknown}>,
 write:(key:string,version:number,value:unknown)=>Promise<unknown>,
 info:(archerId:string)=>Promise<Record<string,string>|undefined>
}
export type Conflict={id:string,reason:string,locked?:boolean,due?:number}
export type Result={left:Op[],conflicts:Conflict[],sent:number,offline:boolean,expired:boolean}

export async function flush(ops:Op[],io:IO,forced:Set<string>=new Set()):Promise<Result>{
 const out:Result={left:[],conflicts:[],sent:0,offline:false,expired:false}
 for(const [index,op] of ops.entries()){
  try{
   for(let attempt=0;;attempt++){
    const doc=await io.read(docKey(op))
    const result=apply(op,doc.value,{force:forced.has(op.id),info:op.kind==='payment'?await io.info(op.archerId):undefined})
    if(result.status==='conflict'){out.left.push(op);out.conflicts.push({id:op.id,reason:result.reason!,...(result.locked?{locked:true}:{}),due:result.due});break}
    if(result.status==='done'){
     try{await io.write(docKey(op),doc.version,result.value)}
     catch(error){if((error as {status?:number}).status===409&&attempt<2)continue;throw error}
    }
    out.sent++;break
   }
  }catch(error){
   const {status,message}=error as {status?:number,message:string}
   // La sesión ya está en otra academia: se quedan para cuando se vuelva a la suya.
   if(status===412){out.left.push(...ops.slice(index));return out}
   // Sin red o sin sesión no tiene caso seguir: todo lo que falta se queda.
   if(!status||status===401||status>=500){
    out.left.push(...ops.slice(index))
    out.offline=status!==401;out.expired=status===401
    return out
   }
   out.left.push(op);out.conflicts.push({id:op.id,reason:message})
  }
 }
 return out
}
