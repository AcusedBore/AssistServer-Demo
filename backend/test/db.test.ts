import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {asAcademy} from '../src/db.js'
import {migrate} from '../src/migrate.js'
import {memory} from './support.js'

const create='SELECT central.create_academy($1,$2,$3) AS s'
const bytes=Buffer.from('x')

test('aislamiento entre academias',async t=>{
 const {db,asAdmin,asServer}=await memory()
 const [{s:a}]=await db.query(create,[randomUUID(),bytes,bytes])
 const [{s:b}]=await db.query(create,[randomUUID(),bytes,bytes])
 await asAcademy(db,a,q=>q.query('INSERT INTO archers(id,data,dup_index) VALUES($1,$2,$2)',[randomUUID(),bytes]))

 await t.test('cada rol ve solo lo suyo',async()=>{
  assert.equal((await asAcademy(db,a,q=>q.query('SELECT * FROM archers'))).length,1)
  assert.equal((await asAcademy(db,b,q=>q.query('SELECT * FROM archers'))).length,0)
  await assert.rejects(asAcademy(db,b,q=>q.query(`SELECT * FROM "${a}".archers`)),/permission denied/)
  await assert.rejects(asAcademy(db,b,q=>q.query('SELECT * FROM central.accounts')),/permission denied/)
 })
 await t.test('el servidor no lee academias sin asumir un rol',async()=>{
  await assert.rejects(db.query(`SELECT * FROM "${a}".archers`),/permission denied/)
 })
 await t.test('el rol y el search_path no sobreviven a la transacción',async()=>{
  await asAcademy(db,a,q=>q.query('SELECT 1'))
  const [row]=await db.query<any>("SELECT current_user AS u, current_setting('search_path') AS p")
  assert.equal(row.u,'arcm_api')
  assert.ok(!row.p.includes('academy_'))
 })
 await t.test('el servidor no puede crear roles ni cambiar los scripts',async()=>{
  await assert.rejects(db.exec('CREATE ROLE intruso'),/permission denied/)
  await assert.rejects(db.query("INSERT INTO central.academy_scripts VALUES(9,'x')"),/permission denied/)
 })
 await t.test('un nombre de esquema raro se rechaza',()=>{
  assert.throws(()=>asAcademy(db,'academy_x"; DROP',async()=>1),/no válido/)
 })
 await t.test('un alta fallida no deja restos',async()=>{
  await asAdmin()
  await db.exec("INSERT INTO central.academy_scripts VALUES(99,'SELECT * FROM no_existe')")
  await asServer()
  const id=randomUUID(),schema='academy_'+id.replaceAll('-','')
  await assert.rejects(db.query(create,[id,bytes,bytes]))
  assert.equal((await db.query('SELECT 1 FROM central.academies WHERE id=$1',[id])).length,0)
  assert.equal((await db.query('SELECT 1 FROM pg_roles WHERE rolname=$1',[schema])).length,0)
  assert.equal((await db.query('SELECT 1 FROM pg_namespace WHERE nspname=$1',[schema])).length,0)
  await asAdmin()
  await db.exec('DELETE FROM central.academy_scripts WHERE version=99')
  await asServer()
 })
 await t.test('migrar otra vez no repite nada',async()=>{
  await asAdmin()
  await migrate(db)
  assert.equal((await db.query(`SELECT * FROM "${a}".schema_migrations`)).length,2)
  await asServer()
 })
})

test('una base anterior acepta el perfil de consulta al actualizarse',async()=>{
 const {db,asAdmin}=await memory()
 const add=(n:number)=>db.query("INSERT INTO central.accounts(id,academy_id,role,name_enc,email_enc,email_index,password_hash) SELECT $1,id,'viewer',$2,$2,$3,'x' FROM central.academies",[randomUUID(),bytes,Buffer.from([n])])
 await db.query(create,[randomUUID(),bytes,bytes])
 await asAdmin()
 await db.exec(`ALTER TABLE central.accounts DROP CONSTRAINT accounts_check;
  ALTER TABLE central.accounts ADD CONSTRAINT accounts_check CHECK ((role='superadmin' AND academy_id IS NULL) OR (role IN ('owner','admin','coach') AND academy_id IS NOT NULL))`)
 await assert.rejects(add(1),/accounts_check/)
 await migrate(db)
 await add(2)
})
