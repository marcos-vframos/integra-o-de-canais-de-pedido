import type {CounterDelivery} from '../types/loyolas'
export type CounterCustomer={id:string;name:string;phone:string;address?:string}
export const customerText=(s:string)=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
export function customerPhone(s:string){const digits=String(s||'').replace(/\D/g,'');return digits.startsWith('55')&&digits.length>11?digits.slice(2):digits}
export function customerMatches(rows:CounterCustomer[],name:string,phone:string){const n=customerText(name),p=customerPhone(phone);return rows.filter(r=>p.length>=3?customerPhone(r.phone).includes(p):n.length>=2&&customerText(r.name).includes(n)).slice(0,8)}
export function customerDelivery(row:CounterCustomer,current:CounterDelivery):CounterDelivery{
 const address=String(row.address||''),parts=address.split(/\s*[—\n]\s*/),number=address.match(/(?:N[ºo°.]|número)\s*:?\s*([^—\n,]+)/i)?.[1]?.trim()||address.match(/,\s*(\d+[\w/-]*|S\/N)(?=\s*[,—]|$)/i)?.[1]||'',cep=address.match(/\b\d{5}-?\d{3}\b/)?.[0]||'',reference=address.match(/Referência:\s*(.*)/i)?.[1]||''
 const street=(parts[0]||address).replace(/,\s*(\d+[\w/-]*|S\/N)(?=\s*[,—]|$)/i,'').trim()
 return {...current,customerName:row.name,customerPhone:row.phone,customerAddress:address,customerStreet:street,customerHouseNumber:number,customerCep:cep,customerReference:reference,deliveryAddressStatus:'pending',deliveryLat:undefined,deliveryLng:undefined,deliveryFeeRegion:''}
}
