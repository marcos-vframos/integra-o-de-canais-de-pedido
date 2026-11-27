import {periodForDay,DEFAULT_SHIFT_SCHEDULE,type ShiftSchedule,type ShiftPeriod} from './shiftPeriod.ts'
import type {OrderRecord} from '../types/loyolas.ts'
import {eligibleOrder,completedSale} from './orderFacts.ts'
import {historicalEconomics} from './ownerInsights.ts'
import type {ShiftBudget} from './shiftBudget.ts'

export const SHIFT_ZONE='America/Sao_Paulo'
const localParts=(date:Date)=>Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:SHIFT_ZONE,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(date).map(p=>[p.type,p.value]))
export function addShiftDay(day:string,delta:number){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+delta);return d.toISOString().slice(0,10)}
export function shiftBounds(day:string,period:ShiftPeriod=periodForDay(day)){
 return {day,start:Date.parse(day+'T'+period.startTime+':00-03:00'),end:Date.parse((period.endTime<period.startTime?addShiftDay(day,1):day)+'T'+period.endTime+':00-03:00'),startTime:period.startTime,endTime:period.endTime}
}
export function operatingShift(now=new Date(),schedule:ShiftSchedule=DEFAULT_SHIFT_SCHEDULE){
 const p=localParts(now),date=`${p.year}-${p.month}-${p.day}`,previous=addShiftDay(date,-1),yesterday=shiftBounds(previous,periodForDay(previous,schedule)),today=shiftBounds(date,periodForDay(date,schedule)),time=now.getTime()
 const bounds=time>=yesterday.start&&time<yesterday.end?yesterday:time<today.end?today:shiftBounds(addShiftDay(date,1),periodForDay(addShiftDay(date,1),schedule))
 return {...bounds,active:time>=bounds.start&&time<bounds.end}
}
export function orderShiftDay(value?:string,schedule:ShiftSchedule=DEFAULT_SHIFT_SCHEDULE){
 if(!value)return null
 const d=new Date(value);if(!Number.isFinite(d.getTime()))return null
 const window=operatingShift(d,schedule);return window.active?window.day:null
}
export type ShiftPoint={hour:string;counter:number;online:number;revenue:number|null;contribution:number|null}
export function summarizeShift(orders:OrderRecord[],day:string,asOf=Infinity,period:ShiftPeriod=periodForDay(day)){
 const {start,end}=shiftBounds(day,period)
 const eligible=orders.filter(o=>{const t=Date.parse(o.created||'');return t>=start&&t<end&&t<=asOf&&eligibleOrder(o)})
 const points:ShiftPoint[]=Array.from({length:Math.ceil((end-start)/3600000)},(_,i)=>{const offset=(Number(period.startTime.slice(0,2))*60+Number(period.startTime.slice(3))+i*60)%(24*60);return {hour:String(Math.floor(offset/60)).padStart(2,'0')+(offset%60?':'+String(offset%60).padStart(2,'0'):'h'),counter:0,online:0,revenue:0,contribution:0}})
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
export type ShiftArchive={day:string;captured_at:string;mode:'automatic'|'reconstructed';payload:{orders:OrderRecord[];budget?:ShiftBudget|null;period?:ShiftPeriod}}
