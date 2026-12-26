export type Grant={name:string,exempt:boolean,active:boolean}
export function grantOptions(items:Grant[],current=''){
 const names=['Sin beca',...items.filter(x=>x.active).map(x=>x.name)]
 if(current&&!names.includes(current))names.push(current)
 return names
}
export const isExempt=(items:Grant[],name:string)=>items.some(x=>x.name===name&&x.exempt)
