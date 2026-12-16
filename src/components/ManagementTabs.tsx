import {useEffect,useRef,useState} from 'react'
import {Menu,X,Settings,Bot,type LucideIcon} from 'lucide-react'
import * as Dialog from '@radix-ui/react-dialog'
import {Link,useLocation} from 'react-router-dom'
import {settingsSwipe} from '@/lib/settingsNavigation'
type ManagementTab={id:string;label:string;icon:LucideIcon;badge?:number}
export default function ManagementTabs({tabs,currentTab,onSelect}:{tabs:ManagementTab[];currentTab:string;onSelect:(id:string)=>void}){
 const [open,setOpen]=useState(false)
 const gesture=useRef<{x:number;y:number}|null>(null)
 const location=useLocation()
 const selected=tabs.find(tab=>tab.id===currentTab)
 useEffect(()=>setOpen(false),[location.pathname,location.search])
 useEffect(()=>{
  const show=()=>setOpen(true)
  const start=(event:TouchEvent)=>{const touch=event.touches[0];const target=event.target;if(!touch||event.touches.length!==1||target instanceof Element&&target.closest('input,textarea,select,[role="slider"]'))return;gesture.current=open||touch.clientX<=24?{x:touch.clientX,y:touch.clientY}:null}
  const move=(event:TouchEvent)=>{const p=gesture.current,t=event.touches[0];if(!p||!t)return;const dx=t.clientX-p.x,dy=t.clientY-p.y;if(Math.abs(dy)>Math.abs(dx)&&Math.abs(dy)>12){gesture.current=null;return}if(Math.abs(dx)>15&&Math.abs(dx)>Math.abs(dy)*1.5&&event.cancelable)event.preventDefault()}
  const end=(event:TouchEvent)=>{const p=gesture.current,t=event.changedTouches[0];gesture.current=null;if(!p||!t)return;const action=settingsSwipe(p,{x:t.clientX,y:t.clientY},open);if(action)setOpen(action==='open')}
  const cancel=()=>{gesture.current=null}
  window.addEventListener('loyola:open-management',show)
  document.addEventListener('touchstart',start,{passive:true});document.addEventListener('touchmove',move,{passive:false});document.addEventListener('touchend',end);document.addEventListener('touchcancel',cancel)
  return()=>{window.removeEventListener('loyola:open-management',show);document.removeEventListener('touchstart',start);document.removeEventListener('touchmove',move);document.removeEventListener('touchend',end);document.removeEventListener('touchcancel',cancel)}
 },[open])
 const buttons=(mobile=false)=>tabs.map(tab=>{const Icon=tab.icon;return <button key={tab.id} type="button" aria-current={currentTab===tab.id?'page':undefined} className={`sc-tab relative ${currentTab===tab.id?'active':''}`} onClick={()=>{onSelect(tab.id);setOpen(false)}}><Icon size={mobile?20:14} aria-hidden="true"/>{tab.label}{typeof tab.badge==='number'&&tab.badge>0&&<span className="ml-auto rounded-full bg-[var(--red)] px-1.5 text-xs font-bold text-white">{tab.badge}</span>}</button>})
 const aiLink=(mobile=false)=>import.meta.env.VITE_SHOW_AI_HOMOLOGACAO === 'true' && <a className="sc-tab" href="https://loyolas-ai-comercial-homologacao.up.railway.app/" target="_blank" rel="noopener noreferrer" onClick={()=>setOpen(false)}><Bot size={mobile?20:14} aria-hidden="true"/>Loyola’s AI <span className="text-xs opacity-70">Homologação ↗</span></a>
 return <><div className="hidden sm:block"><nav aria-label="Áreas do Gestor" className="sc-tabs">{buttons()}{aiLink()}</nav></div>
 <div className="sc-management-location">{selected?.label||'Gestor'}</div>
 <Dialog.Root open={open} onOpenChange={setOpen}>
  <Dialog.Trigger asChild><button type="button" className="sc-management-edge" aria-label="Abrir menu lateral por botão ou arraste"><Menu size={13} aria-hidden="true"/></button></Dialog.Trigger>
  <Dialog.Portal><Dialog.Overlay className="sc-management-overlay"/><Dialog.Content className="sc-root sc-management-drawer" onCloseAutoFocus={event=>{event.preventDefault();document.getElementById('management-menu-toggle')?.focus({preventScroll:true})}}>
   <header><Dialog.Title>Gestor</Dialog.Title><Dialog.Close className="sc-icon-btn" aria-label="Fechar menu lateral"><X size={20}/></Dialog.Close></header>
   <Dialog.Description className="sr-only">Escolha uma área do Gestor. Feche pelo botão, pela tecla Escape ou arrastando para a esquerda.</Dialog.Description>
   <nav aria-label="Áreas do Gestor no celular">{buttons(true)}{aiLink(true)}<Link className="sc-tab" to="/config" onClick={()=>setOpen(false)}><Settings size={20} aria-hidden="true"/>Configurações</Link></nav>
   <p className="sc-management-hint">← Arraste para fechar</p>
  </Dialog.Content></Dialog.Portal>
 </Dialog.Root></>
}
