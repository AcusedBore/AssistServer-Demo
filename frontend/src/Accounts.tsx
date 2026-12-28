import {ask} from './popup'
import {useEffect,useState} from 'react'
import {api} from './api'
import {currentRole} from './Actions'
import PaginatedList from './Pagination'

type User={id:string,name:string,email:string,role:string,active:boolean,canEdit:boolean,canDelete:boolean}
const labels:Record<string,string>={owner:'Dueño',admin:'Administrador',coach:'Entrenador',viewer:'Consulta'}

export default function Accounts(){
 const [users,set]=useState<User[]>([])
 const [message,tell]=useState('')
 const [editing,edit]=useState<string>()
 const load=()=>api<User[]>('users').then(list=>set(list.sort((a,b)=>a.name.localeCompare(b.name,'es')))).catch((error:Error)=>tell(error.message))
 useEffect(()=>{load()},[])
 const assignable=currentRole()==='Superadministrador'?['owner','admin','coach','viewer']:['admin','coach','viewer']
 async function remove(u:User){
  if(!await ask('¿Eliminar la cuenta de '+u.name+' ('+u.email+')? Ya no podrá entrar y no se puede deshacer.'))return
  try{await api('users/'+u.id,'DELETE');tell('Cuenta eliminada.');load()}
  catch(error){tell((error as Error).message)}
 }
 async function save(u:User,form:HTMLFormElement){
  const {password,...data}=Object.fromEntries(new FormData(form))
  try{await api('users/'+u.id,'PUT',password?{...data,password}:data);edit(undefined);tell('Cuenta actualizada.');load()}
  catch(error){tell((error as Error).message)}
 }
 // El rol de Dueño solo lo cambia el Superadministrador.
 const rolesFor=(u:User)=>u.role==='owner'&&currentRole()!=='Superadministrador'?['owner']:assignable
 return <main className="directory" id="usuarios">
  <h1>Usuarios</h1>
  <section>
   <h2>Nueva cuenta</h2>
   <form className="filters" onSubmit={async e=>{
    e.preventDefault()
    const form=e.currentTarget
    try{await api('users','POST',Object.fromEntries(new FormData(form)));form.reset();tell('Cuenta creada.');load()}
    catch(error){tell((error as Error).message)}
   }}>
    <input name="name" aria-label="Nombre" placeholder="Nombre" maxLength={100} required/>
    <input name="email" type="email" aria-label="Correo" placeholder="Correo" autoComplete="off" required/>
    <input name="password" type="password" aria-label="Contraseña" placeholder="Contraseña (mínimo 8)" autoComplete="new-password" minLength={8} maxLength={128} required/>
    <select name="role" aria-label="Rol" defaultValue="coach">{assignable.map(r=><option key={r} value={r}>{labels[r]}</option>)}</select>
    <button className="primary">Crear cuenta</button>
   </form>
   {message&&<p role="status">{message}</p>}
  </section>
  <section>
   <PaginatedList items={users} label="Usuarios" disabled={!!editing}>{page=>page.map(u=><div key={u.id} className="border-b border-slate-200 py-3">
    {editing===u.id?<form className="filters" onSubmit={e=>{e.preventDefault();save(u,e.currentTarget)}}>
     <input name="name" aria-label="Nombre" defaultValue={u.name} maxLength={100} required autoFocus/>
     <input name="email" type="email" aria-label="Correo" defaultValue={u.email} autoComplete="off" required/>
     <input name="password" type="password" aria-label="Contraseña nueva" placeholder="Contraseña nueva (opcional)" autoComplete="new-password" minLength={8} maxLength={128}/>
     <select name="role" aria-label="Rol" defaultValue={u.role}>{rolesFor(u).map(r=><option key={r} value={r}>{labels[r]}</option>)}</select>
     <button className="primary">Guardar</button>
     <button type="button" className="soft" onClick={()=>edit(undefined)}>Cancelar</button>
    </form>:<div className="flex flex-wrap items-center gap-3">
     <div className="min-w-0 flex-1 break-words"><strong>{u.name}</strong><small>{labels[u.role]} · {u.email}</small></div>
     {u.canEdit&&<button type="button" className="soft" onClick={()=>{tell('');edit(u.id)}}>Editar</button>}
     {u.canDelete&&<button type="button" className="text-red-700" onClick={()=>remove(u)}>Eliminar</button>}
    </div>}
   </div>)}</PaginatedList>
   {!users.length&&<p className="empty">Sin cuentas todavía.</p>}
  </section>
 </main>
}
