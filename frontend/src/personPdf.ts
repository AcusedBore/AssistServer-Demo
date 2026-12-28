import {PDFDocument,StandardFonts,rgb,type PDFPage} from 'pdf-lib'
import type {PersonReport} from './personReport.ts'

export async function personPdf(report:PersonReport,academy:string){
 const pdf=await PDFDocument.create()
 pdf.setTitle('Ficha de '+report.kind.toLowerCase()+' - '+report.name);pdf.setAuthor(academy)
 const font=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold)
 const supported=new Set(font.getCharacterSet())
 const clean=(s:string)=>Array.from(s.replace(/\s+/g,' '),c=>supported.has(c.codePointAt(0)!)?c:'?').join('')
 const ink=rgb(.1,.2,.33),blue=rgb(.17,.3,.65)
 let page!:PDFPage,y=0
 function lines(value:string,size=10){
  const result:string[]=[];let line=''
  for(const char of clean(value)){
   if(font.widthOfTextAtSize(line+char,size)>515){result.push(line);line=''}
   line+=char
  }
  result.push(line);return result
 }
 function next(){
  page=pdf.addPage([595.28,841.89]);y=796
  page.drawText('ARCM / Ficha de '+report.kind.toLowerCase(),{x:40,y,size:16,font:bold,color:blue});y-=24
  for(const value of [academy,report.name])for(const line of lines(value)){
   page.drawText(line,{x:40,y,size:10,font,color:ink});y-=14
  }
  y-=14
 }
 next()
 for(const section of report.sections){
  if(y<105)next()
  page.drawText(clean(section.title),{x:40,y,size:12,font:bold,color:blue});y-=23
  for(const [label,value] of section.rows){
   const chunks=value.split(/\r?\n/).flatMap(part=>lines(label+': '+part))
   for(const line of chunks){
    if(y<55){next();page.drawText(clean(section.title)+' (continuación)',{x:40,y,size:11,font:bold,color:blue});y-=23}
    page.drawText(line,{x:40,y,size:10,font,color:ink});y-=14
   }
   y-=6
  }
  y-=12
 }
 pdf.getPages().forEach((p,i)=>p.drawText('Ficha personal / '+(i+1)+' de '+pdf.getPageCount(),{x:40,y:25,size:8,font,color:ink}))
 return pdf.save()
}
