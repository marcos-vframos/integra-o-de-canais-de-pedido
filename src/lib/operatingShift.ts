import type {OrderRecord} from '../types/loyolas.ts'
import {eligibleOrder,completedSale} from './orderFacts.ts'
import {historicalEconomics} from './ownerInsights.ts'
import type {ShiftBudget} from './shiftBudget.ts'

export const SHIFT_ZONE='America/Sao_Paulo'
const localParts=(date:Date)=>Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:SHIFT_ZONE,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(date).map(p=>[p.type,p.value]))
export function addShiftDay(day:string,delta:number){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+delta);return d.toISOString().slice(0,10)}
export function shiftBounds(day:string){return {day,start:Date.parse(day+'T17:00:00-03:00'),end:Date.parse(addShiftDay(day,1)+'T03:00:00-03:00')}}
export function operatingShift(now=new Date()){
 const p=localParts(now),date=`${p.year}-${p.month}-${p.day}`,hour=Number(p.hour),day=hour<3?addShiftDay(date,-1):date
 return {...shiftBounds(day),active:hour>=17||hour<3}
}
export function orderShiftDay(value?:string){
 if(!value)return null
 const d=new Date(value);if(!Number.isFinite(d.getTime()))return null
 const p=localParts(d),hour=Number(p.hour),day=`${p.year}-${p.month}-${p.day}`
 return hour>=17?day:hour<3?addShiftDay(day,-1):null
}
export type ShiftPoint={hour:string;counter:number;online:number;revenue:number|null;contribution:number|null}
export function summarizeShift(orders:OrderRecord[],day:string,asOf=Infinity){
 const {start,end}=shiftBounds(day)
 const eligible=orders.filter(o=>{const t=Date.parse(o.created||'');return t>=start&&t<end&&t<=asOf&&eligibleOrder(o)})
 const points:ShiftPoint[]=Array.from({length:10},(_,i)=>({hour:String((17+i)%24).padStart(2,'0')+'h',counter:0,online:0,revenue:0,contribution:0}))
 let counter=0,online=0,unknown=0,revenue=0,contribution=0,complete=0,completed=0
 for(const o of eligible){
  const point=points[Math.floor((Date.parse(o.created!)-start)/3600000)]
  if(o.origin==='balcao'){counter++;point.counter++}else if(o.origin==='online'){online++;point.online++}else unknown++
  if(!completedSale(o))continue
  completed++;const econ=historicalEconomics(o),amount=Math.round(o.total*100)
  if(Number.isFinite(amount)){revenue+=amount;point.revenue=(point.revenue||0)+amount/100}
  if(econ.complete){complete++;const c=Math.round(econ.contribution!*100);contribution+=c;if(point.contribution!==null)point.contribution+=c/100}
  else point.contribution=null
 }
 // Cumulative money line: missing costs must not become a later apparent recovery.
 let runningRevenue=0,runningContribution:number|null=0
 for(const [index,point] of points.entries()){runningRevenue+=Math.round(point.revenue!*100);point.revenue=runningRevenue/100;runningContribution=point.contribution===null||runningContribution===null?null:runningContribution+Math.round(point.contribution*100);point.contribution=runningContribution===null?null:runningContribution/100;if(start+index*3600000>asOf){point.revenue=null;point.contribution=null}}
 return {day,counter,online,unknown,count:eligible.length,completed,revenue:revenue/100,contribution:complete===completed?contribution/100:null,complete,points}
}
export type ShiftArchive={day:string;captured_at:string;mode:'automatic'|'reconstructed';payload:{orders:OrderRecord[];budget?:ShiftBudget|null}}
