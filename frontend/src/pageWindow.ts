export const pageSizes=[10,25,50] as const
// Cuántas filas entran en el alto libre; nunca menos de cinco para que la lista siga siendo útil.
export const fitCount=(space:number,row:number)=>row>0?Math.max(5,Math.floor(space/row)):10
// size 0 es «Auto»: las filas que caben en la pantalla (fit).
export function pageWindow(total:number,page=1,size=10,fit=10){
 const limit=size===0?fit:pageSizes.includes(size as typeof pageSizes[number])?size:10
 const count=Math.max(0,Math.floor(total)),pages=Math.max(1,Math.ceil(count/limit))
 const current=Math.max(1,Math.min(pages,Number.isFinite(page)?Math.floor(page):1))
 const offset=(current-1)*limit
 return {page:current,pages,size:limit,total:count,offset,start:count?offset+1:0,end:Math.min(offset+limit,count)}
}
