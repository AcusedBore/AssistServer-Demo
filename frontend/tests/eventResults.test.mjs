import test from 'node:test'
import assert from 'node:assert/strict'
import {PDFDocument} from 'pdf-lib'
import {eventResults,minimumMark} from '../src/sports/eventResults.ts'
import {eventPdf} from '../src/sports/eventPdf.ts'
import {valid,applyScores} from '../src/sports/model.ts'

const ranges=[{name:'Sub 13',min:0},{name:'Sub 15',min:13},{name:'Sub 18',min:15}]
const row=(id,score)=>({id,score,max:'360',mode:'Recurvo Olímpico',distance:'18 m',place:''})
const event={id:'e',kind:'Control',title:'Control general',day:'2026-12-27',time:'17:00',site:'ARCUM',coach:'',minimum:'250',rows:[row('a','249'),row('b','250'),row('c',''),row('d','0')]}
const people=[{id:'a',info:{Nombre:'Zoé',Apellidos:'Pérez',Nacimiento:'2014-12-30'}},{id:'b',info:{Nombre:'Ana',Apellidos:'García',Nacimiento:'2014-01-02'}},{id:'c',info:{Nombre:'Luis',Nacimiento:'2012-05-01'}},{id:'d',info:{Nombre:'María',Nacimiento:'2010-05-01'}}]

test('marca solo resultados capturados por debajo; igualdad cumple y pendientes son neutrales',()=>{
 const original=JSON.stringify(event),report=eventResults(event,people,ranges)
 assert.deepEqual([report.total,report.captured,report.pending,report.below],[4,3,1,2])
 assert.equal(report.rows.find(r=>r.id==='a').belowMinimum,true)
 assert.equal(report.rows.find(r=>r.id==='b').mark,'Cumple')
 assert.equal(report.rows.find(r=>r.id==='c').mark,'Pendiente')
 assert.equal(report.rows.find(r=>r.id==='c').belowMinimum,false)
 assert.equal(report.rows.find(r=>r.id==='d').belowMinimum,true)
 assert.deepEqual(report.groups.map(g=>g.name),['Sub 13','Sub 15','Sub 18'])
 assert.equal(JSON.stringify(event),original)
})

test('la marca no bloquea participantes ni resultados y funciona con eventos anteriores sin referencia',()=>{
 assert.equal(valid(event.rows[0]),true)
 const edited=applyScores(event,new Map([['a',{score:'1',place:''}]]))
 assert.equal(edited.minimum,'250');assert.equal(edited.rows.length,4)
 assert.equal(edited.rows[0].score,'1')
 assert.equal(eventResults({...event,minimum:undefined},people,ranges).below,0)
 assert.equal(eventResults({...event,minimum:'0'},people,ranges).below,0)
 assert.equal(eventResults({...event,rows:[row('a','361')]},people,ranges).rows[0].mark,'Revisar')
 assert.equal(eventResults({...event,rows:[]},people,ranges).total,0)
 for(const value of ['',undefined,'-1','1.5','NaN'])assert.equal(minimumMark(value),undefined)
})

test('genera PDF válido con varias páginas, acentos y resultados pendientes',async()=>{
 const large={...event,kind:'Competencia',title:'Competencia de evaluación',rows:Array.from({length:100},(_,i)=>({...row('id-'+i,i%5===0?'':String(200+i%100)),place:String(i+1)}))}
 const names=large.rows.map((r,i)=>({id:r.id,info:{Nombre:'María José '+i,Apellidos:'Pérez de la Fuente '.repeat(i%4+1),Nacimiento:'2014-01-01'}}))
 const bytes=await eventPdf(large,names,ranges,'Academia de práctica')
 assert.equal(new TextDecoder().decode(bytes.slice(0,5)),'%PDF-')
 const pdf=await PDFDocument.load(bytes)
 assert.ok(pdf.getPageCount()>1)
 assert.equal(pdf.getTitle(),'Competencia - Competencia de evaluación - Resultados generales')
 assert.equal(pdf.getAuthor(),'Academia de práctica')
 const empty=await PDFDocument.load(await eventPdf({...event,rows:[]},[],ranges,'Academia'))
 assert.equal(empty.getPageCount(),1)
})

for(const kind of ['Control','Competencia'])test(kind+' compara por división y género con respaldo opcional',()=>{
 const roster=people.map((p,i)=>({...p,info:{...p.info,Género:['Femenino','Masculino','Masculino',''][i]}}))
 const meet={...event,kind,divisionMinimums:{'Sub 13':{Masculino:'260',Femenino:'249'},'Sub 15':{Masculino:'0'}},
  rows:event.rows}
 const report=eventResults(applyScores(meet,new Map()),roster,ranges)
 assert.deepEqual(report.rows.map(r=>[r.id,r.minimum,r.mark]),[['b',260,'Bajo mínimo'],['a',249,'Cumple'],['c',0,'Pendiente'],['d',250,'Bajo mínimo']])
 assert.equal(report.groups.length,4)
 assert.equal(eventResults({...meet,minimum:undefined},roster,ranges).rows.at(-1).mark,'Sin referencia')
})
