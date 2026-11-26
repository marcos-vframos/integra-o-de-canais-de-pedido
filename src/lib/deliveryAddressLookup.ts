import {searchDeliveryLocations,deliveryAddressCandidates,photonResults,type DeliverySearchResult} from './deliveryLocationSearch.ts'
export type AddressPoint=DeliverySearchResult & {precision:'address'|'street'|'postal'|'manual';warning?:string}
const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
const digits=(s:string)=>s.replace(/\D/g,'')
export function deliveryLocationKey(address:string,cep:string,number:string){return JSON.stringify([address.trim(),digits(cep),number.trim()])}
export function addressQuery(address:string,number:string){const [street,...rest]=address.split(',').map(s=>s.trim()).filter(Boolean);return [street,number.trim(),...rest].filter(Boolean).join(', ')}
const words=(s:string)=>normalize(s).replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(w=>w&&!['rua','avenida','av','r','travessa','alameda','estrada','rodovia','praca','de','da','do','das','dos','e','residencial','resdiencial','jardim','bairro','vila','conjunto','habitacional'].includes(w))
function editDistance(a:string,b:string){let row=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(next[j-1]+1,row[j]+1,row[j-1]+(a[i-1]===b[j-1]?0:1));row=next}return row[b.length]}
function sameNeighborhood(a:string,b:string){const left=words(a),right=words(b);return left.length>0&&left.every(w=>right.includes(w))}
function corroboratedRoad(expected:string,actual:string){const left=words(expected),right=words(actual);const common=[...new Set(left.filter(w=>right.includes(w)))];return left.length>=3&&common.length>=2&&common.length/left.length>=2/3&&left.every(w=>right.includes(w)||right.some(r=>w.length>=5&&r.length>=5&&editDistance(w,r)<=2))}
export function addressMatches(rows:DeliverySearchResult[],street:string,cep:string,number:string,neighborhood=''):AddressPoint[]{
 const strict=deliveryAddressCandidates(rows,'Pindamonhangaba',street),postal=digits(cep),house=normalize(number).replace(/\s/g,'')
 let matches=rows.flatMap(row=>{
  if(row.lat===undefined||row.lng===undefined||!Number.isFinite(row.lat)||!Number.isFinite(row.lng)||Math.abs(row.lat)>90||Math.abs(row.lng)>180)return []
  if(normalize(row.city||'')!=='pindamonhangaba'||row.state&&!['sp','sao paulo'].includes(normalize(row.state)))return []
  const localMatch=sameNeighborhood(neighborhood,row.neighborhood||'')
  const exactRoad=strict.some(candidate=>candidate.id===row.id)
  const corroborated=localMatch&&(exactRoad||corroboratedRoad(street,row.street||row.label))
  if(!exactRoad&&!corroborated)return []
  const conflictingPostal=postal.length===8&&digits(row.cep||'').length===8&&digits(row.cep||'')!==postal
  if(conflictingPostal&&!corroborated)return []
  if(house&&!/^s\/?n$/.test(house)&&row.houseNumber&&normalize(row.houseNumber).replace(/\s/g,'')!==house)return []
  const precision:AddressPoint['precision']=row.houseNumber&&house&&!conflictingPostal&&exactRoad?'address':number.trim()?'street':'postal'
  return [{...row,precision,...(!exactRoad||conflictingPostal?{warning:'Localização aproximada: o cadastro do mapa diverge do cadastro postal. Confira o pino.'}:{})}]
 })
 const exact=house?matches.filter(row=>row.precision==='address'):[]
 if(exact.length)matches=exact
 return matches.filter((row,index)=>!matches.slice(0,index).some(other=>Math.abs(other.lat!-row.lat!)<.0001&&Math.abs(other.lng!-row.lng!)<.0001))
}
export async function resolveDeliveryAddress(address:string,cep:string,number:string,signal?:AbortSignal,fetcher:typeof fetch=fetch):Promise<AddressPoint[]>{
 let full=address.trim(),neighborhood=address.split(',').slice(1).map(s=>s.trim()).find(s=>s&&!/^[0-9]|pindamonhangaba|^sp$/i.test(s))||'';const postal=digits(cep)
 if(postal.length===8){
  const rows=await searchDeliveryLocations('cep',postal,'Pindamonhangaba','SP',signal,fetcher),row=rows[0]
  if(!row)throw Error('CEP não encontrado. Confira os oito dígitos.')
  neighborhood=row.neighborhood||''
  if(normalize(row.city||'')!=='pindamonhangaba'||normalize(row.state||'')!=='sp')throw Error('Este CEP não pertence a Pindamonhangaba - SP.')
  if(!full)full=[row.street,row.neighborhood,row.city,row.state].filter(Boolean).join(', ')
 }
 const street=full.split(',')[0].trim()
 if(street.length<3)throw Error('Informe a rua e o número ou um CEP completo.')
 const params=new URLSearchParams({street,city:'Pindamonhangaba',countrycode:'BR',limit:'8'})
 if(number.trim())params.set('housenumber',number.trim())
 if(postal.length===8)params.set('postcode',postal.slice(0,5)+'-'+postal.slice(5))
 let results:AddressPoint[]=[]
 try{
  const response=await fetcher('https://photon.komoot.io/structured?'+params,{signal,headers:{Accept:'application/json'}})
  if(response.status===429)throw Error('Serviço de localização ocupado. Aguarde alguns instantes.')
  if(response.ok)results=addressMatches(photonResults(await response.json()),street,cep,number,neighborhood)
 }catch(error){if(signal?.aborted||error instanceof Error&&error.message.includes('ocupado'))throw error}
 if(!results.length){const rows=await searchDeliveryLocations('address',addressQuery(full,number),'Pindamonhangaba','SP',signal,fetcher);results=addressMatches(rows,street,cep,number,neighborhood)}
 return results
}
