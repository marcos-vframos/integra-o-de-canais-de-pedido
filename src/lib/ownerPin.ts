import pb,{tenantId} from '@/lib/pocketbase/client'
export type PinResult={ok?:boolean;configured?:boolean;unlocked?:boolean;validUntil?:string|null;error?:string}
let pending:Promise<unknown>=Promise.resolve()
export function ownerPinAction(action:string,pin='',newPin=''){
 const result=pending.catch(()=>undefined).then(async()=>{const r=await pb.send<PinResult>('/backend/v1/control/pin',{body:{p_action:action,p_pin:pin,p_new_pin:newPin}});if(r.ok===false)throw Error(r.error||'Não foi possível confirmar o PIN.');return r})
 pending=result;return result
}
const markerKey='loyolas.owner-panel.'+tenantId
export function ownerPanelRemember(userId:string){try{sessionStorage.setItem(markerKey,userId)}catch{/* A blocked session store requires PIN again after reload. */}}
export function ownerPanelRemembered(userId:string){try{return sessionStorage.getItem(markerKey)===userId}catch{return false}}
export function canRestoreOwnerPanel(userId:string|undefined,navigationType:string|undefined){return Boolean(userId&&navigationType==='reload'&&ownerPanelRemembered(userId))}
export function ownerPanelForget(){try{sessionStorage.removeItem(markerKey)}catch{/* Nothing persisted. */}}
export function lockOwnerPanel(){ownerPanelForget();window.dispatchEvent(new Event('owner-panel-lock'));return ownerPinAction('lock').catch(()=>{/* The local gate is already closed; the next entry checks server authorization. */})}
