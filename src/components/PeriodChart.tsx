import {useMemo,useState} from 'react'
import {ResponsiveContainer,LineChart,Line,XAxis,YAxis,CartesianGrid,Tooltip,Brush} from 'recharts'
import type {ClosureRecord} from '@/types/loyolas'
import {summarySeries,type ReportPeriod} from '@/lib/orderHistory'
import {fmtBRL} from '@/lib/seeds'
export function PeriodChart({records,type}:{records:ClosureRecord[];type:ReportPeriod}){
 const data=useMemo(()=>summarySeries(records,type),[records,type])
 const [shown,setShown]=useState(['total','balcao','online'])
 const series=[['total','Total líquido','#d9bc83'],['balcao','Balcão','#b5b9c2'],['online','Online','#e35f77']]
 return <section aria-label="Gráfico interativo do período" className="rounded-xl border border-[var(--line)] p-3 space-y-3 min-w-0">
 <div className="flex flex-wrap gap-2">{series.map(([key,label,color])=><button key={key} type="button" className="sc-btn-small" aria-pressed={shown.includes(key)} style={{opacity:shown.includes(key)?1:.45,borderColor:color}} onClick={()=>setShown(s=>s.includes(key)?s.filter(k=>k!==key):[...s,key])}>{label}</button>)}</div>
 <p className="text-xs text-[var(--muted)]">Toque ou passe o cursor para ver valores. Use os botões para comparar os canais{data.length>12?' e arraste a seleção abaixo para ampliar':''}.</p>
 <div style={{height:260,width:'100%',minWidth:0}}><ResponsiveContainer><LineChart data={data} margin={{top:10,right:15,left:5,bottom:5}}><CartesianGrid stroke="var(--line)" strokeDasharray="3 3"/><XAxis dataKey="label" tick={{fill:'var(--muted)',fontSize:10}} tickFormatter={v=>type==='day'?v:String(v).slice(5).split('-').reverse().join('/')}/><YAxis width={64} tick={{fill:'var(--muted)',fontSize:10}} tickFormatter={v=>`R$ ${v}`}/><Tooltip contentStyle={{background:'var(--surface)',border:'1px solid var(--line)',borderRadius:10,color:'var(--silver)'}} formatter={(v)=>fmtBRL(Number(v))}/>{series.filter(([k])=>shown.includes(k)).map(([key,label,color])=><Line key={key} type="monotone" dataKey={key} name={label} stroke={color} strokeWidth={2} dot={data.length<32} connectNulls isAnimationActive={false}/>)}{data.length>12&&<Brush dataKey="label" height={24} stroke="#b5b9c2"/>}</LineChart></ResponsiveContainer></div>
 {data.length===0&&<p className="sc-empty">Nenhum movimento neste período.</p>}
 </section>
}
