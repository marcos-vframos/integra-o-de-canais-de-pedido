import {settingsSwipe} from '@/lib/settingsNavigation'
import {useEffect,useRef,useState,type ElementType,type ReactNode,type TouchEvent} from 'react'
import {Menu,X} from 'lucide-react'
export type SettingsMenuItem={id:string;label:string;icon:ElementType}
export function SettingsArea({active,children}:{active:boolean;children:ReactNode}){
 return <section hidden={!active} style={active?undefined:{display:'none'}}>{children}</section>
}
export default function SettingsNavigation({items,active,onSelect,children}:{items:SettingsMenuItem[];active:string;onSelect:(id:string)=>void;children:ReactNode}){
 const [open,setOpen]=useState(false)
 const dialog=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement>(null),heading=useRef<HTMLHeadingElement>(null)
 const touch=useRef<{x:number;y:number}|null>(null)
 useEffect(()=>{
  const node=dialog.current;if(!node)return
  if(open&&!node.open)node.showModal()
  if(!open&&node.open)node.close()
  if(!open)return
  const previous=document.body.style.overflow;document.body.style.overflow='hidden'
  return()=>{document.body.style.overflow=previous}
 },[open])
 const start=(event:TouchEvent)=>{
  if(event.touches.length!==1||(event.target as HTMLElement).closest('input,textarea,select,[contenteditable="true"]')){touch.current=null;return}
  touch.current={x:event.touches[0].clientX,y:event.touches[0].clientY}
 }
 const end=(event:TouchEvent)=>{
  const initial=touch.current;touch.current=null;if(!initial||!event.changedTouches.length)return
  const action=settingsSwipe(initial,{x:event.changedTouches[0].clientX,y:event.changedTouches[0].clientY},open)
  if(action)setOpen(action==='open')
 }
 const select=(id:string)=>{onSelect(id);setOpen(false);window.scrollTo({top:0,behavior:'instant'});requestAnimationFrame(()=>heading.current?.focus())}
 const selected=items.find(item=>item.id===active)||items[0]
 return <div className="sc-root min-h-screen" onTouchStart={start} onTouchEnd={end} onTouchCancel={()=>{touch.current=null}}>
  <header className="flex items-center gap-3 border-b border-[var(--line)] px-3 py-3 sm:px-6">
   <button ref={trigger} type="button" aria-label="Abrir menu de configurações" aria-controls="settings-drawer" aria-expanded={open} onClick={()=>setOpen(true)} className="sc-icon-btn text-[var(--muted)] hover:text-[var(--text)]"><Menu size={18}/></button>
   <div><p className="text-[10px] text-[var(--muted)]">Configurações</p><h1 ref={heading} tabIndex={-1} className="text-sm font-semibold outline-none">{selected?.label}</h1></div>
  </header>
  <dialog id="settings-drawer" ref={dialog} aria-labelledby="settings-menu-title" onCancel={()=>setOpen(false)} onClose={()=>setOpen(false)} onClick={event=>{if(event.target===event.currentTarget)setOpen(false)}} className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none border-0 bg-transparent p-0 text-[var(--text)] backdrop:bg-black/55">
   <aside className="flex h-full w-[min(82vw,300px)] flex-col border-r border-[var(--line)] bg-[var(--surface)] shadow-xl" aria-label="Menu de configurações">
    <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-4"><h2 id="settings-menu-title" className="text-sm font-semibold">Configurações</h2><button type="button" aria-label="Fechar menu de configurações" onClick={()=>setOpen(false)} className="sc-icon-btn"><X size={16}/></button></div>
    <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto p-3">{items.map(({id,label,icon:Icon})=><button key={id} type="button" aria-current={active===id?'page':undefined} onClick={()=>select(id)} className={'flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-xs transition-colors '+(active===id?'bg-[var(--surface-2)] text-[var(--text)]':'text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]')}><Icon size={15}/><span>{label}</span></button>)}</nav>
    <p className="border-t border-[var(--line)] p-4 text-[10px] text-[var(--muted)]">No celular, arraste da borda esquerda para abrir. Arraste para a esquerda para fechar.</p>
   </aside>
  </dialog>
  <main className="min-w-0 w-full">{children}</main>
 </div>
}
