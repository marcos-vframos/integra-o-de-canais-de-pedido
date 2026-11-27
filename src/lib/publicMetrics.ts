import pb from '@/lib/pocketbase/client'
import {publicMetricPage,publicMetricPayload,type PublicMetricEvent} from './publicMetricPolicy'
let enabled=false,privateArea=false
const sent=new Set<string>()
export const setPublicMetricsEnabled=(value:boolean)=>{enabled=value}
export function protectPublicMetricPrivateArea(){privateArea=true}
export function recordPublicMetric(event:PublicMetricEvent){
 const page=publicMetricPage(import.meta.env.MODE,location.pathname,location.search,location.hash)
 if(!page||!enabled||privateArea||navigator.doNotTrack==='1'||(navigator as Navigator&{globalPrivacyControl?:boolean}).globalPrivacyControl||document.visibilityState!=='visible')return
 const key=page+':'+event;if(sent.has(key))return;sent.add(key)
 void pb.send('/backend/v1/public-metrics/event',{body:publicMetricPayload(page,event)}).catch(()=>{/* Counts are best effort, never retried or allowed to block ordering. */})
}
/** Remove legacy consent/cookies; this does not create any analytics storage. */
export function retireClarity(){
 try{localStorage.removeItem('loyolas_optional_analytics_v1')}catch{/* Storage may be unavailable. */}
 document.getElementById('loyola-clarity-script')?.remove()
 const legacy=window as Window&{clarity?:((...args:unknown[])=>void)}
 legacy.clarity?.('consentv2',{analytics_Storage:'denied',ad_Storage:'denied'});legacy.clarity?.('stop')
 try{for(const key of ['_clck','_clsk']){document.cookie=key+'=; Max-Age=0; Path=/; SameSite=Lax';document.cookie=key+'=; Max-Age=0; Path=/; Domain='+location.hostname+'; SameSite=Lax'}}catch{/* Cookie deletion may be blocked by browser privacy settings. */}
}
