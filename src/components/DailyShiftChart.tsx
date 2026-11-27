import {DEFAULT_SHIFT_SCHEDULE,periodForDay,periodLabel,type ShiftSchedule} from '@/lib/shiftPeriod'
import {useEffect,useMemo,useState,type ReactNode} from 'react'
import {BarChart3,ChevronDown,History} from 'lucide-react'
import type {OrderRecord} from '@/types/loyolas'
import {fmtBRL} from '@/lib/seeds'
import {operatingShift,summarizeShift,type ShiftArchive} from '@/lib/operatingShift'
import pb from '@/lib/pocketbase/client'
import ShiftChartPlot from './ShiftChartPlot'
import {budgetResult,shiftBudgetTotals,type ShiftBudget} from '@/lib/shiftBudget'
import '@/styles/daily-shift.css'

type Props={orders:OrderRecord[];available:boolean;updated?:string|null;now:Date;demo?:boolean;budget?:ShiftBudget|null;budgetLoading?:boolean;onBudget?:()=>void;schedule?:ShiftSchedule;periodEditor?:ReactNode}
const dayLabel=(day:string)=>new Date(day+'T12:00:00Z').toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'})
export default function DailyShiftChart({orders,available,updated,now,demo=false,budget=null,budgetLoading=false,onBudget,schedule=DEFAULT_SHIFT_SCHEDULE,periodEditor}:Props){
 const window=operatingShift(now,schedule),[metric,setMetric]=useState('plannedResult'),[archives,setArchives]=useState<ShiftArchive[]>([]),[error,setError]=useState(''),[loading,setLoading]=useState(false),[selected,setSelected]=useState(''),[limit,setLimit]=useState(15)
 useEffect(()=>{if(!available||demo){setArchives([]);return}let current=true;setLoading(true)
  void pb.send<ShiftArchive[]>('/backend/v1/control/shift-history',{body:{p_limit:limit}}).then(rows=>{if(current){setArchives(rows);setError('')}}).catch(e=>{if(current)setError(e.message||'Histórico indisponível.')}).finally(()=>{if(current)setLoading(false)})
  return()=>{current=false}
 },[available,updated,limit,demo])
 const archived=archives.find(a=>a.day===selected)
 const currentPeriod=periodForDay(window.day,schedule),displayPeriod=archived?.payload.period||periodForDay(archived?.day||window.day,schedule)
 const summary=useMemo(()=>summarizeShift(archived?.payload.orders||orders,archived?.day||window.day,archived?Infinity:now.getTime(),displayPeriod),[orders,archived,window.day,now,displayPeriod.startTime,displayPeriod.endTime])
 const selectedBudget=archived?archived.payload.budget||null:budget?.day===window.day?budget:null
 const budgetTotals=selectedBudget?shiftBudgetTotals(selectedBudget.data):null
 const monetary=metric==='revenue'?summary.revenue:metric==='contribution'?summary.contribution:selectedBudget?budgetResult(summary.revenue,selectedBudget.data):null,color=monetary===null?'var(--muted)':monetary<0?'#ef646d':'#32be8a'
 const target=metric==='plannedResult'?budgetTotals?.expectedProfit??null:metric==='revenue'?budgetTotals?.revenueGoal??null:null
 const moneyLabel=metric==='revenue'?'Faturamento acumulado':metric==='contribution'?'Contribuição acumulada':'Resultado sobre gastos previstos'
 const enabled=available&&(Boolean(archived)||window.active)
 const points=summary.points.map(p=>({...p,...(!enabled?{counter:0,online:0,revenue:null,contribution:null}:{}),plannedResult:enabled&&selectedBudget&&p.revenue!==null?budgetResult(p.revenue,selectedBudget.data):null}))
 return <section className="cp-box cp-daily-shift" aria-label="Pedidos do turno">
  <div className="cp-box-head"><div><h2><BarChart3 size={20}/>Pedidos e faturamento do turno</h2><p className="cp-note">{dayLabel(archived?.day||window.day)} · {periodLabel(displayPeriod)} · Brasília</p></div><span className={'shift-phase '+(!archived&&window.active?'live':'')}>{archived?'Turno arquivado':window.active?'Em andamento':'Aguardando '+currentPeriod.startTime}</span></div>
  {periodEditor}
  <div className="shift-metrics"><div><span className="shift-key counter"/>Balcão<strong>{available?enabled?summary.counter:0:'—'}</strong></div><div><span className="shift-key online"/>Online<strong>{available?enabled?summary.online:0:'—'}</strong></div><div className="shift-money"><label htmlFor="shift-metric">Terceira métrica</label><select id="shift-metric" value={metric} onChange={e=>setMetric(e.target.value)}><option value="plannedResult">Resultado sobre gastos previstos</option><option value="revenue">Faturamento concluído</option><option value="contribution">Contribuição após custos variáveis</option></select><strong style={{color}}>{!available?'Indisponível':!enabled?'Turno ainda não iniciado':monetary===null?metric==='plannedResult'?'Informe o planejamento':'Custos incompletos':fmtBRL(monetary)}</strong></div></div>
  {budgetTotals&&<div className="shift-budget-progress"><span>Gastos previstos <strong>{fmtBRL(budgetTotals.total)}</strong></span><span>Lucro esperado <strong>{budgetTotals.expectedProfit===null?'Não informado':fmtBRL(budgetTotals.expectedProfit)}</strong></span><span>Meta de faturamento <strong>{budgetTotals.revenueGoal===null?'Não informada':fmtBRL(budgetTotals.revenueGoal)}</strong></span>{budgetTotals.revenueGoal!==null&&available&&<span>{enabled&&summary.revenue>=budgetTotals.revenueGoal?'Meta alcançada':'Falta faturar'}<strong>{fmtBRL(Math.max(0,budgetTotals.revenueGoal-(enabled?summary.revenue:0)))}</strong></span>}</div>}
  {!selectedBudget&&metric==='plannedResult'&&<p className="cp-note">{archived?'Este registro não contém planejamento financeiro.':budgetLoading?'Consultando o planejamento do turno…':<>Preencha os gastos previstos para incluir o orçamento no gráfico. <button type="button" className="cp-text-link" onClick={onBudget}>Abrir planejamento</button></>}</p>}
  {!available?<p className="cp-note" role="status">Fonte de pedidos indisponível. Não é possível interpretar os valores.</p>:<>
   <ShiftChartPlot points={points} metric={metric} color={color} moneyLabel={moneyLabel} target={target} targetLabel={metric==='plannedResult'?'Lucro esperado':'Meta de faturamento'} description={`Pedidos por hora: ${enabled?summary.counter:0} balcão, ${enabled?summary.online:0} online. ${moneyLabel} ${enabled&&monetary!==null?fmtBRL(monetary):'não apurado'}.`}/>
   <p className="cp-note">Roxo: balcão. Azul: online. Pedidos por hora, sem testes e cancelamentos. Verde/vermelho: valor financeiro acumulado. {summary.unknown>0?`${summary.unknown} pedidos sem canal identificado ficam fora da contagem por canal. `:''}{metric==='plannedResult'?`Faturamento concluído menos todos os gastos previstos informados para o turno. ${budgetTotals&&!budgetTotals.complete?'Planejamento parcial. ':''}É uma estimativa sobre o orçamento, não lucro líquido apurado. Não deduz custos históricos novamente.`:metric==='contribution'?`${summary.complete}/${summary.completed} vendas com custo histórico completo. Não inclui despesas fixas nem tributos não registrados.`:'Faturamento é receita, não lucro.'}</p>
   {!window.active&&!archived&&<p className="cp-note">O próximo turno começa às {currentPeriod.startTime} de {dayLabel(window.day)}. O encerramento está definido para {currentPeriod.endTime}. Consulte o período encerrado abaixo.</p>}
  </>}
  <details className="shift-history"><summary><History size={17}/><span>Histórico diário</span><small>{demo?'Prévia sem registros reais':archives.length?`${archives.length} turnos carregados`:'Turnos encerrados'}</small><ChevronDown size={16}/></summary><div>
   <p className="cp-note">Registro automático no servidor, mesmo com a tela fechada. Não encerra o caixa financeiro nem apaga pedidos. Posição capturada no encerramento; alterações posteriores permanecem no Gestor.</p>
   {loading&&<p role="status" className="cp-note">Consultando histórico…</p>}{error&&<p role="alert" className="cp-warning">Não foi possível consultar o histórico: {error}</p>}
   {selected&&<button className="cp-action" onClick={()=>setSelected('')}>Voltar ao turno atual</button>}
   {!loading&&!archives.length&&!error&&<p className="cp-note">{demo?'Os registros reais aparecem apenas no painel autenticado.':'Nenhum turno arquivado disponível.'}</p>}
   {archives.map(a=>{const s=summarizeShift(a.payload.orders,a.day,Infinity,a.payload.period||periodForDay(a.day,schedule));return <button key={a.day} className="shift-history-row" aria-pressed={selected===a.day} onClick={()=>setSelected(a.day)}><span><strong>{dayLabel(a.day)}</strong><small>{a.mode==='reconstructed'?'Reconstituído do histórico disponível':'Arquivado automaticamente'} · captura {new Date(a.captured_at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})}</small></span><span>{s.counter} balcão · {s.online} online<strong>{fmtBRL(s.revenue)}</strong></span></button>})}
   {archives.length>=limit&&<button className="cp-action" disabled={loading||limit>=120} onClick={()=>setLimit(v=>Math.min(120,v+15))}>Carregar mais turnos</button>}
  </div></details>
 </section>
}
