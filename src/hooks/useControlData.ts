import {useCallback,useEffect,useRef,useState} from 'react'
import {useAuth} from '@/context/AuthContext'
import pb from '@/lib/pocketbase/client'
import {controlAccess} from '@/lib/controlApi'
import {mergeControlRows,controlCursor} from '@/lib/controlSync'
import type {ControlRecord} from '@/lib/controlPanel'
import type {OrderRecord,InventoryItem,MenuItem} from '@/types/loyolas'
export type ControlSnapshot={orders:OrderRecord[];inventory:InventoryItem[];menu:MenuItem[];customers:any[];seasonal_campaigns:any[];control_records:ControlRecord[];operation_audit:any[]}
export type ControlSource={table:keyof ControlSnapshot;label:string;updated:string|null;error:string}
const empty=():ControlSnapshot=>({orders:[],inventory:[],menu:[],customers:[],seasonal_campaigns:[],control_records:[],operation_audit:[]})
const definitions:[keyof ControlSnapshot,string][]=[['orders','Pedidos'],['inventory','Estoque'],['menu','Cardápio'],['customers','Clientes'],['seasonal_campaigns','Campanhas'],['control_records','Financeiro e acompanhamento'],['operation_audit','Auditoria']]
const freshSources=()=>definitions.map(([table,label])=>({table,label,updated:null,error:''}))
export function useControlData(){
 const {user}=useAuth(),[data,setData]=useState(empty),[sources,setSources]=useState<ControlSource[]>(freshSources),[access,setAccess]=useState(false),[checking,setChecking]=useState(true),[refreshing,setRefreshing]=useState(false),[error,setError]=useState(''),[loadedFor,setLoadedFor]=useState('')
 const userId=user?.id,generation=useRef(0),busy=useRef<number|null>(null),snapshot=useRef<ControlSnapshot>(empty()),fullAt=useRef<Partial<Record<keyof ControlSnapshot,number>>>({})
 const refresh=useCallback(async(force=false)=>{
  if(!userId||busy.current===generation.current)return
  const version=generation.current;busy.current=version;setRefreshing(true)
  try{
   const allowed=await controlAccess();if(version!==generation.current)return;setAccess(allowed);setLoadedFor(userId)
   if(!allowed){snapshot.current=empty();setData(empty());setSources(freshSources());setError('Este ambiente é exclusivo à conta proprietária da empresa.');return}
   const modes=definitions.map(([table])=>force||!fullAt.current[table]||Date.now()-fullAt.current[table]!>=300000)
   const results=await Promise.allSettled(definitions.map(([table],i)=>{
    const field=table==='operation_audit'?'created':'updated',cursor=modes[i]?null:controlCursor(snapshot.current[table],field)
    return pb.collection(table).getFullList({sort:'-'+field,filter:cursor?`${field} >= "${cursor}"`:undefined})
   }))
   if(version!==generation.current)return
   const stamp=new Date().toISOString(),next={...snapshot.current}
   results.forEach((r,i)=>{if(r.status==='fulfilled'){const table=definitions[i][0];(next as any)[table]=mergeControlRows(snapshot.current[table],r.value,modes[i]);if(modes[i])fullAt.current[table]=Date.now()}})
   snapshot.current=next;setData(next)
   setSources(previous=>definitions.map(([table,label],i)=>({table,label,updated:results[i].status==='fulfilled'?stamp:previous.find(s=>s.table===table)?.updated||null,error:results[i].status==='rejected'?String((results[i] as PromiseRejectedResult).reason?.message||'Fonte indisponível'):''})))
   setError('')
  }catch(e:any){if(version===generation.current){setError(e.message);setSources(previous=>previous.map(s=>({...s,error:'Não foi possível reconfirmar acesso e atualização.'})))}}
  finally{if(busy.current===version)busy.current=null;if(version===generation.current){setChecking(false);setRefreshing(false)}}
 },[userId])
 useEffect(()=>{generation.current++;snapshot.current=empty();fullAt.current={};setData(empty());setSources(freshSources());setAccess(false);setChecking(Boolean(userId));setError('');if(userId)void refresh(true);else setChecking(false);const tick=()=>{if(document.visibilityState==='visible')void refresh()};const timer=setInterval(tick,15000);window.addEventListener('focus',tick);window.addEventListener('online',tick);return()=>{generation.current++;clearInterval(timer);window.removeEventListener('focus',tick);window.removeEventListener('online',tick)}},[refresh,userId])
 return {data,sources,access:access&&loadedFor===userId,checking,refreshing,error,refresh}
}
