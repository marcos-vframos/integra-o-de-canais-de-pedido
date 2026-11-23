import {useEffect,useRef,useState} from 'react'
import type {CounterDelivery} from '@/types/loyolas'
import {DeliveryAddressFields} from './DeliveryAddressFields'
import {DeliveryMapPicker} from './DeliveryMapPicker'
import {searchDeliveryLocations,deliveryAddressCandidates,type DeliverySearchResult} from '@/lib/deliveryLocationSearch'
import {loadDeliveryQuote} from '@/lib/deliveryRouting'
import {fmtBRL} from '@/lib/seeds'
export default function CounterDeliveryAddress({delivery,onChange,onFeeChange}:{delivery:CounterDelivery;onChange:(value:CounterDelivery)=>void;onFeeChange:(fee:number)=>void}){
 const [message,setMessage]=useState('Preencha o endereço e o número para calcular a taxa automaticamente.')
 const [retry,setRetry]=useState(0)
 const [suggestions,setSuggestions]=useState<DeliverySearchResult[]>([])
 const [selectedSearch,setSelectedSearch]=useState('')
 const [candidates,setCandidates]=useState<DeliverySearchResult[]>([])
 const [chosen,setChosen]=useState<{key:string;point:DeliverySearchResult}|null>(null)
 const latest=useRef({delivery,onChange,onFeeChange});latest.current={delivery,onChange,onFeeChange}
 const street=delivery.customerStreet??delivery.customerAddress,cep=delivery.customerCep||'',number=delivery.customerHouseNumber||'',reference=delivery.customerReference||''
 const searchKey=JSON.stringify([street,cep])
 const locationKey=JSON.stringify([street,cep,number])
 useEffect(()=>{setCandidates([])},[locationKey])
 const update=(patch:Partial<CounterDelivery>)=>{
  const locationChanged=Object.keys(patch).some(key=>['customerStreet','customerCep','customerHouseNumber'].includes(key))
  const value={...latest.current.delivery,...patch,...(locationChanged?{deliveryAddressStatus:'pending' as const,deliveryLat:undefined,deliveryLng:undefined,deliveryFeeRegion:''}:{})}
  const address=value.customerStreet??value.customerAddress
  value.customerAddress=[address.trim(),value.customerHouseNumber?.trim()?'Nº '+value.customerHouseNumber.trim():'',value.customerCep?'CEP '+value.customerCep:'',value.customerReference?.trim()?'Referência: '+value.customerReference.trim():''].filter(Boolean).join(' — ')
  latest.current.delivery=value;if(locationChanged)latest.current.onFeeChange(0);latest.current.onChange(value)
 }
 useEffect(()=>{
  const controller=new AbortController();let alive=true
  if(searchKey===selectedSearch||(!street.trim()&&cep.replace(/\D/g,'').length!==8)){setSuggestions([]);return()=>controller.abort()}
  const timer=setTimeout(()=>{const digits=cep.replace(/\D/g,'');const mode=!street.trim()&&digits.length===8?'cep':'street';const term=mode==='cep'?cep:street.split(',')[0].trim();if(term.length<3)return;void searchDeliveryLocations(mode,term,'Pindamonhangaba','SP',controller.signal).then(rows=>{if(alive)setSuggestions(rows.slice(0,8))}).catch(()=>{if(alive)setSuggestions([])})},350)
  return()=>{alive=false;clearTimeout(timer);controller.abort()}
 },[searchKey,selectedSearch])
 const chooseSuggestion=(point:DeliverySearchResult)=>{
  const full=[point.street,point.neighborhood,[point.city,point.state].filter(Boolean).join(' - ')].filter(Boolean).join(', ')
  const nextStreet=full||point.label,nextCep=point.cep||cep
  setSelectedSearch(JSON.stringify([nextStreet,nextCep]));setSuggestions([]);update({customerStreet:nextStreet,customerCep:nextCep})
 }
 useEffect(()=>{
  let alive=true;const controller=new AbortController();let resolvedPoint:DeliverySearchResult|undefined
  const publish=(status:'pending'|'ready'|'error',fee=0,region='')=>{if(!alive)return;latest.current.onFeeChange(fee);latest.current.onChange({...latest.current.delivery,deliveryAddressStatus:status,deliveryFeeRegion:region,...(status==='ready'&&resolvedPoint?{deliveryLat:resolvedPoint.lat,deliveryLng:resolvedPoint.lng}:{deliveryLat:undefined,deliveryLng:undefined})})}
  publish('pending')
  if(!street.trim()||!number.trim()){setMessage('Preencha rua, bairro, cidade e número. O CEP preenche o endereço; o número é obrigatório.');return()=>{alive=false;controller.abort()}}
  setMessage('Calculando taxa pelo endereço…')
  const timer=setTimeout(()=>{void (async()=>{
   try{
    const results=chosen?.key===locationKey?[chosen.point]:deliveryAddressCandidates(await searchDeliveryLocations('address',street+', '+number,'Pindamonhangaba','SP',controller.signal),'Pindamonhangaba',street)
    if(!alive)return
    if(results.length>1){setCandidates(results);throw Error('Mais de um local encontrado. Selecione o endereço correto abaixo para calcular a taxa.')}
    const point=results[0]
    if(!point)throw Error('Endereço não localizado. Confira rua, bairro, cidade e número.')
    resolvedPoint=point
    const quote=await loadDeliveryQuote({lat:point.lat!,lng:point.lng!})
    if(!alive)return
    publish('ready',quote.fee,quote.nearestName);setMessage('Taxa calculada: '+fmtBRL(quote.fee)+' · '+quote.route.distanceKm.toFixed(1)+' km pelas vias'+(quote.nearestName?' · '+quote.nearestName:''))
   }catch(error:any){if(!alive)return;publish('error');setMessage(error.message||'Não foi possível calcular a taxa. Confira o endereço e tente novamente.')}
  })()},800)
  return()=>{alive=false;clearTimeout(timer);controller.abort()}
 },[street,cep,number,retry,chosen])
 return <div className="space-y-2">
  <DeliveryAddressFields address={street} onAddressChange={value=>update({customerStreet:value})} cep={cep} onCepChange={value=>update({customerCep:value})} houseNumber={number} onHouseNumberChange={value=>update({customerHouseNumber:value})} reference={reference} onReferenceChange={value=>update({customerReference:value})}/>
  {suggestions.length>0&&<div aria-label="Sugestões de endereço" className="rounded-xl border border-[var(--line)] p-2"><p className="p-2 text-sm font-semibold">Endereços encontrados</p>{suggestions.map(point=><button type="button" key={point.id} className="block min-h-11 w-full rounded-lg p-3 text-left text-sm hover:bg-white/10" onClick={()=>chooseSuggestion(point)}>{point.label}</button>)}</div>}
  {candidates.length>0&&<fieldset className="space-y-2 rounded-xl border border-amber-500/40 p-3"><legend className="text-sm font-semibold">Selecione o endereço correto</legend>{candidates.map(point=><button key={point.id} type="button" className="block min-h-11 w-full rounded-lg border border-white/20 p-3 text-left text-sm" onClick={()=>{setChosen({key:locationKey,point});setCandidates([])}}>{point.label}</button>)}</fieldset>}
  <p role="status" className="text-xs text-zinc-300">{message}</p>
  <details className="rounded-lg border border-white/10 p-2 text-sm"><summary className="min-h-11 cursor-pointer py-2">Ajustar ponto de entrega no mapa</summary><p className="mb-2 text-xs text-zinc-300">Use se a busca não localizar a rua correta. Clique no local ou arraste o pino; a taxa será recalculada pelo ponto escolhido.</p><DeliveryMapPicker lat={chosen?.key===locationKey?chosen.point.lat!:-22.9238} lng={chosen?.key===locationKey?chosen.point.lng!:-45.474} onChangeCoords={(lat,lng)=>{setChosen({key:locationKey,point:{id:'manual',label:street,street,city:'Pindamonhangaba',lat,lng,provider:'Coordenadas'}});setCandidates([])}}/></details>
  {delivery.deliveryAddressStatus==='error'&&<button type="button" className="sc-btn-ghost text-xs" onClick={()=>setRetry(v=>v+1)}>Recalcular taxa pelo endereço</button>}
 </div>
}

