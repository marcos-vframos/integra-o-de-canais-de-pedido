import {useCallback,useEffect,useRef,useState} from 'react'
import pb from '@/lib/pocketbase/client'
import {DEFAULT_SHIFT_SCHEDULE,validateShiftPeriod,type ShiftPeriod,type ShiftSchedule} from '@/lib/shiftPeriod'
import {addShiftDay,operatingShift,shiftBounds} from '@/lib/operatingShift'
export function useShiftSchedule(enabled:boolean,demo:boolean,now:Date){
 const [schedule,setSchedule]=useState<ShiftSchedule>(DEFAULT_SHIFT_SCHEDULE),[loading,setLoading]=useState(!demo),[error,setError]=useState(''),generation=useRef(0),demoSchedule=useRef(DEFAULT_SHIFT_SCHEDULE)
 const reload=useCallback(async()=>{const version=++generation.current;if(!enabled){setLoading(!demo);return}if(demo){setSchedule(demoSchedule.current);setLoading(false);return}setLoading(true)
  try{const result=await pb.send<ShiftSchedule>('/backend/v1/control/shift-period',{body:{p_action:'read'}});if(version===generation.current){setSchedule(result);setError('')}}catch(e:any){if(version===generation.current)setError(e.message||'Não foi possível consultar o período.')}finally{if(version===generation.current)setLoading(false)}
 },[enabled,demo])
 useEffect(()=>{void reload();const focus=()=>void reload();window.addEventListener('focus',focus);return()=>{generation.current++;window.removeEventListener('focus',focus)}},[reload])
 const save=async(period:ShiftPeriod)=>{
  if(!enabled||loading||error)throw Error('Consulte o período salvo antes de alterar os horários.')
  validateShiftPeriod(period)
  let next:ShiftSchedule
  if(demo){const current=operatingShift(now,schedule),day=now.getTime()<current.start?current.day:addShiftDay(current.day,1),bounds=shiftBounds(day,period),previous=addShiftDay(day,-1),previousPeriod=schedule.periods.filter(p=>p.day<=previous).sort((a,b)=>b.day.localeCompare(a.day))[0]
   if(bounds.start<=now.getTime())throw Error('Escolha um início futuro para o próximo turno.')
   if(bounds.start<shiftBounds(previous,previousPeriod).end)throw Error('O novo período se sobrepõe ao turno anterior.')
   next={revision:schedule.revision+1,periods:[...schedule.periods.filter(p=>p.day!==day),{...period,day}]};demoSchedule.current=next
  }else next=await pb.send<ShiftSchedule>('/backend/v1/control/shift-period',{body:{p_action:'save',p_start:period.startTime,p_end:period.endTime,p_expected:schedule.revision}})
  generation.current++;setSchedule(next);setError('');setLoading(false);return next
 }
 return {schedule,loading,error,reload,save}
}
