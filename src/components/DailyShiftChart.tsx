import {useEffect,useMemo,useState} from 'react'
import {Bar,CartesianGrid,ComposedChart,Line,ReferenceLine,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts'
import {BarChart3,ChevronDown,History} from 'lucide-react'
import type {OrderRecord} from '@/types/loyolas'
import {fmtBRL} from '@/lib/seeds'
import {operatingShift,summarizeShift,type ShiftArchive} from '@/lib/operatingShift'
import pb from '@/lib/pocketbase/client'
import '@/styles/daily-shift.css'

type Props={orders:OrderRecord[];available:boolean;updated?:string|null;now:Date;demo?:boolean}
const dayLabel=(day:string)=>new Date(day+'T12:00:00Z').toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'})
export default function DailyShiftChart({orders,available,updated,now,demo=false}:Props){
 const window=operatingShift(now),[metric,setMetric]=useState('revenue'),[archives,setArchives]=useState<ShiftArchive[]>([]),[error,setError]=useState(''),[loading,setLoading]=useState(false),[selected,setSelected]=useState(''),[limit,setLimit]=useState(15)
 useEffect(()=>{if(!available||demo){setArchives([]);return}let current=true;setLoading(true)
  void pb.send<ShiftArchive[]>('/backend/v1/control/shift-history',{body:{p_limit:limit}}).then(rows=>{if(current){setArchives(rows);setError('')}}).catch(e=>{if(current)setError(e.message||'Histórico indisponível.')}).finally(()=>{if(current)setLoading(false)})
  return()=>{current=false}
 },[available,updated,limit,demo])
 const archived=archives.find(a=>a.day===selected)
 const summary=useMemo(()=>summarizeShift(archived?.payload.orders||orders,archived?.day||window.day,archived?Infinity:now.getTime()),[orders,archived,window.day,now])
 const monetary=metric==='revenue'?summary.revenue:summary.contribution,color=monetary===null?'var(--muted)':monetary<0?'#ef646d':'#32be8a'
 const enabled=available&&(Boolean(archived)||window.active)
 const points=enabled?summary.points:summary.points.map(p=>({...p,counter:0,online:0,revenue:0,contribution:null}))
 return <section className="cp-box cp-daily-shift" aria-label="Pedidos do turno">
  <div className="cp-box-head"><div><h2><BarChart3 size={20}/>Pedidos e faturamento do turno</h2><p className="cp-note">{dayLabel(archived?.day||window.day)} · 17h às 3h do dia seguinte · Brasília</p></div><span className={'shift-phase '+(!archived&&window.active?'live':'')}>{archived?'Turno arquivado':window.active?'Em andamento':'Aguardando 17h'}</span></div>
  <div className="shift-metrics"><div><span className="shift-key counter"/>Balcão<strong>{available?enabled?summary.counter:0:'—'}</strong></div><div><span className="shift-key online"/>Online<strong>{available?enabled?summary.online:0:'—'}</strong></div><div className="shift-money"><label htmlFor="shift-metric">Terceira métrica</label><select id="shift-metric" value={metric} onChange={e=>setMetric(e.target.value)}><option value="revenue">Faturamento concluído</option><option value="contribution">Contribuição após custos variáveis</option></select><strong style={{color}}>{!available?'Indisponível':!enabled?'R$ 0,00':monetary===null?'Custos incompletos':fmtBRL(monetary)}</strong></div></div>
  {!available?<p className="cp-note" role="status">Fonte de pedidos indisponível. Não é possível interpretar os valores.</p>:<>
   <div className="shift-chart" role="img" aria-label={`Pedidos por hora: ${enabled?summary.counter:0} balcão, ${enabled?summary.online:0} online. ${metric==='revenue'?'Faturamento acumulado':'Contribuição acumulada'} ${enabled&&monetary!==null?fmtBRL(monetary):'não apurada'}.`}>
    <ResponsiveContainer width="100%" height="100%"><ComposedChart data={points} margin={{top:12,right:4,left:0,bottom:8}} accessibilityLayer>
     <CartesianGrid stroke="var(--line)" vertical={false}/><XAxis dataKey="hour" stroke="var(--muted)" tickLine={false} axisLine={false} tick={{fontSize:13}} minTickGap={12}/>
     <YAxis yAxisId="orders" allowDecimals={false} width={34} stroke="var(--muted)" tick={{fontSize:12}}/>
     <YAxis yAxisId="money" orientation="right" width={64} stroke="var(--muted)" tick={{fontSize:12}} tickFormatter={v=>Number(v).toLocaleString('pt-BR',{notation:'compact'})}/>
     <Tooltip contentStyle={{background:'var(--surface)',color:'var(--text)',border:'1px solid var(--line)',borderRadius:10}} formatter={(value,name)=>[name==='Balcão'||name==='Online'?`${value} pedidos`:fmtBRL(Number(value)),name]}/>
     <ReferenceLine yAxisId="money" y={0} stroke="var(--muted)" strokeDasharray="3 3"/>
     <Bar yAxisId="orders" dataKey="counter" name="Balcão" fill="#b795f5" radius={[4,4,0,0]} maxBarSize={22}/><Bar yAxisId="orders" dataKey="online" name="Online" fill="#57b7ef" radius={[4,4,0,0]} maxBarSize={22}/>
     <Line yAxisId="money" type="monotone" dataKey={metric} name={metric==='revenue'?'Faturamento acumulado':'Contribuição acumulada'} stroke={color} strokeWidth={3} dot={false} connectNulls={false} isAnimationActive={false}/>
    </ComposedChart></ResponsiveContainer>
   </div>
   <p className="cp-note">Barras: pedidos recebidos por hora, sem testes e cancelamentos. Linha: valor acumulado das vendas concluídas. {summary.unknown>0?`${summary.unknown} pedidos sem canal identificado ficam fora das barras. `:''}{metric==='contribution'?`${summary.complete}/${summary.completed} vendas com custo histórico completo. Verde: contribuição positiva; vermelho: negativa. Não inclui despesas fixas nem tributos não registrados.`:'Faturamento é receita, não lucro. Para avaliar custos, altere a terceira métrica.'}</p>
   {!window.active&&!archived&&<p className="cp-note">O gráfico reiniciou às 3h. O próximo turno começa às 17h. Consulte o período encerrado abaixo.</p>}
  </>}
  <details className="shift-history"><summary><History size={17}/><span>Histórico diário</span><small>{demo?'Prévia sem registros reais':archives.length?`${archives.length} turnos carregados`:'Registros encerrados às 3h'}</small><ChevronDown size={16}/></summary><div>
   <p className="cp-note">Registro automático no servidor, mesmo com a tela fechada. Não encerra o caixa financeiro nem apaga pedidos. Posição capturada no encerramento; alterações posteriores permanecem no Gestor.</p>
   {loading&&<p role="status" className="cp-note">Consultando histórico…</p>}{error&&<p role="alert" className="cp-warning">Não foi possível consultar o histórico: {error}</p>}
   {selected&&<button className="cp-action" onClick={()=>setSelected('')}>Voltar ao turno atual</button>}
   {!loading&&!archives.length&&!error&&<p className="cp-note">{demo?'Os registros reais aparecem apenas no painel autenticado.':'Nenhum turno arquivado disponível.'}</p>}
   {archives.map(a=>{const s=summarizeShift(a.payload.orders,a.day);return <button key={a.day} className="shift-history-row" aria-pressed={selected===a.day} onClick={()=>setSelected(a.day)}><span><strong>{dayLabel(a.day)}</strong><small>{a.mode==='reconstructed'?'Reconstituído do histórico disponível':'Arquivado automaticamente'} · captura {new Date(a.captured_at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})}</small></span><span>{s.counter} balcão · {s.online} online<strong>{fmtBRL(s.revenue)}</strong></span></button>})}
   {archives.length>=limit&&<button className="cp-action" disabled={loading||limit>=120} onClick={()=>setLimit(v=>Math.min(120,v+15))}>Carregar mais turnos</button>}
  </div></details>
 </section>
}
