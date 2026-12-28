// Los datos viven solo en memoria: se van al cerrar la pestaña. Misma forma que localStorage para quien lo lee.
const map=new Map<string,string>()
export const store:Storage={
 get length(){return map.size},
 key:i=>[...map.keys()][i]??null,
 getItem:k=>map.get(k)??null,
 setItem:(k,v)=>{map.set(k,String(v))},
 removeItem:k=>{map.delete(k)},
 clear:()=>map.clear()
}
