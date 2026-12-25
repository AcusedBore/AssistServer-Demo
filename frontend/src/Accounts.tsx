import {useEffect,useState} from 'react'
import {api} from './api'
import {currentRole} from './Actions'

type User={id:string,name:string,email:string,role:string,active:boolean}
const labels:Record<string,string>={owner:'Dueño',admin:'Administrador',coach:'Entrenador'}

export default function Accounts(){
 const [users,set]=useState<User[]>([])
 const [message,tell]=useState('')
 const load=()=>api<User[]>('users').then(set).catch((error:Error)=>tell(error.message))
 useEffect(()=>{load()},[])
 const assignable=currentRole()==='Superadministrador'?['owner','admin','coach']:['admin','coach']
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
    <select name="role" aria-label="Rol" defaultValue={assignable[assignable.length-1]}>{assignable.map(r=><option key={r} value={r}>{labels[r]}</option>)}</select>
    <button className="primary">Crear cuenta</button>
   </form>
   <p role="status">{message}</p>
  </section>
  <section>
   {users.map(u=><div key={u.id} className="border-b border-slate-200 py-3"><strong>{u.name}</strong><small>{labels[u.role]} · {u.email}</small></div>)}
   {!users.length&&<p className="empty">Sin cuentas todavía.</p>}
  </section>
 </main>
}
