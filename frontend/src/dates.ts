// Fechas escritas como dd/mm/aaaa y guardadas como aaaa-mm-dd.
export function parseDate(text:string){
 const t=text.trim()
 const m=/^(\d{1,2})[\/\-. ](\d{1,2})[\/\-. ](\d{4})$/.exec(t)??/^(\d{2})(\d{2})(\d{4})$/.exec(t)
 if(!m)return
 const [d,mo,y]=[m[1],m[2],m[3]].map(Number)
 const date=new Date(Date.UTC(y,mo-1,d))
 if(date.getUTCMonth()!==mo-1||date.getUTCDate()!==d)return
 return date.toISOString().slice(0,10)
}
export const showDate=(iso:string)=>iso?iso.split('-').reverse().join('/'):''
// Casillas del mes, de lunes a domingo; las vacías son de otro mes.
export function monthGrid(month:string){
 const [y,m]=month.split('-').map(Number)
 const before=(new Date(Date.UTC(y,m-1,1)).getUTCDay()+6)%7
 const days=new Date(Date.UTC(y,m,0)).getUTCDate()
 return [...Array<string>(before).fill(''),...Array.from({length:days},(_,i)=>month+'-'+String(i+1).padStart(2,'0'))]
}
