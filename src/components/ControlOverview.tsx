import {useMemo} from 'react'
import {Banknote,BarChart3,Wallet,Users,Clock,Package,Truck,TriangleAlert,Receipt,CheckCircle2} from 'lucide-react'
import type {ControlSnapshot,ControlSource} from '@/hooks/useControlData'
import {cashMovementSeries,overviewCustomers} from '@/lib/controlOverview'
import {controlSummary} from '@/lib/controlPanel'
import {ownerInsights} from '@/lib/ownerInsights'
import {fmtBRL} from '@/lib/seeds'
type Attention={key:string;title:string;reason:string;value?:number;target:string}
type Props={data:ControlSnapshot;sources:ControlSource[];period:string;today:string;go:(area:string)=>void;alerts:Attention[];locked?:boolean}
export default function ControlOverview({data,sources,period,today,go,alerts,locked=false}:Props){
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
  {label:'Vendas concluídas',icon:BarChart3,value:val(ok('orders'),insights.revenue),note:`${insights.sales.length} pedidos no período · inclui frete`,target:'sales'},
  {label:'Recebimentos confirmados',icon:Receipt,value:val(ok('control_records'),received),note:'Lançamentos liquidados no período',target:'cash'},
  {label:'Contribuição registrada',icon:Banknote,value:val(ok('orders'),insights.contribution),note:`Custo histórico completo em ${insights.historicalComplete}/${insights.sales.length} pedidos`,target:'profit'},
  {label:'Saldo de caixa registrado',icon:Wallet,value:val(ok('control_records')&&summary.cashConfigured,summary.cash),note:summary.cashConfigured?'Posição atual · saldo inicial e liquidações':'Informe o saldo inicial para começar',target:'cash'}
 ]
 const priorities=[...alerts].slice(0,4)
 return <div className="cp-overview">
  <div className="cp-overview-status"><span className={'cp-sync '+(ready?'ready':'')}>{locked?'ACESSO PRIVADO':ready?'FONTES CONSULTADAS':'VERIFICAR FONTES'}</span><span>{oldest&&!locked?'Última conferência: '+new Date(oldest).toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'}):'Dados da mesma empresa do Gestor'}</span></div>
  <div className="cp-stats">{cards.map(c=><button key={c.label} className="cp-stat" onClick={()=>go(c.target)}><span className="cp-stat-icon wine"><c.icon size={21}/></span><div><span>{c.label}</span><strong>{c.value}</strong><small>{c.note}</small></div></button>)}</div>
  <section className="cp-box cp-priorities"><div className="cp-box-head"><h2><TriangleAlert size={19}/>Precisa da sua decisão</h2><button className="cp-text-link" onClick={()=>go('attention')}>Ver ocorrências</button></div><div className="cp-priority-grid">{priorities.length?priorities.map(a=><button key={a.key} onClick={()=>go(a.target)}><TriangleAlert size={19}/><span><strong>{a.title}</strong><small>{a.reason}</small></span></button>):<p className="cp-note">{locked?'Entre para consultar sua operação.':ready?'Nenhuma ocorrência identificada nas fontes disponíveis.':'Aguarde a conferência das fontes para avaliar as ocorrências.'}</p>}</div></section>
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
