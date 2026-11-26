import pb from '@/lib/pocketbase/client'
export type PinResult={ok?:boolean;configured?:boolean;unlocked?:boolean;validUntil?:string;error?:string}
export async function ownerPinAction(action:string,pin='',newPin=''){const r=await pb.send<PinResult>('/backend/v1/control/pin',{body:{p_action:action,p_pin:pin,p_new_pin:newPin}});if(r.ok===false)throw Error(r.error||'Não foi possível confirmar o PIN.');return r}
export function lockOwnerPanel(){void ownerPinAction('lock').finally(()=>window.dispatchEvent(new Event('owner-panel-lock')))}
