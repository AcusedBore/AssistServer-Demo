import test from 'node:test'
import assert from 'node:assert/strict'
import {fitCount,pageWindow} from '../src/pageWindow.ts'
import {byDivision,sportsDivision} from '../src/sports/divisions.ts'

test('permite recorrer más de 100 registros sin omitir ni repetir ninguno',()=>{
 const records=Array.from({length:137},(_,id)=>({id}))
 for(const size of [10,25,50]){
  const visited=[]
  for(let page=1;page<=Math.ceil(records.length/size);page++){
   const window=pageWindow(records.length,page,size)
   visited.push(...records.slice(window.offset,window.end).map(row=>row.id))
  }
  assert.deepEqual(visited,records.map(row=>row.id))
 }
})

test('las páginas vacías y el borrado del último registro mantienen rangos válidos',()=>{
 assert.deepEqual(pageWindow(0,10),{page:1,pages:1,size:10,total:0,offset:0,start:0,end:0})
 const removed=pageWindow(20,3)
 assert.equal(removed.page,2);assert.equal(removed.start,11);assert.equal(removed.end,20)
 assert.equal(pageWindow(21,3).start,21)
 assert.equal(pageWindow(21,3).end,21)
 assert.equal(pageWindow(40,-1).page,1)
 assert.equal(pageWindow(40,NaN).page,1)
 assert.equal(pageWindow(40,1,0).size,10)
})

test('buscar en el conjunto completo permite encontrar registros fuera de la página actual',()=>{
 const all=Array.from({length:145},(_,id)=>({id,name:'Persona '+id}))
 const matches=all.filter(row=>row.name.includes('Persona 13'))
 const window=pageWindow(matches.length,1)
 assert.ok(matches.slice(window.offset,window.end).some(row=>row.id===130))
 assert.equal(window.total,11)
 assert.equal(all.length,145)
})

test('el orden por categorías se conserva entre páginas y al cambiar el año deportivo',()=>{
 const ranges=[{name:'Sub-13',min:0},{name:'Sub-15',min:13},{name:'Sub-18',min:15}]
 const people=Array.from({length:24},(_,i)=>({id:String(i),info:{Nombre:'Persona '+String(23-i).padStart(2,'0'),Apellidos:'Ficticia',Nacimiento:i<16?'2014-01-01':'2012-01-01'}}))
 const before=structuredClone(people)
 const ordered=byDivision(people,2026,ranges)
 const first=pageWindow(ordered.length,1),second=pageWindow(ordered.length,2)
 assert.equal(sportsDivision(ordered[first.end-1].info,2026,ranges),'Sub-13')
 assert.equal(sportsDivision(ordered[second.offset].info,2026,ranges),'Sub-13')
 assert.equal(sportsDivision(ordered[16].info,2026,ranges),'Sub-15')
 assert.equal(sportsDivision(ordered[16].info,2027,ranges),'Sub-18')
 assert.equal(ordered[0].info.Nombre,'Persona 08')
 assert.deepEqual(people,before)
})

test('cabe en la pantalla: solo las filas que entran, nunca menos de cinco',()=>{
 assert.equal(fitCount(460,46),10)
 assert.equal(fitCount(500,46),10)
 assert.equal(fitCount(90,46),5)
 assert.equal(fitCount(400,0),10)
})

test('tamaño automático usa las filas que caben',()=>{
 assert.equal(pageWindow(23,1,0,14).size,14)
 assert.equal(pageWindow(23,2,0,14).start,15)
 assert.equal(pageWindow(23,1,25,14).size,25)
})
