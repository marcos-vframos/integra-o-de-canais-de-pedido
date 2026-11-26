export type LocationSearchMode='neighborhood'|'cep'|'street'|'address'|'place'|'coordinates'
export type DeliverySearchResult={id:string;label:string;street?:string;houseNumber?:string;neighborhood?:string;city?:string;state?:string;cep?:string;lat?:number;lng?:number;provider:'ViaCEP'|'Photon / OpenStreetMap'|'Coordenadas'}
const cache=new Map<string,DeliverySearchResult[]>()
const clean=(value:unknown)=>String(value??'').trim()
const valid=(lat:number,lng:number)=>Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180
export function coordinateSearch(value:string):DeliverySearchResult[]{
 const pair=value.trim().split(/[;,\s]+/).filter(Boolean).map(Number)
 if(pair.length!==2||!valid(pair[0],pair[1]))throw Error('Informe latitude e longitude em graus decimais, separadas por vírgula. Ex.: -22.9238, -45.4740.')
 return [{id:'coords:'+pair.join(','),label:pair.join(', '),lat:pair[0],lng:pair[1],provider:'Coordenadas'}]
}
export function postalResults(data:unknown):DeliverySearchResult[]{
 const rows=Array.isArray(data)?data:[data]
 return rows.filter((r:any)=>r&&r.erro!==true&&r.erro!=='true'&&/^\d{5}-?\d{3}$/.test(clean(r.cep))).map((r:any)=>({id:'cep:'+r.cep+':'+clean(r.logradouro),label:[r.logradouro,r.bairro,r.localidade,r.uf,r.cep].filter(Boolean).join(', '),street:clean(r.logradouro),neighborhood:clean(r.bairro),city:clean(r.localidade),state:clean(r.uf),cep:clean(r.cep),provider:'ViaCEP' as const}))
}
export function photonResults(data:any):DeliverySearchResult[]{
 if(!Array.isArray(data?.features))return []
 return data.features.flatMap((f:any,index:number)=>{
  const [lng,lat]=f.geometry?.coordinates||[],p=f.properties||{}
  if(!valid(Number(lat),Number(lng))||lat===null||lng===null||f.geometry?.type!=='Point')return []
  if(p.countrycode&&String(p.countrycode).toUpperCase()!=='BR')return []
  const label=[p.name,[p.street,p.housenumber].filter(Boolean).join(' '),p.district||p.locality,p.city||p.county,p.state,p.postcode].filter(Boolean)
  return [{id:'photon:'+String(p.osm_type||'')+':'+String(p.osm_id||index),label:[...new Set(label)].join(', '),lat:Number(lat),lng:Number(lng),street:clean(p.street||((p.type==='street'||p.osm_key==='highway')?p.name:'')),houseNumber:clean(p.housenumber),neighborhood:clean(p.locality||p.district),city:clean(p.city||p.county),state:clean(p.state),cep:clean(p.postcode),provider:'Photon / OpenStreetMap' as const}]
 })
}
export async function searchDeliveryLocations(mode:LocationSearchMode,value:string,city='Pindamonhangaba',state='SP',signal?:AbortSignal,fetcher:typeof fetch=fetch):Promise<DeliverySearchResult[]>{
 const term=value.trim();if(!term)throw Error('Digite o que deseja pesquisar.')
 if(mode==='coordinates')return coordinateSearch(term)
 if(mode==='neighborhood')return []
 let url:string
 if(mode==='cep'){
  const digits=term.replace(/\D/g,'');if(!/^[\d.\-\s]+$/.test(term)||digits.length!==8)throw Error('Informe um CEP com 8 dígitos.')
  url='https://viacep.com.br/ws/'+digits+'/json/'
 }else{
  if(city.trim().length<3||!/^[A-Za-z]{2}$/.test(state.trim()))throw Error('Informe a cidade e a UF para pesquisar.')
  if(term.length<3)throw Error('Digite pelo menos três caracteres para pesquisar.')
  if(mode==='street')url='https://viacep.com.br/ws/'+[state.trim().toUpperCase(),city.trim(),term].map(encodeURIComponent).join('/')+'/json/'
  else {const params=new URLSearchParams({q:[term,city.trim(),state.trim().toUpperCase(),'Brasil'].join(', '),limit:'8',lat:'-22.9238',lon:'-45.4740'});url='https://photon.komoot.io/api/?'+params}
 }
 if(cache.has(url))return structuredClone(cache.get(url)!)
 const response=await fetcher(url,{signal,headers:{Accept:'application/json'}})
 if(!response.ok)throw Error(response.status===429?'Serviço ocupado. Aguarde e tente novamente.':'Não foi possível consultar o serviço de endereços.')
 const body=await response.json(),results=mode==='cep'||mode==='street'?postalResults(body):photonResults(body)
 if(cache.size>=100)cache.delete(cache.keys().next().value!)
 cache.set(url,results)
 return structuredClone(results)
}


/** Keep ambiguous geocoder results explicit instead of charging for the first hit. */
export function deliveryAddressCandidates(results:DeliverySearchResult[],city='Pindamonhangaba',expectedAddress='') {
 const normalize=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase()
 const roadWords=(value:string)=>normalize(value.split(',')[0]).replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(word=>word&&!['rua','avenida','av','r','travessa','alameda','estrada','rodovia','praca','de','da','do','das','dos','e'].includes(word))
 const expectedWords=roadWords(expectedAddress)
 const candidates:DeliverySearchResult[]=[]
 for(const result of results){
  if(result.lat===undefined||result.lng===undefined||!valid(result.lat,result.lng))continue
  if(result.city&&normalize(result.city)!==normalize(city))continue
  const candidateWords=roadWords(result.street||result.label)
  if(expectedWords.length&&!expectedWords.every(word=>candidateWords.includes(word)))continue
  if(candidates.some(other=>Math.abs(other.lat!-result.lat!)<.0001&&Math.abs(other.lng!-result.lng!)<.0001))continue
  candidates.push(result)
 }
 return candidates
}
