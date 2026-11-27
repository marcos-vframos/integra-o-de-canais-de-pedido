import {useShiftSchedule} from '@/hooks/useShiftSchedule'
import ShiftPeriodEditor from './ShiftPeriodEditor'
import {periodForDay,periodLabel} from '@/lib/shiftPeriod'
import {useEffect,useMemo,useState} from 'react'
import {Link} from 'react-router-dom'
import DailyShiftChart from './DailyShiftChart'
import DailyShiftBudget from './DailyShiftBudget'
import {useShiftBudget} from '@/hooks/useShiftBudget'
import {shiftBudgetTotals} from '@/lib/shiftBudget'
import {operatingShift,summarizeShift} from '@/lib/operatingShift'
import {Store,BarChart3,Wallet,Users,Clock,Package,Truck,TriangleAlert,CheckCircle2} from 'lucide-react'
import type {ControlSnapshot,ControlSource} from '@/hooks/useControlData'
import {cashMovementSeries,overviewCustomers} from '@/lib/controlOverview'
import {controlSummary} from '@/lib/controlPanel'
import {ownerInsights} from '@/lib/ownerInsights'
import {fmtBRL} from '@/lib/seeds'
type Attention={key:string;title:string;reason:string;value?:number;target:string}
type Props={data:ControlSnapshot;sources:ControlSource[];period:string;today:string;go:(area:string)=>void;alerts:Attention[];locked?:boolean;demo?:boolean;previewNow?:Date}
export default function ControlOverview({data,sources,period,today,go,alerts,locked=false,demo=false,previewNow}:Props){
 const [clock,setClock]=useState(()=>new Date())
 useEffect(()=>{const timer=setInterval(()=>setClock(new Date()),1000);return()=>clearInterval(timer)},[])
 const now=previewNow||clock,scheduleEnabled=!locked&&(demo||sources.some(s=>Boolean(s.updated))),scheduleState=useShiftSchedule(scheduleEnabled,demo,now),schedule=scheduleState.schedule,window=operatingShift(now,schedule),currentPeriod=periodForDay(window.day,schedule),shift=useMemo(()=>summarizeShift(data.orders,window.day,now.getTime(),currentPeriod),[data.orders,window.day,now,currentPeriod.startTime,currentPeriod.endTime])
 const scheduleReady=!scheduleState.loading&&!scheduleState.error
 const [budgetOpen,setBudgetOpen]=useState(false),budgetEnabled=scheduleEnabled&&scheduleReady,budget=useShiftBudget(window.day,budgetEnabled,demo)
 const budgetTotals=budget.plan&&!budget.error?shiftBudgetTotals(budget.plan.data):null
 const ok=(table:string)=>!locked&&sources.some(s=>s.table===table&&s.updated&&!s.error)
 const insights=useMemo(()=>ownerInsights(data.orders,period,today),[data.orders,period,today])
 const summary=controlSummary(insights.sales,data.control_records,today)
 const customers=useMemo(()=>overviewCustomers(data.orders,period,today),[data.orders,period,today])
 const series=useMemo(()=>cashMovementSeries(data.control_records,period,today),[data.control_records,period,today])
 const received=series.reduce((s,p)=>s+Math.round(p.incoming*100),0)/100,outgoing=series.reduce((s,p)=>s+Math.round(p.outgoing*100),0)/100
 const ready=!locked&&sources.length>0&&sources.every(s=>s.updated&&!s.error)
 const oldest=sources.filter(s=>s.updated).map(s=>s.updated!).sort()[0]
 const val=(available:boolean,value:number|null)=>available&&value!==null?fmtBRL(value):'Não apurado'
 const cards=[
  {label:'Pedidos balcão',icon:Store,value:ok('orders')&&scheduleReady?String(window.active?shift.counter:0):'—',note:'Pedidos do turno · '+periodLabel(currentPeriod),target:'operation',href:'/gestao?tab=pedido'},
  {label:'Pedidos online',icon:Package,value:ok('orders')&&scheduleReady?String(window.active?shift.online:0):'—',note:'Pedidos do turno · '+periodLabel(currentPeriod),target:'operation',href:'/gestao?tab=online'},
  {label:'Caixa',icon:Wallet,value:val(ok('control_records')&&summary.cashConfigured,summary.cash),note:summary.cashConfigured?'Saldo registrado · abrir fluxo de caixa':'Configurar saldo e conferir recebimentos',target:'cash'},
  {label:'Planejamento do dia',icon:Wallet,value:budget.error?'Indisponível':budget.loading?'Consultando…':budgetTotals?fmtBRL(budgetTotals.total):'Informar gastos',note:budgetTotals?.expectedProfit!=null?`Gastos previstos · meta de lucro ${fmtBRL(budgetTotals.expectedProfit)}`:'Equipe, insumos e lucro esperado',target:'budget'}
 ]
 return <div className="cp-overview">
  <div className="cp-overview-status"><span className={'cp-sync '+(ready?'ready':'')}>{locked?'ACESSO PRIVADO':ready?'FONTES CONSULTADAS':'VERIFICAR FONTES'}</span><span>{oldest&&!locked?'Última conferência: '+new Date(oldest).toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'}):'Dados da mesma empresa do Gestor'}</span></div>
  <div className="cp-stats">{cards.map(c=>{const content=<><span className="cp-stat-icon wine"><c.icon size={21}/></span><div><span>{c.label}</span><strong>{c.value}</strong><small>{c.note}</small></div></>;return c.href&&!demo?<Link key={c.label} className="cp-stat" to={c.href}>{content}</Link>:<button key={c.label} type="button" className="cp-stat" aria-expanded={c.target==='budget'?budgetOpen:undefined} aria-controls={c.target==='budget'?'daily-budget-editor':undefined} onClick={()=>c.target==='budget'?setBudgetOpen(v=>!v):go(c.target)}>{content}</button>})}</div>
  <DailyShiftBudget day={window.day} periodLabel={periodLabel(currentPeriod)} plan={budget.plan} open={budgetOpen} onClose={()=>setBudgetOpen(false)} loading={budget.loading} error={budget.error} onReload={()=>void budget.reload()} onSave={budget.save} demo={demo} disabled={!budgetEnabled}/>
  <DailyShiftChart orders={data.orders} available={ok('orders')&&scheduleReady} schedule={schedule} periodEditor={<ShiftPeriodEditor schedule={schedule} now={now} loading={scheduleState.loading} error={scheduleState.error} onReload={()=>void scheduleState.reload()} onSave={scheduleState.save} demo={demo}/>} updated={sources.find(s=>s.table==='orders')?.updated} now={now} demo={demo} budget={budget.error?null:budget.plan} budgetLoading={budget.loading} onBudget={()=>setBudgetOpen(true)}/>
  <div className="cp-pair">
   <section className="cp-box"><div className="cp-box-head"><h2><Package size={18}/>Operação agora</h2><button className="cp-text-link" onClick={()=>go('operation')}>Abrir fila atual</button></div><p className="cp-note">Todos os pedidos em aberto, independentemente do período financeiro.</p><div className="cp-operation-grid">{[['pending','Aguardando',Clock],['preparing','Em preparo',Package],['ready','Prontos',CheckCircle2],['dispatch','Em entrega',Truck]].map(([id,label,Icon])=>{const Symbol=Icon as typeof Clock;return <button key={String(id)} className="cp-mini" onClick={()=>go('operation')}><Symbol size={20}/><span>{String(label)}<strong>{ok('orders')?insights.stages[String(id)]:'—'}</strong></span></button>})}</div><p className="cp-note">{ok('orders')?`${insights.unassigned} entregas abertas sem entregador. Tempo médio exige marcos operacionais registrados.`:'Fonte de pedidos indisponível.'}</p><button className="cp-client-row" onClick={()=>go('stock')}>Conferir estoque mínimo<strong>{ok('inventory')?data.inventory.filter(i=>i.qty<i.min).length:'—'}</strong></button></section>
   <section className="cp-box"><div className="cp-box-head"><h2><Wallet size={18}/>Caixa e fechamento</h2><button className="cp-text-link" onClick={()=>go('closing')}>Revisar fechamento</button></div><div className="cp-money-list"><button onClick={()=>go('cash')}><span>Recebido no período<strong>{val(ok('control_records'),received)}</strong></span></button><button onClick={()=>go('expenses')}><span>Saídas confirmadas no período<strong>{val(ok('control_records'),outgoing)}</strong></span></button><button onClick={()=>go('cash')}><span>Posição prevista em 15 dias<strong>{val(ok('control_records')&&summary.cashConfigured,summary.forecast(15))}</strong></span></button></div><p className="cp-note">Vendas, recebimentos e saldo têm bases diferentes. Liquidações são confirmações registradas, sem conexão bancária.</p></section>
  </div>
  <div className="cp-pair">
   <section className="cp-box"><div className="cp-box-head"><h2><BarChart3 size={18}/>Produtos vendidos</h2><button className="cp-text-link" onClick={()=>go('sales')}>Conferir composição</button></div>{insights.products.length&&ok('orders')?<table className="cp-table"><thead><tr><th>Produto</th><th>Unidades</th><th>Receita dos itens</th></tr></thead><tbody>{insights.products.slice(0,5).map(p=><tr key={p.id}><td data-label="Produto">{p.name}</td><td data-label="Unidades">{p.qty}</td><td data-label="Receita">{fmtBRL(p.revenue)}</td></tr>)}</tbody></table>:<p className="cp-note">Sem vendas concluídas disponíveis neste período.</p>}<p className="cp-note">Ranking por receita. Rentabilidade depende de custos completos.</p></section>
   <section className="cp-box"><div className="cp-box-head"><h2><Users size={18}/>Clientes e cobertura</h2><button className="cp-text-link" onClick={()=>go('journey')}>Ver compradores</button></div><div className="cp-journey"><button onClick={()=>go('journey')}><span>Primeira compra observada</span><strong>{ok('orders')?customers.first:'—'}</strong></button><button onClick={()=>go('journey')}><span>Recompra observada</span><strong>{ok('orders')?customers.repeat:'—'}</strong></button><button onClick={()=>go('journey')}><span>Compradores identificados</span><strong>{ok('orders')?customers.identified:'—'}</strong></button></div><p className="cp-note">Só vendas concluídas. Identificação por telefone normalizado; não comprova a primeira compra fora do histórico disponível.</p><button className="cp-client-row" onClick={()=>go('sources')}>Pedidos de teste excluídos<strong>{ok('orders')?insights.tests:'—'}</strong></button><button className="cp-client-row" onClick={()=>go('sales')}>Totais divergentes no período<strong>{ok('orders')?insights.divergent:'—'}</strong></button></section>
  </div>
 </div>
}
