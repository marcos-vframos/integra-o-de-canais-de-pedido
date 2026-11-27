import {useEffect,useRef,useState} from 'react'
import {Area,Bar,CartesianGrid,ComposedChart,Line,ReferenceLine,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts'
import {AreaChart,BarChart3,Layers,LineChart,TrendingUp} from 'lucide-react'
import {fmtBRL} from '@/lib/seeds'
import type {ShiftPoint} from '@/lib/operatingShift'

const models=[['combined','Combinado',BarChart3],['lines','Linhas',LineChart],['areas','Áreas',AreaChart],['stacked','Empilhado',Layers],['steps','Degraus',TrendingUp]] as const
type Model=typeof models[number][0]
type Point=ShiftPoint&{plannedResult:number|null}
type Props={points:Point[];metric:string;color:string;moneyLabel:string;target:number|null;targetLabel:string;description:string}
export default function ShiftChartPlot({points,metric,color,moneyLabel,target,targetLabel,description}:Props){
 const [model,setModel]=useState<Model>(()=>{try{const saved=localStorage.getItem('loyola-owner-chart-v1');return models.some(([key])=>key===saved)?saved as Model:'combined'}catch{return 'combined'}}),[previous,setPrevious]=useState<Model|null>(null),[reduced,setReduced]=useState(()=>typeof window!=='undefined'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches),timer=useRef<ReturnType<typeof setTimeout>|null>(null)
 useEffect(()=>{const media=window.matchMedia('(prefers-reduced-motion: reduce)'),change=()=>setReduced(media.matches);media.addEventListener('change',change);return()=>{media.removeEventListener('change',change);if(timer.current)clearTimeout(timer.current)}},[])
 function select(next:Model){if(next===model)return;if(timer.current)clearTimeout(timer.current);setPrevious(reduced?null:model);setModel(next);try{localStorage.setItem('loyola-owner-chart-v1',next)}catch{};timer.current=setTimeout(()=>setPrevious(null),320)}
 const plot=(kind:Model)=><ResponsiveContainer width="100%" height="100%"><ComposedChart data={points} margin={{top:22,right:8,left:0,bottom:8}} accessibilityLayer={kind===model}>
  <CartesianGrid stroke="var(--line)" vertical={false}/><XAxis dataKey="hour" stroke="var(--muted)" tickLine={false} axisLine={false} tick={{fontSize:13}} minTickGap={12}/>
  <YAxis yAxisId="orders" allowDecimals={false} width={34} stroke="var(--muted)" tick={{fontSize:12}}/>
  <YAxis yAxisId="money" orientation="right" width={64} stroke="var(--muted)" tick={{fontSize:12}} tickFormatter={v=>Number(v).toLocaleString('pt-BR',{notation:'compact'})}/>
  <Tooltip contentStyle={{background:'var(--surface)',color:'var(--text)',border:'1px solid var(--line)',borderRadius:10}} formatter={(value,name)=>[name==='Balcão'||name==='Online'?`${value} pedidos`:fmtBRL(Number(value)),name]}/>
  <ReferenceLine yAxisId="money" y={0} stroke="var(--muted)" strokeDasharray="3 3"/>
  {target!==null&&<ReferenceLine yAxisId="money" y={target} ifOverflow="extendDomain" stroke="#eab75a" strokeDasharray="6 5" label={{value:targetLabel,position:'insideTopLeft',fill:'#eab75a',fontSize:12}}/>}
  {(kind==='combined'||kind==='stacked')&&<><Bar yAxisId="orders" dataKey="counter" name="Balcão" fill="#b795f5" radius={[4,4,0,0]} maxBarSize={22} stackId={kind==='stacked'?'orders':undefined} isAnimationActive={false}/><Bar yAxisId="orders" dataKey="online" name="Online" fill="#57b7ef" radius={[4,4,0,0]} maxBarSize={22} stackId={kind==='stacked'?'orders':undefined} isAnimationActive={false}/></>}
  {kind==='areas'&&<><Area yAxisId="orders" type="monotone" dataKey="counter" name="Balcão" fill="#b795f5" fillOpacity={.2} stroke="#b795f5" strokeWidth={2} isAnimationActive={false}/><Area yAxisId="orders" type="monotone" dataKey="online" name="Online" fill="#57b7ef" fillOpacity={.2} stroke="#57b7ef" strokeWidth={2} isAnimationActive={false}/></>}
  {(kind==='lines'||kind==='steps')&&<><Line yAxisId="orders" type={kind==='steps'?'stepAfter':'monotone'} dataKey="counter" name="Balcão" stroke="#b795f5" strokeWidth={2} dot={false} isAnimationActive={false}/><Line yAxisId="orders" type={kind==='steps'?'stepAfter':'monotone'} dataKey="online" name="Online" stroke="#57b7ef" strokeWidth={2} dot={false} isAnimationActive={false}/></>}
  <Line yAxisId="money" type={kind==='steps'?'stepAfter':'monotone'} dataKey={metric} name={moneyLabel} stroke={color} strokeWidth={3} dot={false} connectNulls={false} isAnimationActive={false}/>
 </ComposedChart></ResponsiveContainer>
 return <><div className="shift-chart-models" role="group" aria-label="Tipo de gráfico">{models.map(([key,name,Icon])=><button key={key} type="button" aria-pressed={model===key} onClick={()=>select(key)}><Icon size={19} aria-hidden="true"/><span>{name}</span></button>)}</div><div className="shift-chart-stage" role="img" aria-label={`${models.find(([key])=>key===model)?.[1]}. ${description}`}>
  {previous&&<div className="shift-chart-layer exiting" aria-hidden="true">{plot(previous)}</div>}
  <div key={model} className={'shift-chart-layer'+(previous?' entering':'')}>{plot(model)}</div>
 </div><p className="shift-axis-note">Esquerda: pedidos por hora · Direita: reais acumulados {target!==null?'· Tracejado dourado: meta':''}</p></>
}
