import test from 'node:test'
import assert from 'node:assert/strict'
import {apply,replace} from '../src/offline/ops.ts'
import {flush} from '../src/offline/sync.ts'
import {buildKit,usable} from '../src/offline/kit.ts'
import {vault} from '../src/offline/vault.ts'

const day='2026-12-28'
const mark=(extra={})=>({kind:'attendance',id:'o1',day,archerId:'a',field:'UAT',present:true,seen:null,...extra})
const score=(extra={})=>({kind:'score',id:'o2',meetId:'m',archerId:'a',score:'300',place:'',seenScore:'',seenPlace:'',...extra})
const money=(extra={})=>({kind:'payment',id:'o3',archerId:'a',month:'2026-12',date:'2026-12-03',method:'Efectivo',amount:50000,...extra})
const info={Mensualidad:'800'}
const meets=row=>[{id:'m',kind:'Control',rows:[{id:'a',score:'',place:'',...row}]}]

test('asistencia: agrega, no repite y avisa si otro equipo puso otro lugar',()=>{
 assert.deepEqual(apply(mark(),[]),{status:'done',value:[{archerId:'a',field:'UAT'}]})
 assert.equal(apply(mark(),[{archerId:'a',field:'UAT'}]).status,'same')
 assert.equal(apply(mark(),[{archerId:'a',field:'ARCUM'}]).status,'conflict')
 assert.deepEqual(apply(mark(),[{archerId:'a',field:'ARCUM'}],{force:true}).value,[{archerId:'a',field:'UAT'}])
 assert.deepEqual(apply(mark({present:false,seen:'UAT'}),[{archerId:'a',field:'UAT'}]).value,[])
 assert.equal(apply(mark({present:false,seen:'UAT'}),[{archerId:'a',field:'ARCUM'}]).status,'conflict')
})

test('resultados: llena vacíos y pregunta si ya hay otro puntaje',()=>{
 assert.equal(apply(score(),meets({})).value[0].rows[0].score,'300')
 assert.equal(apply(score(),meets({score:'300'})).status,'same')
 assert.equal(apply(score(),meets({score:'280'})).status,'conflict')
 assert.equal(apply(score({seenScore:'280'}),meets({score:'280'})).status,'done')
 assert.equal(apply(score(),[]).status,'conflict')
})

test('pagos: calcula con la cuota actual, no duplica y avisa si sobra',()=>{
 const done=apply(money(),[],{info})
 assert.deepEqual([done.status,done.value[0].amount,done.value[0].partial,done.value[0].ref],['done',50000,true,'o3'])
 assert.equal(apply(money(),done.value,{info}).status,'same')
 const over=apply(money({amount:90000}),[],{info})
 assert.deepEqual([over.status,over.due],['conflict',80000])
 assert.equal(apply(money({amount:90000}),[],{info,force:true}).value[0].amount,80000)
 assert.equal(apply(money(),[],{}).status,'conflict')
})

function server(docs){
 const state={docs,puts:0,lose:false,down:false}
 return {state,io:{
  async read(key){if(state.down)throw Object.assign(Error('red'),{status:0});return state.docs[key]??{version:0,value:undefined}},
  async write(key,version,value){
   if((state.docs[key]?.version??0)!==version)throw Object.assign(Error('viejo'),{status:409})
   state.docs[key]={version:version+1,value};state.puts++
   if(state.lose){state.lose=false;throw Object.assign(Error('red'),{status:0})}
  },
  async info(){return info}
 }}
}

test('al reconectar sube todo, y un reintento no duplica',async()=>{
 const {state,io}=server({})
 state.lose=true
 let out=await flush([money(),mark()],io)
 assert.deepEqual([out.left.length,out.offline],[2,true])
 out=await flush(out.left,io)
 assert.equal(out.left.length,0)
 assert.equal(state.docs['payments.v1'].value.length,1)
 assert.equal(state.docs['attendance.v2.'+day].value.length,1)
})

test('lo que choca se queda hasta que alguien decide',async()=>{
 const {state,io}=server({['attendance.v2.'+day]:{version:1,value:[{archerId:'a',field:'ARCUM'}]}})
 const out=await flush([mark(),score()],io)
 assert.deepEqual(out.left.map(o=>o.id),['o1','o2'])
 assert.deepEqual(out.conflicts.map(c=>c.id),['o1','o2'])
 assert.equal(state.puts,0)
 const forced=await flush(out.left,io,new Set(['o1']))
 assert.deepEqual(forced.left.map(o=>o.id),['o2'])
 assert.equal(state.docs['attendance.v2.'+day].value[0].field,'UAT')
})

