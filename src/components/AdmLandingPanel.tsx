import {useEffect,useId,useState,type ReactNode} from 'react'
import {ChevronDown,type LucideIcon} from 'lucide-react'
import '@/styles/adm-landing-workspace.css'

export default function AdmLandingPanel({title,description,icon:Icon,open,onToggle,children}:{title:string;description:string;icon:LucideIcon;open:boolean;onToggle:()=>void;children:ReactNode}){
 const id=useId(),[visited,setVisited]=useState(open)
 useEffect(()=>{if(open)setVisited(true)},[open])
 return <section className={'adm-panel'+(open?' expanded':'')}>
  <h2><button type="button" data-admin-navigation className="adm-panel-toggle" aria-expanded={open} aria-controls={id} onClick={onToggle}><Icon size={22}/><span><strong>{title}</strong><small>{description}</small></span><ChevronDown size={20}/></button></h2>
  <div id={id} hidden={!open} className="adm-panel-content">{(open||visited)&&children}</div>
 </section>
}
