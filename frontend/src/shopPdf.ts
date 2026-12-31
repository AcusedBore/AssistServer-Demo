import {PDFDocument,StandardFonts,rgb,type PDFPage} from 'pdf-lib'
import {academy} from './academy'
import {balance,paid,statusOf,type shopReport} from './shop'
import {money,shortDay} from './shopData'

type Column=[title:string,width:number,right?:boolean]

export async function shopPdf(report:ReturnType<typeof shopReport>,today:string){
 const daily=report.period.kind==='day'
 const title=new Date(report.period.value+(daily?'':'-01')+'T12:00:00').toLocaleDateString('es-MX',daily?{day:'numeric',month:'long',year:'numeric'}:{month:'long',year:'numeric'})
 const pdf=await PDFDocument.create()
 pdf.setTitle('ARCM - Tienda '+report.period.value)
 const font=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold)
 const ink=rgb(.09,.18,.31),blue=rgb(.15,.31,.66),light=rgb(.92,.95,.99),white=rgb(1,1,1)
 const supported=new Set(font.getCharacterSet())
 const clean=(s:string)=>Array.from(s.normalize().replace(/\s+/g,' '),c=>supported.has(c.codePointAt(0)!)?c:'?').join('')
 let page:PDFPage,y=0
 // Lo que no cabe en su columna se recorta, sin encimarse con la siguiente.
 function text(value:string,x:number,base:number,width:number,size=10,strong=false,color=ink,right=false){
  const face=strong?bold:font
  let str=clean(value)
  if(face.widthOfTextAtSize(str,size)>width){
   while(str&&face.widthOfTextAtSize(str+'...',size)>width)str=str.slice(0,-1)
   str+='...'
  }
  page.drawText(str,{x:right?x+width-face.widthOfTextAtSize(str,size):x,y:base,size,font:face,color})
 }
 function next(){
  page=pdf.addPage([612,792])
  page.drawRectangle({x:0,y:706,width:612,height:86,color:ink})
  text('ARCM   /   '+academy().name,38,761,530,11,true,white)
  text('Reporte de tienda',38,726,300,22,true,white)
  text(title,357,728,217,13,true,white,true)
  y=680
 }
 function table(heading:string,columns:Column[],rows:string[][],empty:string){
  const header=()=>{
   page.drawRectangle({x:36,y:y-18,width:540,height:20,color:blue})
   let x=42
   for(const [name,width,right] of columns){text(name,x,y-12,width-8,9,true,white,right);x+=width}
   y-=34
  }
  if(y<130)next()
  text(heading,38,y-4,530,13,true,blue);y-=18
  if(!rows.length){text(empty,38,y-4,530);y-=30;return}
  header()
  rows.forEach((row,i)=>{
   if(y<60){next();header()}
   if(i%2===0)page.drawRectangle({x:36,y:y-5,width:540,height:18,color:light})
   let x=42
   row.forEach((cell,c)=>{text(cell,x,y,columns[c][1]-8,10,false,ink,columns[c][2]);x+=columns[c][1]})
   y-=18
  })
  y-=18
 }
 next()
 table(daily?'Resumen del día':'Resumen del mes',[['CONCEPTO',370],['IMPORTE',164,true]],[
  ['Vendido ('+report.pieces+' piezas)',money(report.sold)],['Descuentos dados',money(report.discounts)],
  ['Costo de compra de lo vendido',money(report.cost)],['Ganancia',money(report.profit)],
  ...report.withoutCost?[['Vendido sin costo registrado (no entra en la ganancia)',money(report.withoutCost)]]:[],
  ['Dinero recibido (contado y abonos)',money(report.received)]],'')
 const methods=[...new Set([...Object.keys(report.cash),...Object.keys(report.installments)])]
 table('Cómo se recibió el dinero',[['FORMA DE PAGO',234],['CONTADO',150,true],['ABONOS',150,true]],
  methods.map(m=>[m,money(report.cash[m]??0),money(report.installments[m]??0)]),'No se recibió dinero en este período.')
 table(daily?'Ventas del día':'Ventas por día',[['DÍA',270],['PIEZAS',100,true],['VENDIDO',164,true]],
  report.days.map(d=>[shortDay(d.day),String(d.pieces),money(d.sold)]),'Sin ventas en este período.')
 table('Ventas por producto',[['ID',70],['PRODUCTO',220],['PIEZAS',60,true],['VENDIDO',92,true],['GANANCIA',92,true]],
  report.products.map(p=>[p.code,p.name,String(p.pieces),money(p.sold),p.complete?money(p.profit):'Sin costo']),'Sin ventas en este período.')
 table('Quién debe (saldo actual al '+shortDay(today)+')',[['NOMBRE',150],['TELÉFONO',84],['LÍMITE',70],['ESTADO',62],['ABONADO',84,true],['FALTA',84,true]],
  report.owing.map(a=>[a.name,a.phone||'-',a.due?shortDay(a.due):'-',statusOf(a,today)==='vencida'?'Vencida':'Pendiente',money(paid(a)),money(balance(a))]),'Nadie debe.')
 if(report.cancelled.length)table('Cuentas canceladas con abonos en el período',[['NOMBRE',370],['ABONADO',164,true]],
  report.cancelled.map(a=>[a.name,money(a.paidInPeriod)]),'')
 pdf.getPages().forEach((p,i)=>{
  page=p
  text('ARCM   /   '+report.period.value,38,26,200,9,true,blue)
  text('Página '+(i+1)+' de '+pdf.getPageCount(),456,26,118,9,false,ink,true)
 })
 return pdf.save()
}
