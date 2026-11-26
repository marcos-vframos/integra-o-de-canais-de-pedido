import {useEffect,useRef,useState} from 'react'
interface Props{
 address:string;onAddressChange:(value:string)=>void
 cep:string;onCepChange:(value:string)=>void
 houseNumber:string;onHouseNumberChange:(value:string)=>void
 reference:string;onReferenceChange:(value:string)=>void
}
export function DeliveryAddressFields({address,onAddressChange,cep,onCepChange,houseNumber,onHouseNumberChange,reference,onReferenceChange}:Props){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('')
 const addressChangeRef=useRef(onAddressChange);addressChangeRef.current=onAddressChange
 const numberRef=useRef<HTMLInputElement>(null)
 const currentCep=useRef(cep);currentCep.current=cep
 useEffect(()=>{
  const digits=cep.replace(/\D/g,'')
  if(digits.length!==8){setBusy(false);setMessage('');return}
  const controller=new AbortController()
  const timeout=setTimeout(()=>controller.abort(),10000)
  let alive=true;setBusy(true);setMessage('Consultando CEP…')
  void fetch('https://viacep.com.br/ws/'+digits+'/json/',{signal:controller.signal})
   .then(async response=>{if(!response.ok)throw Error('CEP indisponível');return response.json()})
   .then(data=>{
    if(!alive||currentCep.current.replace(/\D/g,'')!==digits)return
    if(data.erro)throw Error('CEP não encontrado')
    const city=[data.localidade,data.uf].filter(Boolean).join(' - ')
    const filled=[data.logradouro,data.bairro,city].filter(Boolean).join(', ')
    addressChangeRef.current(filled.slice(0,150))
    setMessage(data.logradouro?'CEP localizado. A localização e a estimativa são automáticas; informe o número para refinar a entrega.':'CEP localizado sem rua. Complete o endereço e informe o número.')
    if(data.logradouro)numberRef.current?.focus()
   })
   .catch(()=>{if(alive)setMessage('Não foi possível localizar este CEP. Confira os 8 dígitos ou preencha o endereço manualmente.')})
   .finally(()=>{clearTimeout(timeout);if(alive)setBusy(false)})
  return()=>{alive=false;clearTimeout(timeout);controller.abort()}
 },[cep])
 const field='w-full p-2.5 bg-[#17171C] border border-[#27272A] rounded-lg text-xs text-white placeholder:text-[#9A9CA0] focus:outline-none focus:border-[var(--red,#E10600)]'
 return <section className="space-y-3" aria-label="Endereço da entrega">
  <label className="block text-[11px] font-semibold text-[#C0C0C0]">CEP<input aria-label="CEP" className={field+' mt-1'} inputMode="numeric" autoComplete="postal-code" placeholder="00000-000" maxLength={9} value={cep} onChange={e=>{const digits=e.target.value.replace(/\D/g,'').slice(0,8);const formatted=digits.length>5?digits.slice(0,5)+'-'+digits.slice(5):digits;if(formatted===cep)return;currentCep.current=formatted;onCepChange(formatted);onAddressChange('')}} aria-busy={busy}/></label>
  {message&&<p role="status" className="text-[11px] text-[#C0C0C0]">{message}</p>}
  <label className="block text-[11px] font-semibold text-[#C0C0C0]">Rua, bairro e cidade *<textarea aria-label="Rua, bairro e cidade" rows={2} required maxLength={150} className={field+' mt-1'} autoComplete="address-line1" placeholder="Preenchido pelo CEP ou digite manualmente" value={address} onChange={e=>{onAddressChange(e.target.value);if(cep)onCepChange('')}}/></label>
  <label className="block text-[11px] font-semibold text-[#C0C0C0]">Número da casa *<input aria-label="Número da casa" ref={numberRef} required maxLength={20} className={field+' mt-1'} placeholder="Ex.: 120 ou S/N" value={houseNumber} onChange={e=>onHouseNumberChange(e.target.value)}/></label>
  <label className="block text-[11px] font-semibold text-[#C0C0C0]">Ponto de referência ou complemento (opcional)<input aria-label="Ponto de referência ou complemento" maxLength={80} className={field+' mt-1'} autoComplete="address-line2" placeholder="Ex.: portão azul, próximo à praça, apto 12" value={reference} onChange={e=>onReferenceChange(e.target.value)}/></label>
 </section>
}


