import {CLARITY_CONSENT_KEY,publicClarityPage} from './clarityPolicy'
type ClarityCommand=((...args:unknown[])=>void)&{q?:unknown[][]}
declare global {interface Window {clarity?:ClarityCommand}}
let started=false,permanentlyStopped=false,privateArea=false
export const clarityPrivate=()=>privateArea
export function stopClarity(){
 if(!started)return
 permanentlyStopped=true
 window.clarity?.('consentv2',{ad_Storage:'denied',analytics_Storage:'denied'})
 window.clarity?.('stop')
 document.getElementById('loyola-clarity-script')?.remove()
 for(const key of ['_clck','_clsk']){
  document.cookie=key+'=; Max-Age=0; Path=/; SameSite=Lax'
  document.cookie=key+'=; Max-Age=0; Path=/; Domain='+location.hostname+'; SameSite=Lax'
 }
}
/** Call before rendering any checkout or customer-account UI; never resume this document. */
export function protectClarityPrivateArea(){
 privateArea=true;stopClarity();window.dispatchEvent(new Event('loyola-analytics-private'))
}
export function startClarity(projectId:string){
 if(started||permanentlyStopped||privateArea||!publicClarityPage(import.meta.env.MODE,location.pathname,location.search,location.hash)||!/^[a-z0-9]{6,32}$/.test(projectId))return
 // Defense in depth: mask all text, including portals, before loading any external code.
 document.documentElement.setAttribute('data-clarity-mask','true')
 const command:ClarityCommand=(...args)=>{(command.q=command.q||[]).push(args)}
 window.clarity=command
 command('consentv2',{ad_Storage:'denied',analytics_Storage:'granted'})
 const script=document.createElement('script');script.id='loyola-clarity-script';script.async=true;script.src='https://www.clarity.ms/tag/'+projectId
 script.onload=()=>{if(permanentlyStopped||privateArea)window.clarity?.('stop')}
 script.onerror=()=>{permanentlyStopped=true}
 started=true;document.head.appendChild(script)
}
export function analyticsConsent(){try{return localStorage.getItem(CLARITY_CONSENT_KEY)}catch{return null}}
export function rememberAnalyticsConsent(accepted:boolean){try{localStorage.setItem(CLARITY_CONSENT_KEY,accepted?'accepted-adult':'denied')}catch{/* Consent is kept for this page when storage is unavailable. */}}
