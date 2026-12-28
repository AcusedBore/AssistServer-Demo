export const defaultMonthlyFee='1200'
export const defaultRegistrationFee='0'
export const defaultDistances=['Cortas','5 m','18 m','30 m','40 m','50 m','70 m']

function amount(value:string,label:string){
 const fee=value.trim()
 if(!/^\d+(\.\d{1,2})?$/.test(fee)||Number(fee)>1000000)
  throw Error('Escribe '+label+' válida, de 0 a 1,000,000 MXN y hasta dos decimales.')
 return String(Number(fee))
}
export function academyFees(monthlyFee:string,registrationFee:string){
 return {monthlyFee:amount(monthlyFee,'una mensualidad'),registrationFee:amount(registrationFee,'una inscripción')}
}
export type DistanceRow={label:string,value:string,unit:'m'|'yd',legacy?:string}
export function distanceRows(values:string[]):DistanceRow[]{
 return values.map(text=>{
  const match=/^(?:(.*?)\s*·\s*)?(\d+(?:\.\d{1,2})?)\s*(m|metros?|yd|yardas?)$/i.exec(text.trim())
  return match?{label:match[1]??'',value:match[2],unit:/^(yd|yarda)/i.test(match[3])?'yd':'m'}:
   {label:text,value:'',unit:'m',legacy:text}
 })
}
export function academyDistances(rows:DistanceRow[]){
 const distances=rows.map(row=>{
  const label=row.label.trim(),value=row.value.trim()
  if(!value&&row.legacy===label)return label
  if(!/^\d+(\.\d{1,2})?$/.test(value)||Number(value)<=0||Number(value)>1000||!['m','yd'].includes(row.unit))
   throw Error('Indica una distancia mayor a 0 y hasta 1,000, en metros o yardas, con hasta dos decimales.')
  return (label?label+' · ':'')+Number(value)+' '+row.unit
 })
 const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
 if(!distances.length||distances.length>50||distances.some(s=>s.length>40)||new Set(distances.map(normalize)).size!==distances.length)
  throw Error('Agrega de 1 a 50 distancias únicas, de hasta 40 caracteres incluyendo nombre y medida.')
 return distances
}
