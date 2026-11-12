import {useEffect,useState} from 'react'
import {Copy, Link2} from 'lucide-react'
import {analyticsConnectionRequest,type AnalyticsConnectionStatus} from '@/lib/supabase/compat'

const labels = {disconnected:'Desconectado',pending:'Aguardando autorização',connected:'Conectado',error:'Erro'}
const button = 'sc-btn-small text-xs'
const errorText = (error:unknown) => error instanceof Error ? error.message : 'Não foi possível executar a ação.'

export default function AnalyticsSettings(){
 const [status,setStatus] = useState<AnalyticsConnectionStatus|null>(null)
 const [code,setCode] = useState('')
 const [busy,setBusy] = useState(false)
 const [error,setError] = useState('')
 const [notice,setNotice] = useState('')
 const [companyId,setCompanyId] = useState('')
 const [productId,setProductId] = useState('')
 const [statusAttempt,setStatusAttempt] = useState(0)

 useEffect(()=>{
  let cancelled = false
  analyticsConnectionRequest('status').then(value=>{if(!cancelled){setStatus(value);setError('')}}).catch(reason=>{
   if(!cancelled && ![401,403].includes(reason?.status))setError(errorText(reason))
  })
  return ()=>{cancelled=true}
 },[statusAttempt])

 if (!status) return error ? <section className="sc-card space-y-3" aria-labelledby="analytics-settings-title">
  <p className="sc-sub">Configurações → Integrações</p>
  <h2 id="analytics-settings-title" className="sc-title">Painel Mestre de Analytics</h2>
  <p role="alert">Não foi possível carregar a integração. {error}</p>
  <button className={button} type="button" onClick={()=>setStatusAttempt(n=>n+1)}>Tentar novamente</button>
 </section> : null

 async function act(action:Parameters<typeof analyticsConnectionRequest>[0]){
  setBusy(true);setError('');setNotice('')
  try{
   const next=await analyticsConnectionRequest(action,action==='test'?{companyId:companyId.trim(),productId:productId.trim()}:{})
   setStatus(next)
   if(next.code)setCode(next.code)
   if(next.hasConnection || !next.hasPendingCode)setCode('')
   if(next.revokeRemotely)setNotice('Vínculo local removido. Revogue também a conexão em Analytics → Configurações → Integrações.')
  }catch(reason){setError(errorText(reason))}
  finally{setBusy(false)}
 }

 async function copy(){
  try{await navigator.clipboard.writeText(code);setNotice('Código copiado.')}
  catch{setNotice('Selecione o código no campo e copie manualmente.')}
 }

 return <section className="sc-card space-y-3" aria-labelledby="analytics-settings-title">
  <p className="sc-sub">Configurações → Integrações</p>
  <h2 id="analytics-settings-title" className="sc-title flex items-center gap-2"><Link2 size={17}/> Painel Mestre de Analytics</h2>
  {status.testMode && <p className="sc-sub">Homologação · somente dados fictícios.</p>}
  {!status.pairingReady && <p className="sc-sub">O código já pode ser gerado. A conexão ficará disponível quando o endereço do Painel Mestre de Analytics estiver configurado.</p>}
  <p role="status">Estado: <strong>{labels[status.state]}</strong>{busy?' · Processando…':''}</p>
  <p className="sc-sub">Última sincronização aceita: {status.lastSync?new Date(status.lastSync).toLocaleString('pt-BR'):'Nenhuma'}</p>
  {status.counts && <ul className="sc-sub space-y-1">
   {status.counts.orders && <li>Pedidos: {status.counts.orders.inserted} novos, {status.counts.orders.duplicates} repetidos.</li>}
   {status.counts.events && <li>Eventos: {status.counts.events.inserted} novos, {status.counts.events.duplicates} repetidos.</li>}
  </ul>}
  {(error || status.error) && <p className="text-sm" role="alert">{error || status.error}</p>}
  {notice && <p className="sc-sub" role="status">{notice}</p>}
  {!status.hasConnection && <div className="space-y-2">
   <button className={button} type="button" disabled={busy} onClick={()=>void act('generate')}>{status.hasPendingCode?'Gerar novo código':'Gerar código de integração'}</button>
   {status.hasPendingCode && <>
    <p className="sc-sub">No Analytics, abra Configurações → Integrações, selecione a empresa de destino, informe um nome fixo para a origem e autorize o código. Depois de autorizado, ele vale por 15 minutos e só pode ser usado uma vez.</p>
    {code && <div className="flex flex-wrap items-end gap-2">
     <label className="min-w-0 flex-1 text-sm">Código temporário
      <input className="sc-input block w-full font-mono" readOnly value={code} onFocus={event=>event.currentTarget.select()}/>
     </label>
     <button className={button} type="button" disabled={busy} onClick={()=>void copy()}><Copy size={14}/> Copiar código</button>
    </div>}
    {!code && <p className="sc-sub">Se o código já foi autorizado, conclua abaixo. Se perdeu o código antes de autorizá-lo, gere outro.</p>}
    <button className={button} type="button" disabled={busy||!status.pairingReady} onClick={()=>void act('claim')}>Concluir conexão</button>
   </>}
  </div>}
  {status.hasConnection && status.testMode && <div className="space-y-2">
   <p className="sc-sub">Use os IDs da empresa e do produto fictícios já cadastrados no Analytics. Reuse os mesmos IDs para testar o reenvio.</p>
   <div className="grid gap-2 sm:grid-cols-2">
    <label className="text-sm">ID da empresa de destino<input className="sc-input block w-full" value={companyId} maxLength={36} onChange={e=>setCompanyId(e.target.value)}/></label>
    <label className="text-sm">ID do produto de teste<input className="sc-input block w-full" value={productId} maxLength={36} onChange={e=>setProductId(e.target.value)}/></label>
   </div>
   <button className={button} type="button" disabled={busy||!companyId.trim()||!productId.trim()} onClick={()=>void act('test')}>Enviar pedido e evento de teste</button>
  </div>}
  <div className="flex flex-wrap gap-2">
   <button className={button} type="button" disabled={busy} onClick={()=>void act('status')}>Atualizar estado</button>
   {(status.hasConnection||status.hasPendingCode) && <button className={button} type="button" disabled={busy} onClick={()=>void act('disconnect')}>Desconectar</button>}
  </div>
 </section>
}
