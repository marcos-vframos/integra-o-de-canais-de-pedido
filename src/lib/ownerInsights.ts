import type {OrderRecord} from '@/types/loyolas'
import {completedSale,orderDetails,orderStage} from './orderFacts.ts'
import {controlDay,inControlPeriod} from './controlOverview.ts'
const cents=(value:unknown):number|null=>(typeof value==='number'||typeof value==='string')&&value!==''&&Number.isFinite(Number(value))&&Number(value)>=0?Math.round(Number(value)*100):null
const money=(v:number)=>v/100
export function apportion(total:number,weights:number[]){
 const sum=weights.reduce((a,b)=>a+b,0);if(!sum)return weights.map(()=>0)
 const parts=weights.map(w=>Math.floor(total*w/sum)),rank=weights.map((w,i)=>({i,f:total*w/sum-parts[i]})).sort((a,b)=>b.f-a.f||a.i-b.i)
 const remaining=total-parts.reduce((a,b)=>a+b,0)
 for(let n=0;n<remaining;n++)parts[rank[n%rank.length].i]++
 return parts
}
export function historicalEconomics(order:OrderRecord){
 const items=order.items||[],gross=items.map(i=>{const p=cents(i.price);return p!==null&&Number.isSafeInteger(i.qty)&&i.qty>0?p*i.qty:null})
 const subtotal=gross.every(v=>v!==null)?gross.reduce<number>((s,v)=>s+(v??0),0):null
 const discount=cents(order.discount??0),freight=cents(order.deliveryFee??0),recorded=cents(order.total)
 const valid=subtotal!==null&&discount!==null&&freight!==null&&recorded!==null&&discount<=subtotal&&recorded===subtotal-discount+freight&&items.length>0
 const e=orderDetails(order).analytics_economics||{},fee=cents(e.payment_fee),delivery=order.deliveryType==='entrega'?cents(e.delivery_cost):0
 const costs=items.map(i=>{const snapshot=(i as any).analytics_cost;return typeof snapshot?.basis==='string'&&snapshot.basis.trim()?cents(snapshot.unit_cost):null})
 const complete=valid&&fee!==null&&delivery!==null&&costs.every(c=>c!==null)
 const cost=complete?costs.reduce<number>((s,c,i)=>s+(c??0)*items[i].qty,0):null
 return {valid,complete,net:valid?money(subtotal!-discount!):null,freight:freight===null?null:money(freight),cost:cost===null?null:money(cost),contribution:complete?money(recorded!-cost!-fee!-delivery!):null}
}
export function ownerInsights(all:OrderRecord[],period:string,today:string){
 const observed=all.filter(o=>inControlPeriod(o.created,period,today)),sales=observed.filter(completedSale),economics=sales.map(historicalEconomics)
 const active=all.filter(o=>!['test','cancelled','completed'].includes(orderStage(o)))
 const complete=sales.length>0&&economics.every(x=>x.complete)
 const products=new Map<string,{id:string;name:string;qty:number;revenue:number}>()
 for(const order of sales){const weights=order.items.map(i=>Math.round(i.price*100)*i.qty),discount=apportion(Math.round((order.discount||0)*100),weights);order.items.forEach((item,i)=>{const id=item.itemId||item.name,row=products.get(id)||{id,name:item.name,qty:0,revenue:0};row.qty+=item.qty;row.revenue+=weights[i]-discount[i];products.set(id,row)})}
 const revenue=sales.reduce((s,o)=>s+Math.round(o.total*100),0)
 const byPayment=new Map<string,{payment:string;orders:number;amount:number}>()
 for(const o of sales){const key=o.payment||'Não informado',r=byPayment.get(key)||{payment:key,orders:0,amount:0};r.orders++;r.amount+=Math.round(o.total*100);byPayment.set(key,r)}
 return {sales,observed,active,revenue:money(revenue),ticket:sales.length?money(Math.round(revenue/sales.length)):null,
  tests:observed.filter(o=>orderStage(o)==='test').length,cancelled:observed.filter(o=>orderStage(o)==='cancelled').length,
  historicalComplete:economics.filter(x=>x.complete).length,divergent:economics.filter(x=>!x.valid).length,
  contribution:complete?Math.round(economics.reduce((s,x)=>s+Math.round(x.contribution!*100),0))/100:null,
  products:[...products.values()].sort((a,b)=>b.revenue-a.revenue).map(p=>({...p,revenue:money(p.revenue)})),
  payments:[...byPayment.values()].map(p=>({...p,amount:money(p.amount)})),
  unassigned:active.filter(o=>o.deliveryType==='entrega'&&!o.motoboyId).length,
  stages:Object.fromEntries(['pending','preparing','ready','dispatch'].map(stage=>[stage,active.filter(o=>orderStage(o)===stage).length])),
  oldest:active.filter(o=>controlDay(o.created)&&controlDay(o.created)<=today).sort((a,b)=>Date.parse(a.created!)-Date.parse(b.created!))[0]}
}
export function snapshotProductsCsv(orders:OrderRecord[],period:string,today:string){
 const r=ownerInsights(orders,period,today),rows=[['Produto','Unidades','Receita líquida dos itens (R$)'],...r.products.map(p=>[p.name,p.qty,p.revenue.toFixed(2)])]
 const cell=(v:unknown)=>'"'+String(typeof v==='string'&&/^\s*[=+@-]/.test(v)?"'"+v:v).replaceAll('"','""')+'"'
 return '\uFEFF'+rows.map(row=>row.map(cell).join(';')).join('\r\n')
}
