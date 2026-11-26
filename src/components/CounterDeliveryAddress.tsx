import {useEffect,useRef,useState} from 'react'
import type {CounterDelivery} from '@/types/loyolas'
import {DeliveryAddressFields} from './DeliveryAddressFields'
import {DeliveryMapPicker} from './DeliveryMapPicker'
import {searchDeliveryLocations,type DeliverySearchResult} from '@/lib/deliveryLocationSearch'
import {useAutomaticDeliveryQuote} from '@/hooks/useAutomaticDeliveryQuote'
import {fmtBRL} from '@/lib/seeds'
export default function CounterDeliveryAddress({delivery,onChange,onFeeChange}:{delivery:CounterDelivery;onChange:(value:CounterDelivery)=>void;onFeeChange:(fee:number)=>void}){
 const [suggestions,setSuggestions]=useState<DeliverySearchResult[]>([]),[selectedSearch,setSelectedSearch]=useState('')
 const latest=useRef({delivery,onChange,onFeeChange});latest.current={delivery,onChange,onFeeChange}
 const street=delivery.customerStreet??delivery.customerAddress,cep=delivery.customerCep||'',number=delivery.customerHouseNumber||'',reference=delivery.customerReference||''
 const searchKey=JSON.stringify([street,cep]),automatic=useAutomaticDeliveryQuote(street,cep,number)
 const update=(patch:Partial<CounterDelivery>)=>{
  const changed=Object.keys(patch).some(key=>['customerStreet','customerCep','customerHouseNumber'].includes(key))
  const value={...latest.current.delivery,...patch,...(changed?{deliveryAddressStatus:'pending' as const,deliveryLat:undefined,deliveryLng:undefined,deliveryFeeRegion:''}:{})}
  const address=value.customerStreet??value.customerAddress
  value.customerAddress=[address.trim(),value.customerHouseNumber?.trim()?'Nº '+value.customerHouseNumber.trim():'',value.customerCep?'CEP '+value.customerCep:'',value.customerReference?.trim()?'Referência: '+value.customerReference.trim():''].filter(Boolean).join(' — ')
  latest.current.delivery=value;if(changed)latest.current.onFeeChange(0);latest.current.onChange(value)
 }
 useEffect(()=>{
  const ready=automatic.status==='ready',estimate=automatic.status==='estimate'
  latest.current.onFeeChange(ready||estimate?automatic.fee:0)
  latest.current.onChange({...latest.current.delivery,deliveryAddressStatus:ready?'ready':automatic.status==='error'?'error':'pending',deliveryFeeRegion:ready||estimate?automatic.region:'',deliveryLat:ready?automatic.point?.lat:undefined,deliveryLng:ready?automatic.point?.lng:undefined})
 },[automatic.key,automatic.status,automatic.fee,automatic.region,automatic.point])
 useEffect(()=>{
  const controller=new AbortController();let alive=true
  if(searchKey===selectedSearch||(!street.trim()&&cep.replace(/\D/g,'').length!==8)){setSuggestions([]);return()=>controller.abort()}
  const timer=setTimeout(()=>{const digits=cep.replace(/\D/g,'');const mode=!street.trim()&&digits.length===8?'cep':'street';const term=mode==='cep'?cep:street.split(',')[0].trim();if(term.length<3)return;void searchDeliveryLocations(mode,term,'Pindamonhangaba','SP',controller.signal).then(rows=>{if(alive)setSuggestions(rows.slice(0,8))}).catch(()=>{if(alive)setSuggestions([])})},350)
  return()=>{alive=false;clearTimeout(timer);controller.abort()}
 },[searchKey,selectedSearch,street,cep])
 const chooseSuggestion=(point:DeliverySearchResult)=>{
  const full=[point.street,point.neighborhood,[point.city,point.state].filter(Boolean).join(' - ')].filter(Boolean).join(', '),nextStreet=full||point.label,nextCep=point.cep||cep
  setSelectedSearch(JSON.stringify([nextStreet,nextCep]));setSuggestions([]);update({customerStreet:nextStreet,customerCep:nextCep})
 }
 return <div className="space-y-2">
  <DeliveryAddressFields address={street} onAddressChange={value=>update({customerStreet:value})} cep={cep} onCepChange={value=>update({customerCep:value})} houseNumber={number} onHouseNumberChange={value=>update({customerHouseNumber:value})} reference={reference} onReferenceChange={value=>update({customerReference:value})}/>
  {suggestions.length>0&&<div aria-label="Sugestões de endereço" className="rounded-xl border border-[var(--line)] p-2"><p className="p-2 text-sm font-semibold">Endereços encontrados</p>{suggestions.map(point=><button type="button" key={point.id} className="block min-h-11 w-full rounded-lg p-3 text-left text-sm hover:bg-white/10" onClick={()=>chooseSuggestion(point)}>{point.label}</button>)}</div>}
  {automatic.candidates.length>0&&<fieldset className="space-y-2 rounded-xl border border-amber-500/40 p-3"><legend className="text-sm font-semibold">Selecione o endereço correto</legend>{automatic.candidates.map(point=><button key={point.id} type="button" className="block min-h-11 w-full rounded-lg border border-white/20 p-3 text-left text-sm" onClick={()=>automatic.choosePoint(point)}>{point.label}</button>)}</fieldset>}
  <p role="status" className="text-xs text-zinc-300">{automatic.message}{automatic.route?' · '+(automatic.status==='estimate'?'Estimativa: ':'Taxa: ')+fmtBRL(automatic.fee)+' · '+automatic.route.distanceKm.toFixed(1)+' km pelas vias'+(automatic.region?' · '+automatic.region:''):''}</p>
  <details open={Boolean(automatic.point)} className="rounded-lg border border-white/10 p-2 text-sm"><summary className="min-h-11 cursor-pointer py-2">Ajustar ponto de entrega no mapa</summary><p className="mb-2 text-xs text-zinc-300">O mapa acompanha o endereço localizado. Ao clicar no local ou arrastar o pino, a taxa é recalculada automaticamente.</p><DeliveryMapPicker hasLocation={Boolean(automatic.point)} lat={automatic.point?.lat??-22.9238} lng={automatic.point?.lng??-45.474} onChangeCoords={automatic.chooseCoordinates}/></details>
  {automatic.status==='error'&&<button type="button" className="sc-btn-ghost text-xs" onClick={automatic.retry}>Tentar localizar novamente</button>}
 </div>
}
