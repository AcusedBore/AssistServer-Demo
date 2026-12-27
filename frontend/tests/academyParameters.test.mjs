import test from 'node:test'
import assert from 'node:assert/strict'
import {academyFees,academyDistances,distanceRows,defaultMonthlyFee,defaultRegistrationFee,defaultDistances} from '../src/academyParameters.ts'

test('configura cuota y distancias sin modificar los valores predeterminados',()=>{
 const saved={...academyFees('850.50','300'),distances:academyDistances(distanceRows(['11 m','28 m','Cortas']))}
 assert.deepEqual(JSON.parse(JSON.stringify(saved)),{monthlyFee:'850.5',registrationFee:'300',distances:['11 m','28 m','Cortas']})
 assert.equal(defaultMonthlyFee,'1200')
 assert.equal(defaultRegistrationFee,'0')
 assert.deepEqual(defaultDistances,['Cortas','5 m','18 m','30 m','40 m','50 m','70 m'])
 assert.deepEqual(academyFees('0','0'),{monthlyFee:'0',registrationFee:'0'})
})
test('rechaza cuotas inválidas y distancias vacías, repetidas o demasiado largas',()=>{
 for(const fee of ['', '-1','abc','Infinity','1.234','1000001']){
  assert.throws(()=>academyFees(fee,'0'))
  assert.throws(()=>academyFees('1200',fee))
 }
 for(const distances of [[],['Cortas','córtas'],['x'.repeat(41)],Array.from({length:51},(_,i)=>(i+1)+' m')])
  assert.throws(()=>academyDistances(distanceRows(distances)))
})

test('guarda distancias por cantidad y unidad sin confundir metros con yardas',()=>{
 const rows=[{label:'',value:'18.00',unit:'m'},{label:'',value:'40',unit:'yd'},{label:'Cortas',value:'5',unit:'m'}]
 const saved=academyDistances(rows)
 assert.deepEqual(saved,['18 m','40 yd','Cortas · 5 m'])
 assert.deepEqual(distanceRows(saved),[{label:'',value:'18',unit:'m'},{label:'',value:'40',unit:'yd'},{label:'Cortas',value:'5',unit:'m'}])
 assert.deepEqual(academyDistances([{label:'',value:'18',unit:'m'},{label:'',value:'18',unit:'yd'}]),['18 m','18 yd'])
})

test('conserva distancias anteriores sin medida y normaliza las unidades conocidas',()=>{
 assert.deepEqual(academyDistances(distanceRows(['Cortas','18 metros','40 yardas'])),['Cortas','18 m','40 yd'])
 assert.throws(()=>academyDistances([{...distanceRows(['Cortas'])[0],label:'Nueva'}]))
})

test('rechaza medidas vacías, cero, negativas, duplicadas y unidades no permitidas',()=>{
 for(const value of ['', '0','-1','NaN','1001','1.234'])assert.throws(()=>academyDistances([{label:'',value,unit:'m'}]))
 assert.throws(()=>academyDistances([{label:'',value:'18',unit:'pies'}]))
 assert.throws(()=>academyDistances([{label:'',value:'18',unit:'m'},{label:'',value:'18.00',unit:'m'}]))
})
