import {useMemo,useState} from 'react'
import {Link} from 'react-router-dom'
import ControlOverview from '@/components/ControlOverview'
import type {ControlSnapshot,ControlSource} from '@/hooks/useControlData'
import type {OrderRecord} from '@/types/loyolas'
import '@/styles/control-panel.css'
import '@/styles/daily-shift.css'

export default function DailyShiftPreview(){
 const [time,setTime]=useState('2026-11-27T23:00:00-03:00'),[scenario,setScenario]=useState('normal'),[area,setArea]=useState('')
 const data=useMemo(()=>{
  const orders:OrderRecord[]=Array.from({length:27},(_,i)=>({id:`demo-${i}`,ticketNumber:i+1,created:`2026-11-27T${String(17+Math.floor(i/5)).padStart(2,'0')}:${String(i%5*11).padStart(2,'0')}:00-03:00`,origin:i%3===0?'online':'balcao',status:i<24?'concluído':'em preparo',items:[{name:'Lanche demonstrativo',qty:1,price:28,analytics_cost:scenario==='missing'?undefined:{unit_cost:scenario==='negative'?35:9,basis:'demo'}} as OrderRecord['items'][number]],total:28,discount:0,deliveryFee:0,deliveryType:'retirada',payment:'Pix',paymentDetails:{analytics_economics:{payment_fee:1}}}))
  const snapshot:ControlSnapshot={orders,inventory:[{id:'demo-stock',name:'Pão de hambúrguer · exemplo',unit:'un',qty:8,min:20,group:'Ingrediente'}],menu:[],customers:[],seasonal_campaigns:[],operation_audit:[],control_records:[{id:'demo-opening',kind:'opening',data:{name:'Saldo demonstrativo',amount:250,date:'2026-11-27',status:'settled'},revision:1}]}
  return snapshot
 },[scenario])
 const sources:ControlSource[]=(Object.keys(data) as (keyof ControlSnapshot)[]).map(table=>({table,label:table,updated:'2026-11-28T02:00:00Z',error:''}))
 return <main className="sc-root cp-root cp-collapsed-workspace"><div className="cp-main"><div className="shift-preview-banner"><strong>Prévia de validação · dados fictícios</strong><p>Experimente os oito modelos de gráfico, o orçamento, os horários configuráveis e a virada do turno. Nenhuma ação desta tela altera a operação real.</p><Link className="cp-action" to="/painel-de-controle">Abrir painel real</Link></div><header className="cp-header"><div><h1>Seu turno, em uma visão</h1><p>Balcão, online, caixa e planejamento diário.</p></div></header><div className="shift-preview-controls" aria-label="Cenários de validação"><label>Horário de Brasília<select className="sc-input" aria-label="Horário de Brasília" value={time} onChange={e=>setTime(e.target.value)}><option value="2026-11-27T11:00:00-03:00">11h · antes da abertura</option><option value="2026-11-27T23:00:00-03:00">23h · turno aberto</option><option value="2026-11-28T02:59:59-03:00">2h59 · antes de encerrar</option><option value="2026-11-28T03:00:00-03:00">3h · gráfico reiniciado</option><option value="2026-11-28T17:00:00-03:00">17h · novo turno</option></select></label><label>Custos de exemplo<select className="sc-input" aria-label="Custos de exemplo" value={scenario} onChange={e=>setScenario(e.target.value)}><option value="normal">Contribuição positiva</option><option value="negative">Contribuição negativa</option><option value="missing">Custos incompletos</option></select></label></div>
  {area&&<section className="cp-box" role="status"><h2>{area==='stock'?'Itens para reposição':area==='cash'?'Caixa demonstrativo':'Pedidos demonstrativos'}</h2><p>{area==='stock'?'Pão de hambúrguer: 8 unidades disponíveis; mínimo de 20.':area==='cash'?'Saldo inicial de exemplo: R$ 250,00. No painel real, este card abre o fluxo de caixa.':'24 concluídos e 3 em preparo. No painel real, os cards abrem o canal correspondente no Gestor.'}</p><button className="cp-action" onClick={()=>setArea('')}>Fechar detalhe</button></section>}
  <ControlOverview data={data} sources={sources} period="today" today="2026-11-27" go={setArea} alerts={[]} demo previewNow={new Date(time)}/>
 </div></main>
}
