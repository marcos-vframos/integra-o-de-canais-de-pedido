import {useRef} from 'react'
import {Menu,ChevronDown,type LucideIcon} from 'lucide-react'
type ManagementTab={id:string;label:string;icon:LucideIcon;badge?:number}
export default function ManagementTabs({tabs,currentTab,onSelect}:{tabs:ManagementTab[];currentTab:string;onSelect:(id:string)=>void}){
 const mobileMenu=useRef<HTMLDetailsElement>(null)
 const selected=tabs.find(tab=>tab.id===currentTab)
 const buttons=(mobile=false)=>tabs.map(tab=>{const Icon=tab.icon;return <button key={tab.id} type="button" aria-current={currentTab===tab.id?'page':undefined} className={`sc-tab relative ${currentTab===tab.id?'active':''}`} onClick={()=>{onSelect(tab.id);if(mobile&&mobileMenu.current)mobileMenu.current.open=false}}><Icon size={14} aria-hidden="true"/>{tab.label}{typeof tab.badge==='number'&&tab.badge>0&&<span className="ml-1.5 rounded-full bg-[var(--red)] px-1.5 text-[10px] font-bold text-white">{tab.badge}</span>}</button>})
 return <><div className="hidden sm:block"><nav aria-label="Áreas do Gestor" className="sc-tabs">{buttons()}</nav></div><details ref={mobileMenu} className="sm:hidden mb-4 rounded-xl border border-[var(--line)] bg-[var(--surface)]" onKeyDown={event=>{if(event.key==='Escape'&&mobileMenu.current){mobileMenu.current.open=false;mobileMenu.current.querySelector('summary')?.focus()}}}><summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-3 text-sm font-semibold"><Menu size={18} aria-hidden="true"/><span className="min-w-0 flex-1">{selected?.label||'Áreas do Gestor'}</span><span className="text-xs text-[var(--muted)]">Menu</span><ChevronDown size={15} aria-hidden="true"/></summary><nav aria-label="Áreas do Gestor no celular" className="grid grid-cols-1 gap-1 border-t border-[var(--line)] p-2">{buttons(true)}</nav></details></>
}
