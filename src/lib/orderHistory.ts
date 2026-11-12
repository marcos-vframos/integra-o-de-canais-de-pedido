import type {ClosureRecord,OrderRecord} from '@/types/loyolas'
export type ReportPeriod='day'|'month'|'all'
export function businessDay(value?:string|Date){
 const date=value instanceof Date?value:new Date(value||'')
 if(!Number.isFinite(date.getTime()))return ''
 return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(date)
}
export function periodIncludes(value:string,type:ReportPeriod,date:string){const key=businessDay(value);return !!key&&(type==='all'||key.startsWith(date))}
export function reportRecords(closures:ClosureRecord[],orders:OrderRecord[]):ClosureRecord[]{
 // Closed sales appear exactly once through their immutable closure snapshot.
 return [...closures,...orders.filter(o=>!o.closureId&&!['recusado','cancelado'].includes((o.status||'').toLowerCase())).map(o=>({
  id:'open:'+o.id,closedAt:o.created||'',dateLabel:'Pedido ainda não fechado',grossTotal:Number(o.total)||0,discount:0,netTotal:Number(o.total)||0,ordersCount:1,
  byPayment:{[o.payment]:Number(o.total)||0},byOriginCount:{[o.origin||'balcao']:1},byOriginTotals:{[o.origin||'balcao']:Number(o.total)||0},
  productBreakdown:o.items.map(i=>({name:i.name,qty:i.qty,total:i.price*i.qty})),
 }))]
}
export function groupOrdersByDay(orders:OrderRecord[]){
 const groups=new Map<string,OrderRecord[]>()
 for(const order of [...orders].sort((a,b)=>(b.created||'').localeCompare(a.created||'')||b.ticketNumber-a.ticketNumber)){
  const day=businessDay(order.created)||'sem-data';groups.set(day,[...(groups.get(day)||[]),order])
 }
 return [...groups].sort(([a],[b])=>b.localeCompare(a)).map(([day,orders])=>({day,orders}))
}
export function summarySeries(records:ClosureRecord[],type:ReportPeriod){
 const data=new Map<string,{label:string;balcao:number;online:number;total:number;pedidos:number}>()
 for(const r of records){const date=new Date(r.closedAt);if(!Number.isFinite(date.getTime()))continue
  const label=type==='day'?new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',hourCycle:'h23'}).format(date)+':00':businessDay(date)
  const row=data.get(label)||{label,balcao:0,online:0,total:0,pedidos:0}
  row.balcao+=r.byOriginTotals?.balcao||0;row.online+=r.byOriginTotals?.online||0;row.total+=r.netTotal??r.grossTotal??0;row.pedidos+=r.ordersCount||0;data.set(label,row)
 }
 return [...data.values()].sort((a,b)=>a.label.localeCompare(b.label))
}
