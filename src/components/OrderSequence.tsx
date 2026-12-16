import {businessDay,groupOrdersByDay} from '@/lib/orderHistory'
import {useEffect,useId,useState} from 'react'
import {CheckCircle2,Trash2,Bike,ChevronDown,Printer,X,Minus,Plus,Pencil,BarChart3} from 'lucide-react'
import type {OrderRecord} from '@/types/loyolas'
import {fmtBRL,padTicket,PAYMENTS} from '@/lib/seeds'
import {customerOrderStatus} from '@/lib/customerPortal'
import pb from '@/lib/pocketbase/client'
function WeeklyOrderChart({id,today,counts}:{id:string;today:string;counts:Map<string,number>}){
 const [selectedDay,setSelectedDay]=useState('')
 const days=Array.from({length:8},(_,index)=>{
  const date=new Date(today+'T12:00:00Z')
  date.setUTCDate(date.getUTCDate()+index-7)
  const day=date.toISOString().slice(0,10)
  return {day,label:day.slice(5).split('-').reverse().join('/'),count:counts.get(day)||0}
 })
 const week=days.slice(1)
 const max=Math.max(1,...week.map(day=>day.count))
 const selectedIndex=days.findIndex(day=>day.day===selectedDay)
 const active=selectedIndex>0?selectedIndex:days.length-1
 const current=days[active]
 const change=current.count-days[active-1].count
 return <section id={id} aria-label="Variação semanal de pedidos" className="mb-3 rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-3">
  <h4 className="text-sm font-semibold">Pedidos nos últimos 7 dias</h4>
  <p className="mt-1 text-xs text-[var(--muted)]">Horário de Brasília · Hoje em andamento</p>
  <div className="mt-3 grid grid-cols-7 gap-1">
   {week.map(({day,label,count})=><button key={day} type="button" aria-label={label+', '+count+' pedidos'} aria-pressed={current.day===day} onClick={()=>setSelectedDay(day)} className="flex min-w-0 flex-col items-center gap-1 rounded-md py-1 text-[11px] hover:bg-white/10 focus-visible:outline focus-visible:outline-sky-400">
    <span className="font-semibold">{count}</span>
    <span aria-hidden="true" className="flex h-16 w-full items-end justify-center"><span className={'w-3/5 max-w-8 rounded-t '+(current.day===day?'bg-sky-400':'bg-sky-600')} style={{height:Math.max(3,count/max*100)+'%'}}/></span>
    <span>{label}</span>
   </button>)}
  </div>
  <p className="mt-2 text-xs" aria-live="polite"><strong>{current.label} · {current.count} {current.count===1?'pedido':'pedidos'}</strong><span className="text-[var(--muted)]"> · {change===0?'Sem variação':(change>0?'+':'')+change} em relação ao dia anterior</span></p>
 </section>
}
export function OrderSequence({orders,onUpdated,onPrint,onDispatch,onDelete}:{orders:OrderRecord[];onUpdated:(order:OrderRecord)=>void;onPrint:(order:OrderRecord)=>void;onDispatch?:(order:OrderRecord)=>void;onDelete?:(orderId:string)=>Promise<void>}){
 const [editing,setEditing]=useState<OrderRecord|null>(null),[saved,setSaved]=useState<OrderRecord|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const [showChart,setShowChart]=useState(false)
 const chartId=useId()
 const [today,setToday]=useState(()=>businessDay(new Date()))
 useEffect(()=>{
  const refreshDay=()=>setToday(businessDay(new Date()))
  const timer=window.setInterval(refreshDay,15000)
  window.addEventListener('focus',refreshDay)
  return ()=>{window.clearInterval(timer);window.removeEventListener('focus',refreshDay)}
 },[])
 const groups=groupOrdersByDay(orders).map(group=>({...group,orders:group.orders.sort((a,b)=>{
  const terminal=(o:OrderRecord)=>['concluído','concluido','finalizado','entregue','recusado','cancelado'].includes(o.status||'')?1:0
  return terminal(a)-terminal(b)||a.ticketNumber-b.ticketNumber
 })}))
 const [actionId,setActionId]=useState('')
 const [actionError,setActionError]=useState('')
 const completed=(o:OrderRecord)=>['concluído','concluido','finalizado','entregue'].includes(o.status||'')
 const locked=(o:OrderRecord)=>!!o.closureId||['recusado','cancelado'].includes(o.status||'')
 const openEditor=(o:OrderRecord)=>{setError('');setSaved(null);setEditing(structuredClone(o));void pb.collection('orders').getOne<OrderRecord>(o.id).then(fresh=>{onUpdated(fresh);setEditing(current=>current?.id===fresh.id?structuredClone(fresh):current)}).catch(()=>{})}
 async function confirmOrder(o:OrderRecord){
  if(actionId||completed(o)||locked(o)||!window.confirm(`Confirmar a conclusão da comanda #${padTicket(o.ticketNumber)}?`))return
  setActionId(o.id);setActionError('')
  try{const confirmed=await pb.collection('orders').update<OrderRecord>(o.id,{status:'concluído'});onUpdated(confirmed)}catch(e:any){setActionError(e.message||'Não foi possível concluir o pedido.')}finally{setActionId('')}
 }
 async function removeOrder(o:OrderRecord){
  if(!onDelete||actionId||locked(o)||!window.confirm(`Excluir/cancelar a comanda #${padTicket(o.ticketNumber)}? Os ingredientes serão estornados pelo servidor.`))return
  setActionId(o.id);setActionError('');try{await onDelete(o.id)}catch(e:any){setActionError(e.message||'Não foi possível excluir o pedido.')}finally{setActionId('')}
 }
 const latest=editing&&orders.find(o=>o.id===editing.id)
 useEffect(()=>{if(!editing&&!saved)return;const close=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!busy){setEditing(null);setSaved(null)}};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close)},[editing,saved,busy])
 const subtotal=editing?.items.reduce((sum,i)=>sum+i.qty*i.price,0)||0
 const total=Math.max(0,subtotal-(editing?.discount||0)+(editing?.deliveryFee||0))
 async function save(){if(!editing||busy)return;setBusy(true);setError('');try{
  const order=await pb.send<OrderRecord>('/backend/v1/orders/edit',{body:{orderId:editing.id,expectedUpdated:editing.updated,lines:editing.items.map((i,index)=>({index,qty:i.qty,notes:i.notes||''})),payment:editing.payment}})
  onUpdated(order);setEditing(null);setSaved(order)
 }catch(e:any){setError(e.message||'Não foi possível salvar.')}finally{setBusy(false)}}
 return <section className="sc-card min-w-0" aria-label="Sequência de pedidos">
  <div className="flex items-center justify-between gap-2"><h3 className="sc-title text-base">Sequência de pedidos</h3><div className="flex shrink-0 items-center gap-2"><span className="text-xs text-[var(--muted)]">{orders.length}</span><button type="button" className="sc-icon-btn" aria-label="Gráfico semanal de pedidos" title="Gráfico semanal de pedidos" aria-expanded={showChart} aria-controls={showChart?chartId:undefined} onClick={()=>setShowChart(open=>!open)}><ChartNoAxesColumnIncreasing size={16} aria-hidden="true"/></button></div></div>
  {showChart&&<WeeklyOrderChart id={chartId} today={today} counts={new Map(groups.map(group=>[group.day,group.orders.length]))}/>}
 
  <p className="text-xs text-[var(--muted)] mb-3">Os pedidos de hoje ficam visíveis. Abra as datas anteriores para consultar o histórico.</p>
  {actionError&&<p role="alert" className="text-xs text-red-400">{actionError}</p>}
  {!orders.length&&<p className="sc-empty">A sequência aparecerá após o primeiro pedido.</p>}
  <div className="space-y-2">
   {orders.length>0 && !groups.some(group=>group.day===today) && <p className="text-xs text-[var(--muted)]">Nenhum pedido hoje.</p>}
   {groups.map(group=>{
    const isToday=group.day===today
    const date=group.day==='sem-data'?'Data não registrada':group.day.split('-').reverse().join('/')
    const content=<div className={`space-y-1.5 px-2 pb-2 ${isToday?'':'max-h-[55dvh] overflow-y-auto'}`}>{group.orders.map((o,index)=><div key={o.id} className="flex items-center gap-1 rounded-xl border border-[var(--line)] bg-[var(--surface-2)] hover:border-[var(--red)]"><button type="button" className="min-w-0 flex-1 text-left px-2 py-2" onClick={()=>openEditor(o)}>
   <div className="flex items-center gap-2 text-xs"><span className="rounded bg-[var(--surface)] px-2 py-1">{index+1}º</span><b>#{padTicket(o.ticketNumber)}</b><span title={customerOrderStatus(o)} className={'ml-auto h-2.5 w-2.5 rounded-full '+(completed(o)?'bg-emerald-400':locked(o)?'bg-red-400':o.motoboyId?'bg-purple-400':o.status==='em_preparo'?'bg-sky-400':'bg-amber-400')}><span className="sr-only">{customerOrderStatus(o)}</span></span></div>
   <p className="text-xs mt-1 break-words">{o.customerName||'Balcão'} · {o.items.map(i=>`${i.qty}× ${i.name}`).join(', ')}</p><p className="text-xs text-[var(--muted)] mt-1">{o.origin==='online'?'Online':'Balcão'} · {fmtBRL(o.total)}</p>
  </button><div className="flex max-w-[72px] shrink-0 flex-wrap justify-end gap-1 pr-2">
   <button type="button" aria-label={(completed(o)?'Pedido concluído ':'Confirmar pedido ')+padTicket(o.ticketNumber)} title={completed(o)?'Pedido concluído':'Confirmar conclusão do pedido'} className={'sc-icon-btn '+(completed(o)?'text-emerald-400':'text-zinc-400 hover:text-emerald-400')} disabled={!!actionId||completed(o)||locked(o)} onClick={()=>void confirmOrder(o)}><CheckCircle2 size={16}/></button>
   <button type="button" aria-label={'Editar pedido '+padTicket(o.ticketNumber)} title="Editar pedido" className="sc-icon-btn text-zinc-300" disabled={!!actionId} onClick={()=>openEditor(o)}><Pencil size={16}/></button>
   {onDelete&&<button type="button" aria-label={'Excluir pedido '+padTicket(o.ticketNumber)} title="Excluir/cancelar pedido" className="sc-icon-btn text-red-400" disabled={!!actionId||locked(o)} onClick={()=>void removeOrder(o)}><Trash2 size={16}/></button>}
   {o.deliveryType==='entrega'&&onDispatch&&<button type="button" aria-label={'Opções de despacho da comanda '+padTicket(o.ticketNumber)} title="Opções de despacho" className="sc-icon-btn text-purple-300" disabled={!!actionId||locked(o)} onClick={()=>onDispatch(o)}><Bike size={18}/></button>}
  </div></div>)}</div>
    const frame="rounded-xl border border-[var(--line)] bg-[var(--surface-2)]"
    const header="flex flex-wrap items-center gap-2 px-3 py-2 text-xs font-semibold"
    const count=<span className="ml-auto text-[var(--muted)]">{group.orders.length} pedido(s)</span>
    return isToday ? <section key={group.day} className={frame} aria-label="Pedidos de hoje">
     <h4 className={header}>Hoje · {date}{count}</h4>{content}
    </section> : <details key={group.day} className={frame}>
     <summary className={header+' cursor-pointer'}><ChevronDown size={14} aria-hidden="true"/><span>{date}</span>{count}</summary>{content}
    </details>
   })}
  </div>
  {(editing||saved)&&<div className="sc-modal-backdrop" role="presentation"><section role="dialog" aria-modal="true" aria-label={editing?'Editar pedido':'Comanda atualizada'} className="sc-modal w-full" style={{maxWidth:620,maxHeight:'90dvh',overflowY:'auto'}}>
  <div className="sc-modal-header"><h3 className="sc-modal-title">{editing?`Pedido #${padTicket(editing.ticketNumber)}`:'Pedido atualizado'}</h3><button type="button" aria-label="Fechar edição" className="sc-icon-btn" disabled={busy} onClick={()=>{setEditing(null);setSaved(null)}}><X size={16}/></button></div>
  {saved?<div className="space-y-4"><p className="text-sm">Alteração salva. Recomendamos imprimir uma nova comanda para a equipe trabalhar com o pedido atualizado.</p><button className="sc-btn-primary w-full" onClick={()=>onPrint(saved)}><Printer size={15}/> Imprimir nova comanda</button><button className="sc-btn-ghost w-full" onClick={()=>setSaved(null)}>Agora não</button></div>:editing&&<div className="space-y-3">
  <p className="text-xs text-[var(--muted)]">{editing.customerName||'Balcão'} · {customerOrderStatus(editing)} · {editing.origin==='online'?'Online':'Balcão'}</p>
  {(editing.closureId||['recusado','cancelado'].includes(editing.status||''))?<p className="text-sm rounded-lg border border-amber-700 p-3">Pedido fechado ou cancelado: disponível para consulta e reimpressão. Ajustes financeiros de períodos fechados devem ser registrados separadamente.</p>:<p className="text-xs text-[var(--muted)]">Ajuste quantidades e observações. Quantidade zero remove o item. Os ingredientes consumidos e o total serão recalculados no servidor.</p>}
  {editing.items.map((item,index)=><div className="rounded-lg border border-[var(--line)] p-3 space-y-2" key={index}><p className="text-sm font-bold">{item.name}</p><div className="flex items-center gap-3"><button type="button" className="sc-icon-btn" aria-label={`Diminuir ${item.name}`} onClick={()=>setEditing(o=>o&&({...o,items:o.items.map((i,n)=>n===index?{...i,qty:Math.max(0,i.qty-1)}:i)}))}><Minus size={13}/></button><span>{item.qty}</span><button type="button" className="sc-icon-btn" aria-label={`Aumentar ${item.name}`} onClick={()=>setEditing(o=>o&&({...o,items:o.items.map((i,n)=>n===index?{...i,qty:Math.min(99,i.qty+1)}:i)}))}><Plus size={13}/></button><span className="ml-auto text-xs">{fmtBRL(item.price*item.qty)}</span></div><label className="block text-xs">Observação<input className="sc-input mt-1 w-full" maxLength={500} value={item.notes||''} onChange={e=>setEditing(o=>o&&({...o,items:o.items.map((i,n)=>n===index?{...i,notes:e.target.value}:i)}))}/></label></div>)}
  <label className="block text-xs">Pagamento<select className="sc-input mt-1 w-full" value={editing.payment} onChange={e=>setEditing({...editing,payment:e.target.value as OrderRecord['payment']})}>{PAYMENTS.map(p=><option key={p}>{p}</option>)}</select></label>
  <p className="text-sm font-bold">Total atualizado: {fmtBRL(total)}</p>
  {latest?.updated!==editing.updated&&<p className="text-xs text-amber-300">Este pedido mudou em outro terminal. Feche e abra novamente antes de salvar.</p>}
  {error&&<p role="alert" className="text-sm text-red-400">{error}</p>}
  <div className="flex flex-wrap gap-2"><button className="sc-btn-ghost" type="button" onClick={()=>onPrint(latest||editing)}><Printer size={14}/> Imprimir comanda atual</button><button type="button" className="sc-btn-primary" disabled={busy||!!editing.closureId||['recusado','cancelado'].includes(editing.status||'')||latest?.updated!==editing.updated||!editing.items.some(i=>i.qty>0)} onClick={()=>void save()}>{busy?'Salvando…':'Confirmar alteração'}</button></div>
  </div>}
  </section></div>}
 </section>
}


