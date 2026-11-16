import {useEffect,useRef,useState} from 'react'
import {searchDeliveryLocations,type DeliverySearchResult,type LocationSearchMode} from '@/lib/deliveryLocationSearch'
const modes:Record<LocationSearchMode,string>={neighborhood:'Bairro cadastrado',cep:'CEP',street:'Rua / logradouro',address:'Endereço completo',place:'Local / estabelecimento',coordinates:'Latitude e longitude'}
export default function DeliveryLocationSearch({query,onQueryChange,onLocate,onUse}:{query:string;onQueryChange:(query:string)=>void;onLocate:(result:DeliverySearchResult)=>void;onUse:(result:DeliverySearchResult)=>void}){
 const [mode,setMode]=useState<LocationSearchMode>('neighborhood'),[term,setTerm]=useState(''),[city,setCity]=useState('Pindamonhangaba'),[state,setState]=useState('SP'),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[results,setResults]=useState<DeliverySearchResult[]>([])
 const generation=useRef(0),request=useRef<AbortController|null>(null)
 const reset=()=>{generation.current++;request.current?.abort();setBusy(false);setMessage('');setResults([])}
 useEffect(()=>()=>{generation.current++;request.current?.abort()},[])
 const search=async(searchMode=mode,value=term,searchCity=city,searchState=state)=>{
  request.current?.abort();const controller=new AbortController();request.current=controller;const token=++generation.current
  setBusy(true);setMessage('Pesquisando…');setResults([]);const timeout=setTimeout(()=>controller.abort(),12000)
  try{
   const found=await searchDeliveryLocations(searchMode,value,searchCity,searchState,controller.signal)
   if(token!==generation.current)return
   setResults(found);setMessage(found.length?`${found.length} resultado(s). Confira cidade e endereço antes de localizar.`:'Nenhum resultado encontrado. Tente outro nome ou confira a cidade e a UF.')
  }catch(e:any){if(token===generation.current)setMessage(controller.signal.aborted?'A consulta demorou demais. Tente novamente.':e.message||'Não foi possível pesquisar.')}
  finally{clearTimeout(timeout);if(token===generation.current)setBusy(false)}
 }
 const field='w-full min-w-0 rounded-lg border border-zinc-700 bg-zinc-950 p-2 text-xs text-white'
 const placeholders:Record<LocationSearchMode,string>={neighborhood:'Buscar bairro…',cep:'Ex.: 12400-000',street:'Nome da rua, sem número',address:'Rua e número',place:'Praça, escola, comércio ou outro local',coordinates:'-22.9238, -45.4740'}
 return <section aria-label="Pesquisa de bairros e endereços" className="space-y-2 rounded-lg border border-zinc-800 p-3">
  <label className="block text-xs text-zinc-300">Pesquisar por<select aria-label="Tipo de pesquisa no mapa" className={field+' mt-1'} value={mode} onChange={e=>{reset();setMode(e.target.value as LocationSearchMode);setTerm('');onQueryChange('')}}>{Object.entries(modes).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
  <form className="flex items-center gap-2" onSubmit={e=>{e.preventDefault();if(mode!=='neighborhood')void search()}}><input aria-label={mode==='neighborhood'?'Buscar bairro no cadastro de taxas':'Termo da pesquisa de endereço'} className={field} placeholder={placeholders[mode]} value={mode==='neighborhood'?query:term} inputMode={mode==='cep'?'numeric':'text'} maxLength={160} onChange={e=>{reset();if(mode==='neighborhood')onQueryChange(e.target.value);else setTerm(e.target.value)}}/>{mode!=='neighborhood'&&<button type="submit" disabled={busy} className="sc-btn-ghost shrink-0">{busy?'Buscando…':'Buscar'}</button>}</form>
  {['street','address','place'].includes(mode)&&<div className="grid grid-cols-[1fr_64px] gap-2"><label className="text-xs text-zinc-400">Cidade<input aria-label="Cidade da pesquisa" className={field+' mt-1'} value={city} onChange={e=>{reset();setCity(e.target.value)}}/></label><label className="text-xs text-zinc-400">UF<input aria-label="UF da pesquisa" maxLength={2} className={field+' mt-1'} value={state} onChange={e=>{reset();setState(e.target.value.toUpperCase())}}/></label></div>}
  {message&&<p role="status" className="text-xs text-zinc-300">{message}</p>}
  {mode!=='neighborhood'&&<p className="text-[10px] text-zinc-500">Busca externa apenas ao clicar em Buscar. CEP e rua: ViaCEP. Mapa: Photon / © OpenStreetMap. A posição pode ser aproximada; confira no mapa. Nenhuma taxa é cadastrada automaticamente.</p>}
  <div className="max-h-72 space-y-2 overflow-y-auto">{results.map(r=><article key={r.id} className="space-y-2 rounded-lg border border-zinc-700 p-2 text-xs"><p className="text-zinc-200">{r.label}</p><p className="text-[10px] text-zinc-500">{r.provider}{r.lat!==undefined?` · ${r.lat.toFixed(5)}, ${r.lng!.toFixed(5)}`:' · endereço postal, ainda sem posição no mapa'}</p><div className="flex flex-wrap gap-2">{r.lat!==undefined?<><button type="button" className="sc-btn-ghost" onClick={()=>onLocate(r)}>Ver no mapa</button><button type="button" className="sc-btn-ghost" onClick={()=>onUse(r)}>Usar no cadastro</button></>:<button type="button" disabled={busy} className="sc-btn-ghost" onClick={()=>void search('address',[r.street,r.neighborhood,r.cep].filter(Boolean).join(', '),r.city||city,r.state||state)}>Buscar posição no mapa</button>}</div></article>)}</div>
 </section>
}
