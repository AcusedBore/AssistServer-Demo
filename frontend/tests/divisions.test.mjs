import test from 'node:test'
import assert from 'node:assert/strict'
import {byDivision,eventYear,inFilter,sportsDivision,withDivisionDistance} from '../src/sports/divisions.ts'

const ranges=[{name:'Sub 13',min:0},{name:'Sub 15',min:13},{name:'Sub 18',min:15},{name:'Sub 21',min:18},{name:'Sub 24',min:21},{name:'Mayor',min:24},{name:'Máster',min:30}]
test('usa la edad del año del evento y las divisiones configuradas',()=>{
 assert.equal(eventYear('2027-01-02'),2027)
 for(const [age,category] of [[12,'Sub 13'],[13,'Sub 15'],[14,'Sub 15'],[15,'Sub 18'],[18,'Sub 21'],[21,'Sub 24'],[24,'Mayor'],[30,'Máster']])
  assert.equal(sportsDivision({Nacimiento:(2026-age)+'-12-30'},2026,ranges),category)
 assert.equal(sportsDivision({Nacimiento:'2014-12-30'},2027,ranges),'Sub 15')
 assert.equal(sportsDivision({Nacimiento:'2014-12-30'},2026,[{name:'Infantil',min:0},{name:'Juvenil',min:12}]),'Juvenil')
})
test('ordena por división, luego por nombre, sin alterar el directorio original',()=>{
 const list=[{id:'old',info:{Nombre:'Ana',Nacimiento:'1990-01-01'}},{id:'b',info:{Nombre:'Zoe',Nacimiento:'2015-01-01'}},{id:'a',info:{Nombre:'Ana',Nacimiento:'2015-01-01'}},{id:'unknown',info:{Nombre:'Abel'}},{id:'mid',info:{Nombre:'Luis',Nacimiento:'2012-01-01'}}]
 const original=JSON.stringify(list)
 assert.deepEqual(byDivision(list,2026,ranges).map(x=>x.id),['a','b','mid','old','unknown'])
 assert.equal(JSON.stringify(list),original)
})
test('el listado reducido de entrenador conserva su categoría y los desconocidos van al final',()=>{
 assert.equal(sportsDivision({Categoría:'Sub 15'},2026,ranges),'Sub 15')
 assert.equal(sportsDivision({Categoría:'Desconocida'},2026,ranges),'Sin categoría')
 assert.equal(sportsDivision({Nacimiento:'2040-01-01'},2026,ranges),'Sin categoría')
})

test('aplica distancia solo a los convocados de una división sin cambiar sus resultados ni convocar otros alumnos',()=>{
 const people=[{id:'a',info:{Nacimiento:'2015-02-01'}},{id:'b',info:{Nacimiento:'2014-03-01'}},{id:'c',info:{Nacimiento:'2010-02-01'}},{id:'not-invited',info:{Nacimiento:'2015-06-01'}}]
 const rows=[{id:'a',distance:'30 m',score:'300',max:'360',place:'2'},{id:'b',distance:'50 m',score:'',max:'720',place:''},{id:'c',distance:'70 m',score:'500',max:'720',place:'1'}]
 const original=JSON.stringify(rows)
 const changed=withDivisionDistance(rows,people,2026,ranges,'Sub 13','18 m')
 assert.deepEqual(changed.map(r=>[r.id,r.distance]),[['a','18 m'],['b','18 m'],['c','70 m']])
 assert.deepEqual(changed[0],{...rows[0],distance:'18 m'})
 assert.equal(JSON.stringify(rows),original)
 assert.equal(changed.length,rows.length)
 assert.deepEqual(withDivisionDistance(rows,people,2026,ranges,'Sin categoría','5 m'),rows)
})

test('el filtro de arqueros muestra solo las divisiones marcadas',()=>{
 assert.deepEqual(inFilter(ranges),ranges.map(r=>r.name))
 assert.deepEqual(inFilter([{name:'Sub 13',min:0},{name:'Sub 15',min:13,hidden:true},{name:'Mayor',min:24,hidden:false}]),['Sub 13','Mayor'])
})
