import {academy} from '../academy'
import {academyTheme} from '../academyTheme'
import {Settings} from 'lucide-react'

import {canVisit} from '../Actions'
import {Wallet,House,Eye} from 'lucide-react'
import { Account } from '../session'
import ArcmLogo from '../ArcmLogo'
// Adaptación de TailAdmin Free React, véase public/TailAdmin-LICENSE.txt
import { useEffect, useState, useRef, type ReactNode } from 'react'
import { ClipboardList, Trophy, ChartNoAxesCombined, Contact, Target, Menu, X, LayoutGrid, Users, CalendarDays, Cake, PanelLeft, Package, ShoppingBag, Boxes } from 'lucide-react'

const menuSections = [
  { label:'General', items:[['inicio','Inicio',LayoutGrid],['vista','Vista general',Eye]] },
  { label:'Academia', items:[['arqueros','Arqueros',Target],['entrenadores','Entrenadores',Contact],['asistencia','Asistencia',Users]] },
  { label:'Evaluación', items:[['controles','Controles',ClipboardList],['competencias','Competencias',Trophy],['evaluaciones','Evaluaciones',ChartNoAxesCombined]] },
  { label:'Cobranza', items:[['mensualidades','Mensualidades',Wallet],['familias','Familias',House]] },
  { label:'Tienda y almacén', items:[['inventario','Cosas de la academia',Package],['tienda','Tienda',ShoppingBag],['productos','Inventario',Boxes]] },
  { label:'Sistema', items:[['usuarios','Usuarios',Users],['configuracion','Configuración de academia',Settings]] },
  { label:'Agenda', items:[['calendario','Eventos',CalendarDays],['cumpleanos','Cumpleaños',Cake]] }
] as const

export default function AppLayout({children}:{children:ReactNode}) {
  const arcum=academyTheme(academy().name)==='arcum'
  const [,refresh]=useState(0)
  useEffect(()=>{
   const sync=()=>refresh(n=>n+1)
   window.addEventListener('academy',sync);window.addEventListener('storage',sync)
   return ()=>{window.removeEventListener('academy',sync);window.removeEventListener('storage',sync)}
  },[])
  const drawer = useRef<HTMLDialogElement>(null)
  const [compact,setCompact] = useState(false)
  const [active,setActive] = useState(location.hash.slice(1)||'inicio')
  useEffect(()=>{
    const sync=()=>setActive(location.hash.slice(1)||'inicio')
    window.addEventListener('hashchange',sync)
    return ()=>window.removeEventListener('hashchange',sync)
  },[])
  function sidebar(mini:boolean){
    return <>
      <div className="academy-brand flex h-19 items-center justify-between px-5 text-xl font-semibold text-slate-900">
        <span className="flex items-center gap-3"><ArcmLogo size={mini?32:36} label={mini?'ARCM':''}/>{!mini&&<span>ARCM</span>}</span>
        <button aria-label="Cerrar menú" className="lg:hidden" onClick={()=>drawer.current?.close()}><X/></button>
      </div>
      <nav className="px-4" aria-label="Secciones del panel">
        {menuSections.filter(g=>g.items.some(([id])=>canVisit(id))).map(group=><div key={group.label} className="mb-7">
          {!mini&&<p className="mb-3 px-3 text-xs tracking-widest text-slate-500 uppercase">{group.label}</p>}
          {group.items.filter(([id])=>canVisit(id)).map(([id,label,Icon])=><a key={id} href={'#'+id} title={label}
            aria-label={label} aria-current={active===id?'location':undefined}
            onClick={()=>{setActive(id);drawer.current?.close()}}
            className={'menu-item mb-1.5 '+(active===id?'menu-item-active':'menu-item-inactive')}>
            <Icon size={20} strokeWidth={1.7}/>{!mini&&label}
          </a>)}
        </div>)}
      </nav>
    </>
  }
  return <div className="academy-shell min-h-screen lg:flex">
    <aside className={'academy-sidebar sticky top-0 hidden h-screen shrink-0 overflow-auto border-r border-gray-200 bg-white lg:block '+(compact?'w-20':'w-64')}>{sidebar(compact)}</aside>
    <dialog ref={drawer} className="academy-sidebar m-0 h-dvh max-h-none w-72 bg-white backdrop:bg-slate-900/40"
      onClick={e=>{if(e.clientX>e.currentTarget.clientWidth)drawer.current?.close()}}>{sidebar(false)}</dialog>
    <div className="min-w-0 flex-1">
      <header className="academy-header sticky top-0 z-10 flex flex-wrap items-center gap-4 border-b border-gray-200 bg-white px-5 py-4">
        <button aria-label="Abrir menú" className="toggle lg:hidden" onClick={()=>drawer.current?.showModal()}><Menu size={20}/></button>
        <button aria-label="Alternar menú" aria-expanded={!compact} className="toggle hidden lg:flex" onClick={()=>setCompact(!compact)}><PanelLeft size={20}/></button>
        {arcum?<div className="arcum-identity">
          <span className="arcum-mark" aria-hidden="true"><Target size={28}/></span>
          <div><small>Academia de tiro con arco</small><strong>{academy().name}</strong></div>
        </div>:<strong className="tracking-wide truncate">{academy().name}</strong>}
        <Account/>
      </header>
      <div className="mx-auto w-full max-w-(--breakpoint-2xl) p-4 md:p-6">{children}</div>
    </div>
  </div>
}
