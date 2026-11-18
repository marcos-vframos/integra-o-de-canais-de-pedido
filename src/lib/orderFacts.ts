import type {OrderRecord} from '@/types/loyolas'
export function orderDetails(order:OrderRecord):Record<string,any>{
 const raw=(order as any).paymentDetails??(order as any).payment_details
 if(typeof raw==='string'){try{return JSON.parse(raw)||{}}catch{return {}}}
 return raw&&typeof raw==='object'?raw:{}
}
export function isTestOrder(order:OrderRecord){const value=orderDetails(order).integrationTest;return value===true||value==='true'||(order as any).integration_test===true||/^(teste|test)$/i.test((order.status||'').trim())}
const normalized=(value?:string)=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase()
export function orderStage(order:OrderRecord):'test'|'cancelled'|'completed'|'dispatch'|'ready'|'preparing'|'pending'{
 const status=normalized(order.status)
 if(isTestOrder(order))return 'test'
 if(/cancel|recus|rejeit/.test(status))return 'cancelled'
 if(/conclu|finaliz|entregue|delivered/.test(status))return 'completed'
 if(/enviado|despach|em entrega|em rota|dispatch/.test(status))return 'dispatch'
 if(/pronto|ready/.test(status))return 'ready'
 if(/preparo|preparando|aceito|accepted/.test(status))return 'preparing'
 return 'pending'
}
export const eligibleOrder=(order:OrderRecord)=>!['test','cancelled'].includes(orderStage(order))
export const completedSale=(order:OrderRecord)=>orderStage(order)==='completed'
export function normalizedPhone(phone?:string){let digits=(phone||'').replace(/\D/g,'');if(digits.length===13&&digits.startsWith('55'))digits=digits.slice(2);return /^\d{10,11}$/.test(digits)?digits:''}
