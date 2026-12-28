import test from 'node:test'
import assert from 'node:assert/strict'
import {PDFDocument} from 'pdf-lib'
import {personReport} from '../src/personReport.ts'
import {personPdf} from '../src/personPdf.ts'

const person={id:'ficticio',info:{Nombre:'María',Apellidos:'López',Nacimiento:'2012-03-01',Mensualidad:'1000','Padre · Nombre':'Tutor ficticio','Padre · Responsable de mensualidades':'Sí','Médico · Alergias':'Dato ficticio','Seguro · Número de seguro o póliza':'000-ABC',Observaciones:'Línea uno\nLínea dos'},primary:0,kits:[{mode:'Recurvo',name:'Prueba',data:{'Riser · Marca':'Marca ficticia'},history:[{date:'2026-12-01',mode:'Recurvo',name:'Anterior',data:{'Riser · Marca':'Anterior'}}]}]}

test('la ficha de consulta incluye datos, equipo e historial sin modificar el registro',()=>{
 const before=structuredClone(person),report=personReport(person,'Arquero',{billing:true,medical:true},'Sub-15')
 const rows=report.sections.flatMap(section=>section.rows)
 assert.equal(report.name,'María López')
 assert.equal(rows.filter(([label])=>label==='Nombre').length,2)
 assert.ok(rows.some(([label,value])=>label==='División actual'&&value==='Sub-15'))
 assert.ok(rows.some(([,value])=>value==='000-ABC'))
 assert.ok(report.sections.some(section=>section.title.includes('Historial')))
 assert.deepEqual(person,before)
})

test('la misma ficha que alimenta el PDF excluye información sin permiso',()=>{
 const report=personReport(person,'Arquero',{billing:false,medical:false})
 const text=JSON.stringify(report)
 for(const secret of ['000-ABC','Dato ficticio','Mensualidad','Responsable de mensualidades'])assert.equal(text.includes(secret),false)
 assert.ok(text.includes('Tutor ficticio'))
 const coach=personReport({id:'c',info:{Nombre:'Ana',Apellidos:'Prueba'}},'Entrenador',{billing:true,medical:true})
 assert.equal(coach.sections.some(section=>section.title.startsWith('Equipo')),false)
 assert.ok(coach.sections[0].rows.some(([label,value])=>label==='Celular'&&value==='Sin informar'))
})

test('genera PDF de ficha multipágina con acentos, textos largos y pólizas',async()=>{
 const report=personReport({...person,info:{...person.info,Observaciones:'Texto largo con acentos: áéíóú ñ. '.repeat(700)}},'Arquero',{billing:true,medical:true})
 const bytes=await personPdf(report,'Academia ficticia')
 const pdf=await PDFDocument.load(bytes)
 assert.ok(pdf.getPageCount()>2)
 assert.equal(pdf.getTitle(),'Ficha de arquero - María López')
 assert.equal(pdf.getAuthor(),'Academia ficticia')
})

test('la ficha de consulta y su PDF pueden incluir datos médicos manteniendo los cobros restringidos',()=>{
 const report=personReport({...person,info:{...person.info,Cuotas:'2026-12:1000',SinCobro:'2026-12','HorasExtra · 2026-12':'{"price":200}'}},'Arquero',{billing:false,medical:true})
 const text=JSON.stringify(report)
 assert.ok(text.includes('Dato ficticio'));assert.ok(text.includes('000-ABC'))
 for(const label of ['Mensualidad','Cuotas','SinCobro','HorasExtra','Responsable de mensualidades'])assert.equal(text.includes(label),false,label)
})
