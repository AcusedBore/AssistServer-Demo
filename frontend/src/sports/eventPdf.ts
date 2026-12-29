import {PDFDocument,StandardFonts,rgb,type PDFPage} from 'pdf-lib'
import {eventResults,type ReportPerson,type ReportRange} from './eventResults.ts'
import type {Meet} from './model.ts'

export async function eventPdf(event:Meet,people:ReportPerson[],ranges:ReportRange[],academyName:string){
 const report=eventResults(event,people,ranges)
 const pdf=await PDFDocument.create()
 pdf.setTitle(event.kind+' - '+event.title+' - Resultados generales')
 pdf.setAuthor(academyName)
 const font=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold)
 const supported=new Set(font.getCharacterSet())
 const clean=(s:string)=>Array.from(s.normalize().replace(/\s+/g,' '),c=>supported.has(c.codePointAt(0)!)?c:'?').join('')
 const ink=rgb(.09,.18,.31),blue=rgb(.15,.31,.66),light=rgb(.95,.97,.99),white=rgb(1,1,1),red=rgb(.65,.10,.18),pink=rgb(1,.92,.93)
 const w=595.28,h=841.89,left=36,width=w-72
 const widths=[160,97,65,80,44,width-446]
 const xs=widths.map((_,i)=>left+widths.slice(0,i).reduce((a,b)=>a+b,0))
 let page:PDFPage,y=0
 function text(value:string,x:number,bottom:number,size=9,strong=false,color=ink,max=width){
  const face=strong?bold:font,s=clean(value)
  const fit=Math.min(size,size*max/Math.max(1,face.widthOfTextAtSize(s,size)))
  page.drawText(s,{x,y:bottom,size:fit,font:face,color})
 }
 function wrap(value:string,max:number,size=9.5){
  const lines:string[]=[];let line=''
  for(const word of clean(value).split(' ')){
   const next=line?line+' '+word:word
   if(font.widthOfTextAtSize(next,size)<=max){line=next;continue}
   if(line){lines.push(line);line=''}
   for(const c of word){
    if(font.widthOfTextAtSize(line+c,size)>max){lines.push(line);line=''}
    line+=c
   }
  }
  lines.push(line.trim());return lines
 }
 function next(){
  page=pdf.addPage([w,h])
  page.drawRectangle({x:0,y:h-176,width:w,height:176,color:ink})
  text('ARCM  /  '+academyName,left,h-35,10,true,white)
  text('Resultados generales',left,h-64,21,true,white)
  const lines=wrap(event.title,width,14)
  lines.slice(0,3).forEach((s,i)=>text(s+(i===2&&lines.length>3?'...':''),left,h-88-i*17,14,true,white))
  text(event.kind+'  |  '+event.day.split('-').reverse().join('/')+' '+event.time,left,h-146,10,false,white)
  text('Sede: '+event.site,left,h-163,10,false,white)
  text(report.total+' convocados  /  '+report.captured+' capturados  /  '+report.pending+' pendientes',left,h-195,10,true,blue)
  text('Marca mínima: '+(report.hasSpecific?'por división y género':report.minimum===undefined?'sin definir':report.minimum+' puntos')+'  /  '+report.below+' por debajo',left,h-211,10,true,report.below?red:blue)
  y=h-229
 }
 function groupHeader(name:string,continuation=false){
  if(y<125)next()
  page.drawRectangle({x:left,y:y-25,width,height:25,color:blue})
  text(name+(continuation?' - continuación':''),left+8,y-17,11,true,white,width-16)
  y-=25
  page.drawRectangle({x:left,y:y-23,width,height:23,color:light})
  ;['ARQUERO','MODALIDAD','DISTANCIA','PUNTOS',event.kind==='Competencia'?'LUGAR':'','MARCA'].forEach((s,i)=>text(s,xs[i]+6,y-15,8,true,blue,widths[i]-12))
  y-=23
 }
 next()
 for(const group of report.groups){
  groupHeader(group.name+' - '+report.year)
  group.rows.forEach((row,index)=>{
   const values=[row.name,row.mode,row.distance,row.captured?row.score+' / '+row.max:row.pending?'Pendiente':'Revisar',event.kind==='Competencia'?(row.place||'-'):'-',row.minimum===undefined?row.mark:row.minimum+' pts - '+row.mark]
   const lines=values.map((s,i)=>wrap(s,widths[i]-12)),n=Math.max(...lines.map(a=>a.length))
   const fullHeight=Math.max(26,n*12+12)
   // Mantén la ficha completa en una página, salvo textos que excedan una página entera.
   if(y-fullHeight<48&&fullHeight<=h-325){next();groupHeader(group.name+' - '+report.year,true)}
   let offset=0
   while(offset<n){
    if(y<76){next();groupHeader(group.name+' - '+report.year,true)}
    const count=Math.min(n-offset,Math.max(1,Math.floor((y-60)/12)))
    const height=Math.max(26,count*12+12)
    page.drawRectangle({x:left,y:y-height,width,height,color:row.belowMinimum?pink:index%2===0?light:white})
    lines.forEach((cell,i)=>cell.slice(offset,offset+count).forEach((s,j)=>text(s,xs[i]+6,y-17-j*12,9.5,i===0||row.belowMinimum,row.belowMinimum?red:ink,widths[i]-12)))
    page.drawLine({start:{x:left,y:y-height},end:{x:left+width,y:y-height},thickness:.3,color:rgb(.85,.89,.93)})
    y-=height;offset+=count
    if(offset<n){next();groupHeader(group.name+' - '+report.year,true)}
   }
  })
  y-=16
 }
 if(!report.total)text('Este evento todavía no tiene convocados.',left,y-16,11)
 pdf.getPages().forEach((p,i)=>{
  page=p
  text('Marca mínima de referencia; no limita la participación.',left,35,8,false,blue)
  text('ARCM / '+event.day,left,22,8,false,ink)
  text('Página '+(i+1)+' de '+pdf.getPageCount(),w-132,22,8,false,ink,96)
 })
 return pdf.save()
}
