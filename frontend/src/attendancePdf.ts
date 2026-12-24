import {PDFDocument,StandardFonts,rgb,type PDFPage} from 'pdf-lib'
import {academy} from './academy'
import {read} from './archers/model'
import {visitsOn} from './attendance'

export async function report(period:string){
 const monthly=period.length===7
 const date=new Date((monthly?period+'-01':period)+'T12:00:00')
 const title=date.toLocaleDateString('es-MX',monthly?{month:'long',year:'numeric'}:{dateStyle:'long'})
 const days=monthly?new Date(date.getFullYear(),date.getMonth()+1,0).getDate():1
 const club=academy()
 const names=new Map(read().map(a=>[a.id,a.info.Nombre+' '+a.info.Apellidos]))
 const places=new Map(club.places.map(p=>[p.id,p.name]))
 const groups=new Map<string,Map<string,string[]>>()
 const present=new Set<string>()
 let total=0
 for(let i=1;i<=days;i++){
  const day=monthly?period+'-'+String(i).padStart(2,'0'):period
  for(const {archerId:id,field} of visitsOn(day)){
   const entries=groups.get(field)??new Map<string,string[]>()
   entries.set(id,[...(entries.get(id)??[]),day.slice(-2)])
   groups.set(field,entries);present.add(id);total++
  }
 }
 const missing=read().filter(a=>!a.inactive&&!present.has(a.id))
 const pdf=await PDFDocument.create()
 pdf.setTitle('ARCM - Asistencia '+period)
 const font=await pdf.embedFont(StandardFonts.Helvetica)
 const bold=await pdf.embedFont(StandardFonts.HelveticaBold)
 const ink=rgb(.09,.18,.31),blue=rgb(.15,.31,.66),light=rgb(.92,.95,.99),white=rgb(1,1,1)
 const supported=new Set(font.getCharacterSet())
 const clean=(s:string)=>Array.from(s.normalize().replace(/\s+/g,' '),c=>supported.has(c.codePointAt(0)!)?c:'?').join('')
 let page:PDFPage,y=0
 function text(s:string,x:number,b:number,size=10,strong=false,color=ink,width=530){
  const face=strong?bold:font
  const str=clean(s)
  page.drawText(str,{x,y:b,size:Math.min(size,size*width/Math.max(1,face.widthOfTextAtSize(str,size))),font:face,color})
 }
 function next(){
  page=pdf.addPage([612,792])
  page.drawRectangle({x:0,y:706,width:612,height:86,color:ink})
  text('ARCM   /   '+club.name,38,761,11,true,white,530)
  text('Asistencia '+(monthly?'mensual':'diaria'),38,726,22,true,white)
  text(title,357,728,13,true,white,220)
  text(present.size+(present.size===1?' arquero presente':' arqueros presentes')+'     /     '+total+(total===1?' asistencia':' asistencias')+'     /     '+missing.length+' sin registro',38,680,11,true,blue)
  y=659
 }
 next()
 function section(place:string,entries:Map<string,string[]>,unmarked=false){
  const rows=[...entries].sort(([a],[b])=>(names.get(a)||'').localeCompare(names.get(b)||'','es'))
  const count=rows.reduce((s,[,d])=>s+d.length,0)
  function header(){
   if(y<125)next()
   page.drawRectangle({x:36,y:y-26,width:540,height:26,color:blue})
   text(place,45,y-17,12,true,white,330)
   text(rows.length+(rows.length===1?' arquero':' arqueros')+(unmarked?'':'   /   '+count+(count===1?' asistencia':' asistencias')),390,y-17,10,true,white,176)
   text('ARQUERO',45,y-42,9,true,blue)
   if(!unmarked)text(monthly?'DÍAS DEL MES':'ESTADO',295,y-42,9,true,blue)
   if(monthly&&!unmarked)text('TOTAL',531,y-42,9,true,blue)
   y-=50
  }
  header()
  rows.forEach(([id,dates],index)=>{
   const lines:string[]=[]
   let line=''
   for(const c of clean(names.get(id)||'Sin ficha')){
    if(font.widthOfTextAtSize(line+c,10)>233){lines.push(line);line=''}
    line+=c
   }
   lines.push(line)
   const marks=unmarked?[]:monthly?Array.from({length:Math.ceil(dates.length/13)},(_,j)=>dates.slice(j*13,j*13+13).join(' ')):['Presente']
   const n=Math.max(lines.length,marks.length)
   if(y<53+n*21){next();header()}
   for(let i=0;i<n;i++){
    if(y<74){next();header()}
    if(index%2===0)page.drawRectangle({x:36,y:y-21,width:540,height:21,color:light})
    text(lines[i]||'',45,y-14)
    text(marks[i]||'',295,y-14,10,false,ink,222)
    if(monthly&&!unmarked&&!i)text(String(dates.length),541,y-14,10,true)
    y-=21
   }
  })
  y-=14
 }
 for(const [field,entries] of groups)section(places.get(field)||'Lugar sin ficha',entries)
 if(!total){text('Sin asistencias registradas en este periodo.',38,y-14);y-=36}
 if(missing.length)section('Sin registro en el periodo · directorio activo',new Map(missing.map(a=>[a.id,[]])),true)
 pdf.getPages().forEach((p,i)=>{
  page=p
  text('ARCM   /   '+period,38,26,9,true,blue)
  text('Página '+(i+1)+' de '+pdf.getPageCount(),480,26,9,false,ink,96)
 })
 return pdf.save()
}
