import {useEffect,useLayoutEffect,useState} from 'react'
import {useLocation} from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import {getCustomerToken,readTrackedOrders} from '@/lib/customerPortal'
import {publicClarityPage,validClarityStatus,CLARITY_CONSENT_KEY} from '@/lib/clarityPolicy'
import {analyticsConsent,rememberAnalyticsConsent,startClarity,stopClarity,clarityPrivate,protectClarityPrivateArea} from '@/lib/clarityRuntime'
export default function ClarityPublic(){
 const route=useLocation(),[enabled,setEnabled]=useState(false),[project,setProject]=useState(''),[consent,setConsent]=useState(analyticsConsent),[editing,setEditing]=useState(false),[privatePage,setPrivatePage]=useState(clarityPrivate)
 const safe=publicClarityPage(import.meta.env.MODE,route.pathname,route.search,route.hash)
 useLayoutEffect(()=>{if(!safe||getCustomerToken()||readTrackedOrders().length)protectClarityPrivateArea()},[safe])
 useEffect(()=>{
  if(!safe)return
  let alive=true,pending=false
  async function check(){
   if(pending)return;pending=true
   try{const status=await pb.send('/backend/v1/experience/status');if(!alive)return;if(!validClarityStatus(status))throw Error('Invalid configuration');setEnabled(status.enabled);setProject(status.projectId);if(!status.enabled)stopClarity()}
   catch{if(alive){setEnabled(false);stopClarity()}}
   finally{pending=false}
  }
  void check();const timer=setInterval(()=>void check(),15000)
  const privateEvent=()=>setPrivatePage(true)
  const storage=(event:StorageEvent)=>{if(event.key==='loyolas_customer_verified_v1'||event.key==='loyolas_order_tracking_v1'){if(getCustomerToken()||readTrackedOrders().length)protectClarityPrivateArea()}if(event.key===CLARITY_CONSENT_KEY){const value=analyticsConsent();setConsent(value);if(value!=='accepted-adult')stopClarity()}}
  const focus=(event:FocusEvent)=>{if((event.target as HTMLElement)?.closest('input,textarea,[contenteditable="true"]'))protectClarityPrivateArea()}
  document.addEventListener('focusin',focus,true)
  window.addEventListener('loyola-analytics-private',privateEvent);window.addEventListener('storage',storage)
  return()=>{alive=false;clearInterval(timer);document.removeEventListener('focusin',focus,true);window.removeEventListener('loyola-analytics-private',privateEvent);window.removeEventListener('storage',storage);stopClarity()}
 },[safe])
 useEffect(()=>{if(enabled&&safe&&!privatePage&&consent==='accepted-adult')startClarity(project)},[enabled,safe,privatePage,consent,project])
 function choose(accepted:boolean){rememberAnalyticsConsent(accepted);setConsent(accepted?'accepted-adult':'denied');setEditing(false);if(!accepted)stopClarity()}
 if(!enabled||!safe||privatePage||clarityPrivate())return null
 return <aside aria-label="Preferências de análise de navegação" data-clarity-mask="true" style={{position:'fixed',bottom:88,left:16,zIndex:170,width:370,maxWidth:'calc(100vw - 32px)',background:'#111820',color:'#f1f5f9',border:'1px solid #475569',borderRadius:12,padding:12,boxShadow:'0 4px 18px #0005',fontSize:13}}>
 {consent&&!editing?<button type="button" onClick={()=>setEditing(true)}>Privacidade · Análise {consent==='accepted-adult'?'permitida':'recusada'}</button>:<><strong>Análise opcional de navegação</strong><p>Podemos usar o Microsoft Clarity para entender cliques e navegação? O site funciona normalmente se você recusar. Checkout e área do cliente ficam fora da coleta.</p><div style={{display:'flex',gap:12,flexWrap:'wrap',marginTop:8}}><button type="button" onClick={()=>choose(false)} style={{padding:8,border:'1px solid #64748b',borderRadius:6}}>Recusar análise</button><button type="button" onClick={()=>choose(true)} style={{padding:8,background:'#0369a1',color:'white',borderRadius:6}}>Tenho 18 anos ou mais e aceito</button></div><small>Ao recusar após aceitar, a coleta para nesta página. Para voltar a permitir, aceite e atualize a página. <a href="https://privacy.microsoft.com/privacystatement" target="_blank" rel="noreferrer">Privacidade da Microsoft</a></small></>}
 </aside>
}