test('un rechazo del servidor no borra la captura ni frena las demás',async()=>{
 const {io}=server({})
 const write=io.write
 io.write=async(key,...rest)=>{if(key==='payments.v1')throw Object.assign(Error('No permitido'),{status:403});return write(key,...rest)}
 const out=await flush([money(),mark()],io)
 assert.deepEqual([out.left.map(o=>o.id),out.conflicts[0].reason],[['o3'],'No permitido'])
})

test('en el equipo solo queda lo mínimo: sin dinero, contactos ni puntos',()=>{
 const kit=buildKit({today:day,places:[{name:'UAT',id:'UAT',active:true,address:'Calle'}],
  archers:[{id:'a',inactive:false,info:{Nombre:'Ana',Apellidos:'Paz',Mensualidad:'800',Celular:'833'},category:'Sub 18'},{id:'b',inactive:true,info:{Nombre:'No',Apellidos:'Va'},category:''}],
  meets:[{id:'m',kind:'Control',title:'T',day,time:'10:00',site:'UAT',coach:'c',rows:[{id:'a',mode:'Barebow',distance:'18 m',max:'360',score:'300',place:'1'}]},
   {id:'viejo',kind:'Control',title:'V',day:'2026-12-01',time:'',site:'',coach:'',rows:[]}]})
 assert.deepEqual(kit.archers,[{id:'a',name:'Ana Paz',category:'Sub 18'}])
 assert.deepEqual(kit.places,[{id:'UAT',name:'UAT'}])
 assert.deepEqual(kit.meets.map(m=>m.id),['m'])
 assert.doesNotMatch(JSON.stringify(kit),/800|833|300|Calle/)
 assert.equal(usable({seen:0},24*3600000-1),true)
 assert.equal(usable({seen:0},24*3600000),false)
})

test('lo guardado va cifrado y se recupera',async()=>{
 const map=new Map()
 const disk={get:async k=>map.get(k),set:async(k,v)=>{map.set(k,v)},del:async k=>{map.delete(k)}}
 const box=vault(disk)
 await box.set('kit',{name:'Ana Paz'})
 assert.doesNotMatch(Buffer.from(map.get('kit').data).toString('latin1'),/Ana/)
 assert.equal(map.get('key').extractable,false)
 assert.deepEqual(await vault(disk).get('kit'),{name:'Ana Paz'})
 assert.equal(await box.get('nada'),undefined)
 await box.del('kit')
 assert.equal(await box.get('kit'),undefined)
})

test('corregir una captura pendiente la reemplaza y conserva lo que se vio; los pagos se suman',()=>{
 const first=mark({id:'x',seen:'ARCUM'})
 assert.deepEqual(replace([first,money()],mark({id:'y',present:false})),[money(),mark({id:'y',present:false,seen:'ARCUM'})])
 assert.equal(replace([money()],money({id:'o4'})).length,2)
 assert.deepEqual(replace([score()],score({id:'z',score:'310'})).map(o=>o.id),['z'])
})

test('un pago sin internet cubre la mensualidad y luego las horas extra',()=>{
 const extra={...info,['HorasExtra · 2026-12']:'{"hours":2,"price":100}'}
 const out=apply(money({amount:100000}),[],{info:extra})
 assert.deepEqual(out.value.map(p=>[p.kind,p.amount,p.ref]),[[undefined,80000,'o3'],['extra',20000,'o3']])
 assert.equal(apply(money({amount:100000}),out.value,{info:extra}).status,'same')
})

test('un cierre excluye el evento del kit y conserva pendientes incluso al forzar la subida',async()=>{
 const meet={id:'m',day,closed:true,kind:'Competencia',rows:[{id:'a',score:'',place:''}]}
 assert.deepEqual(buildKit({today:day,archers:[],places:[],meets:[meet]}).meets,[])
 const op=score(),writes=[]
 const io={read:async()=>({version:1,value:[meet]}),write:async(...args)=>writes.push(args)}
 const out=await flush([op],io,new Set([op.id]))
 assert.equal(out.conflicts[0].locked,true)
 assert.deepEqual(out.left,[op])
 assert.equal(writes.length,0)
 meet.closed=false
 assert.equal((await flush(out.left,io)).sent,1)
 assert.equal(writes.length,1)
})
