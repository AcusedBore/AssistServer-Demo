import {ask,fail} from './popup'
import Modal from './Modal'
import {useEffect,useState} from 'react'
import {api} from './api'
import {currentRole} from './Actions'
import PaginatedList from './Pagination'
import {permissionsFor} from './records'

type User={id:string,name:string,email:string,role:string,permissions?:string[],active:boolean,canEdit:boolean,canDelete:boolean}
const labels:Record<string,string>={owner:'Dueño',admin:'Administrador',coach:'Entrenador',seller:'Tienda',viewer:'Consulta'}
const read=(form:HTMLFormElement)=>{const data=new FormData(form);return {...Object.fromEntries(data),permissions:data.getAll('permissions')} as Record<string,unknown>}

// El perfil es la base; las casillas agregan lo que esa persona puede hacer de más.
function Access({roles,role,has=[]}:{roles:string[],role:string,has?:string[]}){
 const [chosen,choose]=useState(role)
 const extra=permissionsFor(chosen)
 return <>
  <label>Perfil<select name="role" value={chosen} onChange={e=>choose(e.target.value)}>{roles.map(r=><option key={r} value={r}>{labels[r]}</option>)}</select></label>
  {chosen==='seller'&&<small>Solo puede vender en la tienda.</small>}
  {!!extra.length&&<fieldset className="permissions"><legend>Permisos especiales (opcional)</legend>
   {extra.map(([key,name,hint])=><label key={key}><input type="checkbox" name="permissions" value={key} defaultChecked={has.includes(key)}/><span><strong>{name}</strong><small>{hint}</small></span></label>)}
  </fieldset>}
 </>
}

export default function Accounts(){
 const [users,set]=useState<User[]>([])
 const [message,tell]=useState('')
 const [editing,edit]=useState<string>()
 const [adding,add]=useState(false)
 const load=()=>api<User[]>('users').then(list=>set(list.sort((a,b)=>a.name.localeCompare(b.name,'es')))).catch((error:Error)=>tell(error.message))
 useEffect(()=>{load()},[])
 const assignable=currentRole()==='Superadministrador'?['owner','admin','coach','seller','viewer']:['admin','coach','seller','viewer']
 async function remove(u:User){
  if(!await ask('¿Eliminar la cuenta de '+u.name+' ('+u.email+')? Ya no podrá entrar y no se puede deshacer.'))return
  try{await api('users/'+u.id,'DELETE');tell('Cuenta eliminada.');load()}
  catch(error){tell((error as Error).message)}
 }
 async function save(u:User,form:HTMLFormElement){
  const {password,...data}=read(form)
  try{await api('users/'+u.id,'PUT',password?{...data,password}:data);edit(undefined);tell('Cuenta actualizada.');load()}
  catch(error){fail((error as Error).message)}
 }
 const current=users.find(u=>u.id===editing)
 // El rol de Dueño solo lo cambia el Superadministrador.
 const rolesFor=(u:User)=>u.role==='owner'&&currentRole()!=='Superadministrador'?['owner']:assignable
 return <main className="directory" id="usuarios">
  <div className="heading"><h1>Usuarios</h1><button type="button" className="primary" onClick={()=>{tell('');add(true)}}>+ Nueva cuenta</button></div>
  {message&&<p role="status">{message}</p>}
  {adding&&<Modal title="Nueva cuenta" close={()=>add(false)}>
   <form className="account-form" onSubmit={async e=>{
    e.preventDefault()
    try{await api('users','POST',read(e.currentTarget));add(false);tell('Cuenta creada.');load()}
    catch(error){fail((error as Error).message)}
   }}>
    <label>Nombre<input name="name" maxLength={100} required autoFocus/></label>
    <label>Correo<input name="email" type="email" autoComplete="off" required/></label>
    <label>Contraseña (mínimo 8)<input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required/></label>
    <Access roles={assignable} role="coach"/>
    <footer className="actions"><button type="button" className="soft" onClick={()=>add(false)}>Cancelar</button><button className="primary">Crear cuenta</button></footer>
   </form>
  </Modal>}
  {current&&<Modal title="Editar cuenta" close={()=>edit(undefined)}>
   <form className="account-form" onSubmit={e=>{e.preventDefault();save(current,e.currentTarget)}}>
    <label>Nombre<input name="name" defaultValue={current.name} maxLength={100} required autoFocus/></label>
    <label>Correo<input name="email" type="email" defaultValue={current.email} autoComplete="off" required/></label>
    <label>Contraseña nueva (opcional)<input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128}/></label>
    <Access key={current.id} roles={rolesFor(current)} role={current.role} has={current.permissions}/>
    <footer className="actions"><button type="button" className="soft" onClick={()=>edit(undefined)}>Cancelar</button><button className="primary">Guardar</button></footer>
   </form>
  </Modal>}
  <section>
   <PaginatedList items={users} label="Usuarios">{page=>page.map(u=><div key={u.id} className="border-b border-slate-200 py-3">
    <div className="flex flex-wrap items-center gap-3">
     <div className="min-w-0 flex-1 break-words"><strong>{u.name}</strong><small>{labels[u.role]} · {u.email}{u.permissions?.length?' · Además: '+permissionsFor(u.role).filter(p=>u.permissions!.includes(p[0])).map(p=>p[1]).join(', '):''}</small></div>
     {u.canEdit&&<button type="button" className="soft" onClick={()=>{tell('');edit(u.id)}}>Editar</button>}
     {u.canDelete&&<button type="button" className="text-red-700" onClick={()=>remove(u)}>Eliminar</button>}
    </div>
   </div>)}</PaginatedList>
   {!users.length&&<p className="empty">Sin cuentas todavía.</p>}
  </section>
 </main>
}
