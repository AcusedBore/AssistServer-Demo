// Un teléfono puede tener señal y no tener internet: solo vale que el servidor conteste.
export async function reachable(get:typeof fetch=fetch,limit=10000):Promise<boolean>{
 try{return (await get('/api/health',{cache:'no-store',signal:AbortSignal.timeout(limit)})).ok}
 catch{return false}
}
// Con todo bien se pregunta cada 20 segundos; ya sin conexión, en cada vuelta.
export const due=(failing:boolean,now:number,last:number)=>failing||now-last>=20000
