import {useEffect,useRef,useState} from 'react'
import {resolveDeliveryAddress,deliveryLocationKey,type AddressPoint} from '@/lib/deliveryAddressLookup'
import {loadDeliveryQuote,type RoadRoute} from '@/lib/deliveryRouting'
type State={key:string;status:'idle'|'locating'|'quoting'|'ready'|'estimate'|'ambiguous'|'error';point:AddressPoint|null;route:RoadRoute|null;fee:number;region:string;message:string;candidates:AddressPoint[]}
const initial=(key:string,message='Informe o endereço e o número ou um CEP completo.'):State=>({key,status:'idle',point:null,route:null,fee:0,region:'',message,candidates:[]})
export function useAutomaticDeliveryQuote(address:string,cep:string,number:string,enabled=true){
 const locationKey=deliveryLocationKey(address,cep,number)
 const [chosen,setChosen]=useState<{key:string;point:AddressPoint}|null>(null),[revision,setRevision]=useState(0)
 const picked=chosen?.key===locationKey?chosen.point:null
 const key=JSON.stringify([locationKey,picked?[picked.lat,picked.lng,picked.id]:null,revision])
 const latest=useRef(key);latest.current=key
 const generation=useRef(0)
 const [state,setState]=useState<State>(()=>initial(key))
 useEffect(()=>{
  let alive=true;const sequence=++generation.current,controller=new AbortController(),current=()=>alive&&latest.current===key&&generation.current===sequence&&!controller.signal.aborted
  const publish=(value:Partial<State>)=>{if(current())setState(previous=>({...previous,...value,key}))}
  setState({...initial(key),point:picked})
  if(!enabled||(!picked&&address.trim().length<3&&cep.replace(/\D/g,'').length!==8))return()=>{alive=false;controller.abort()}
  publish({status:'locating',message:'Localizando endereço automaticamente…'})
  let deadline:ReturnType<typeof setTimeout>|undefined
  const timer=setTimeout(()=>{deadline=setTimeout(()=>{publish({status:'error',route:null,fee:0,message:'A localização demorou mais que o esperado. Confira a conexão e tente novamente.'});controller.abort()},25000);void(async()=>{
   try{
    const points=picked?[picked]:await resolveDeliveryAddress(address,cep,number,controller.signal)
    if(!current())return
    if(points.length>1){publish({status:'ambiguous',message:'Encontramos mais de um local compatível. Selecione o endereço correto ou ajuste o pino.',candidates:points});return}
    const point=points[0]
    if(!point)throw Error('Não encontramos uma localização compatível com esta rua e CEP. Confira os dados ou escolha o ponto no mapa.')
    publish({point,status:'quoting',message:'Calculando taxa e trajeto…',candidates:[]})
    const quote=await loadDeliveryQuote({lat:point.lat!,lng:point.lng!})
    if(!current())return
    if(!Number.isFinite(quote.fee)||quote.fee<0||!Number.isFinite(quote.route?.distanceKm))throw Error('Não foi possível confirmar uma taxa válida para este local.')
    const complete=Boolean(address.trim()&&number.trim())
    publish({point,route:quote.route,fee:quote.fee,region:quote.nearestName,status:complete?'ready':'estimate',message:complete?(point.warning||(point.precision==='street'?'Localização aproximada da rua; o mapa não confirmou o número. Ajuste o pino se necessário.':'Taxa calculada automaticamente.')):'Estimativa pelo CEP ou ponto escolhido. Informe a rua e o número para concluir a entrega.'})
   }catch(error:any){publish({status:'error',route:null,fee:0,region:'',message:error.message||'Não foi possível calcular a taxa para este endereço.'})}finally{clearTimeout(deadline)}
  })()},650)
  return()=>{alive=false;clearTimeout(timer);clearTimeout(deadline);controller.abort()}
 },[key,address,cep,number,enabled,chosen,revision,picked])
 const value=state.key===key&&enabled?state:{...initial(key),point:enabled?picked:null}
 return {...value,busy:value.status==='locating'||value.status==='quoting',choosePoint:(point:AddressPoint)=>{generation.current++;setChosen({key:locationKey,point})},chooseCoordinates:(lat:number,lng:number)=>{if(Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180){generation.current++;setChosen({key:locationKey,point:{id:'manual',label:'Ponto escolhido no mapa',provider:'Coordenadas',precision:'manual',lat,lng}})}},retry:()=>{generation.current++;setRevision(v=>v+1)}}
}
