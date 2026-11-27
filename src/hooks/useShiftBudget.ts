import {useCallback,useEffect,useRef,useState} from 'react'
import pb from '@/lib/pocketbase/client'
import {emptyShiftBudget,validateShiftBudget,type ShiftBudget,type ShiftBudgetData} from '@/lib/shiftBudget'

export function useShiftBudget(day:string,enabled:boolean,demo=false){
 const [state,setState]=useState<{day:string;plan:ShiftBudget|null}>({day,plan:null}),[loading,setLoading]=useState(false),[error,setError]=useState('')
 const generation=useRef(0),demoPlans=useRef<Record<string,ShiftBudget>>({})
 const reload=useCallback(async()=>{
  const version=++generation.current;if(!enabled){setState({day,plan:null});setLoading(false);return}
  if(demo){if(!demoPlans.current[day]&&day==='2026-11-27'){const data=emptyShiftBudget();data.roles={chapeiro:100,atendente:80,motoboy:60,cozinha:70};data.supplies[0]={name:'Pães · exemplo',amount:100};data.supplies[1]={name:'Carnes · exemplo',amount:100};data.expectedProfit=200;demoPlans.current[day]={day,data,revision:1,updated_at:'2026-11-27T20:00:00Z'}}setState({day,plan:demoPlans.current[day]||null});setError('');setLoading(false);return}
  setLoading(true)
  try{const plan=await pb.send<ShiftBudget|null>('/backend/v1/control/shift-budget',{body:{p_action:'read',p_day:day}});if(version===generation.current){setState({day,plan});setError('')}}catch(e:any){if(version===generation.current)setError(e.message||'Não foi possível consultar o planejamento.')}
  finally{if(version===generation.current)setLoading(false)}
 },[day,enabled,demo])
 useEffect(()=>{setState({day,plan:null});setError('');void reload();const focus=()=>void reload();if(!demo)window.addEventListener('focus',focus);return()=>{generation.current++;window.removeEventListener('focus',focus)}},[reload,day,demo])
 const plan=state.day===day?state.plan:null
 const save=async(data:ShiftBudgetData,expectedRevision:number)=>{
  if(!enabled)throw Error('Aguarde a confirmação de acesso ao planejamento.')
  const payload=validateShiftBudget(data),version=++generation.current
  const next=demo?{day,data:payload,revision:expectedRevision+1,updated_at:new Date().toISOString()}:await pb.send<ShiftBudget>('/backend/v1/control/shift-budget',{body:{p_action:'save',p_day:day,p_data:payload,p_expected:expectedRevision}})
  if(demo)demoPlans.current[day]=next
  if(version===generation.current){setState({day,plan:next});setError('');setLoading(false)}
  return next
 }
 return {plan,loading,error,reload,save}
}
