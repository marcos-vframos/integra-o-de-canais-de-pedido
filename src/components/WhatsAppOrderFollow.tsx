import {useEffect,useState} from 'react'
import {MessageCircle,Check} from 'lucide-react'
import {customerPortalRequest,getCustomerToken,setCustomerToken,readTrackedOrders} from '@/lib/customerPortal'
import type {OrderRecord} from '@/types/loyolas'
export function WhatsAppOrderFollow({order}:{order:OrderRecord}){
 const [open,setOpen]=useState(false),[ready,setReady]=useState<boolean|null>(null),[busy,setBusy]=useState(false),[subscribed,setSubscribed]=useState(false)
 const [challenge,setChallenge]=useState(''),[code,setCode]=useState(''),[message,setMessage]=useState('')
 const proof=()=>readTrackedOrders().find(r=>r.id===order.id)?.key||''
 useEffect(()=>{let alive=true;void customerPortalRequest<{ready:boolean}>('status').then(s=>{if(alive)setReady(s.ready)}).catch(()=>{if(alive){setReady(false);setMessage('Não foi possível verificar a conexão do WhatsApp. Tente novamente mais tarde.')}});return()=>{alive=false}},[order.id])
 async function subscribe(token:string){const result=await customerPortalRequest<{subscribed:boolean}>('followOrder',{orderId:order.id,key:proof()},token);setSubscribed(result.subscribed);setMessage('Acompanhamento ativado para este pedido. Você receberá as próximas atualizações no WhatsApp.');setOpen(true)}
 async function start(){setOpen(true);setMessage('');if(!ready||busy||subscribed)return;setBusy(true);try{const token=getCustomerToken();if(token){try{await subscribe(token);return}catch(e:any){if(!/Sessão|Confirme/.test(e.message))throw e}}
 const r=await customerPortalRequest<{challengeId:string}>('requestOtp',{phone:order.customerPhone});setChallenge(r.challengeId);setMessage('Enviamos um código de confirmação para o WhatsApp informado no pedido.')}catch(e:any){setMessage(e.message)}finally{setBusy(false)}}
 async function verify(){if(busy)return;setBusy(true);setMessage('');try{const result=await customerPortalRequest<{token:string}>('verifyOtp',{challengeId:challenge,code,name:order.customerName||'Cliente'});setCustomerToken(result.token);await subscribe(result.token);setChallenge('')}catch(e:any){setMessage(e.message)}finally{setBusy(false)}}
 return <div className="space-y-2"><button type="button" onClick={()=>void start()} disabled={busy||subscribed} className="w-full flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold text-white transition bg-emerald-600 hover:bg-emerald-500 disabled:opacity-70">{subscribed?<Check size={14}/>:<MessageCircle size={14}/>} {busy?'Aguarde…':subscribed?'Acompanhamento no WhatsApp ativado':'Acompanhar pedido pelo WhatsApp'}</button>
 {open&&<div className="rounded-xl border border-emerald-700/40 p-3 space-y-2 text-left text-xs" aria-live="polite">
 <p>Ao ativar, autorizo mensagens deste pedido: saudação, pedido aceito, em preparo, {order.deliveryType==='entrega'?'saiu para entrega':'pronto para retirada'} e agradecimento após a conclusão.</p>
 {ready===false&&<p className="text-amber-200">A loja ainda precisa ativar a conexão oficial com o WhatsApp. Por enquanto, acompanhe o status aqui na página.</p>}
 {message&&<p role="status">{message}</p>}
 {challenge&&!subscribed&&<form className="space-y-2" onSubmit={e=>{e.preventDefault();void verify()}}><label className="block">Código recebido<input className="w-full rounded-lg border border-zinc-600 bg-transparent p-2 mt-1" required inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,''))}/></label><button className="w-full rounded-lg bg-emerald-700 p-2 font-bold" disabled={busy}>Confirmar e ativar acompanhamento</button><button type="button" className="underline" disabled={busy} onClick={()=>{setChallenge('');setCode('');void start()}}>Solicitar novo código</button></form>}
 <p className="text-[10px] opacity-70">Envios automáticos conforme o Gestor atualizar o pedido. Para parar, envie SAIR no WhatsApp.</p>
 </div>}
 </div>
}
