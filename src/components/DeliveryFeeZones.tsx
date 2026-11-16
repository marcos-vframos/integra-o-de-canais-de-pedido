import {Pencil,Trash2,X,Check,LocateFixed} from 'lucide-react'
import {useEffect,useRef,useState} from 'react'
import pb,{demoGestaoMode} from '@/lib/pocketbase/client'
import referenceCatalog from '@/data/pinda-neighborhoods.json'
import {validateDeliveryCircuit,readNeighborhoodGeoJSON,zoneMeta,type Point,type Neighborhood} from '@/lib/deliveryAreas'
import {DELIVERY_ZONES,DISTANCE_BANDS,DEFAULT_DELIVERY_ORIGIN,deliveryZone,distanceBand,neighborhoodDescription,normalizeNeighborhood,validCoordinates,newDeliveryLocation,type DeliveryOrigin,type DeliveryZoneType} from '@/lib/deliveryCatalog'
import {loadRoutingCapabilities,loadRoadRoute,loadRoadMatrix,routePointKey,type RoadRoute} from '@/lib/deliveryRouting'
import {deliveryBoundaries,neighborhoodInSelectedArea,boundaryStyle,confirmCircuitSave,boundaryDescription,movedBoundaryPoint,openBoundary,type DeliveryBoundary} from '@/lib/deliveryBoundaryEditor'
import DeliveryLocationSearch from '@/components/DeliveryLocationSearch'
import type {DeliverySearchResult} from '@/lib/deliveryLocationSearch'
import {fmtBRL} from '@/lib/seeds'
type Saved=Neighborhood&{id:string;description?:string}
let leaflet:Promise<any>|undefined
function loadLeaflet(){
 if((window as any).L)return Promise.resolve((window as any).L)
 if(!leaflet)leaflet=new Promise((resolve,reject)=>{
  if(!document.getElementById('leaflet-css')){const css=document.createElement('link');css.id='leaflet-css';css.rel='stylesheet';css.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';document.head.appendChild(css)}
  const script=document.createElement('script');script.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';script.onload=()=>resolve((window as any).L);script.onerror=()=>{leaflet=undefined;script.remove();reject(Error('Mapa indisponível. Feche e abra novamente.'))};document.head.appendChild(script)
 })
 return leaflet
}
export default function DeliveryFeeZones(){
 const canEdit=pb.authStore.hasSession
 const [preview,setPreview]=useState(false)
 const [editingName,setEditingName]=useState(''),[nameDraft,setNameDraft]=useState(''),[deleteTarget,setDeleteTarget]=useState<Saved|null>(null)
 const [saved,setSaved]=useState<Saved[]>([]),[rows,setRows]=useState<Saved[]>([]),[open,setOpen]=useState(false),[catalog,setCatalog]=useState<Neighborhood[]>([])
 const [origin,setOrigin]=useState<DeliveryOrigin>(DEFAULT_DELIVERY_ORIGIN),[originRecord,setOriginRecord]=useState(''),[originLat,setOriginLat]=useState(String(DEFAULT_DELIVERY_ORIGIN.lat)),[originLng,setOriginLng]=useState(String(DEFAULT_DELIVERY_ORIGIN.lng))
 const [status,setStatus]=useState(''),[busy,setBusy]=useState(false),[ready,setReady]=useState(0),[selected,setSelected]=useState(''),[query,setQuery]=useState(''),[typeFilter,setTypeFilter]=useState('all'),[distanceFilter,setDistanceFilter]=useState('all')
 const [circuitClosed,setCircuitClosed]=useState(false),[circuitFee,setCircuitFee]=useState('')
 const [draw,setDraw]=useState(false),[points,setPoints]=useState<Point[]>([]),[areaName,setAreaName]=useState(''),[areaOnly,setAreaOnly]=useState(false),[pickOrigin,setPickOrigin]=useState(false),[dirty,setDirty]=useState<string[]>([])
 const [routes,setRoutes]=useState<Record<string,RoadRoute|null>>({}),[routeBusy,setRouteBusy]=useState(false),[routeStatus,setRouteStatus]=useState(''),[liveTraffic,setLiveTraffic]=useState(false),[routeLine,setRouteLine]=useState<RoadRoute|null>(null)
 const [selectedBoundary,setSelectedBoundary]=useState(''),[editingBoundary,setEditingBoundary]=useState<DeliveryBoundary|null>(null)
 const [hiddenBoundaries,setHiddenBoundaries]=useState<string[]>([]),[boundaryPrefsId,setBoundaryPrefsId]=useState('')
 const [deleteBoundary,setDeleteBoundary]=useState<DeliveryBoundary|null>(null)
 const [selectedVertex,setSelectedVertex]=useState<number|null>(null),[vertexLat,setVertexLat]=useState(''),[vertexLng,setVertexLng]=useState('')
 const [editingRowPoint,setEditingRowPoint]=useState(''),[rowPointLat,setRowPointLat]=useState(''),[rowPointLng,setRowPointLng]=useState('')
 const boundaries=deliveryBoundaries(rows,catalog,hiddenBoundaries)
 const activeBoundary=boundaries.find(b=>b.key===selectedBoundary)
 const [searchLocation,setSearchLocation]=useState<DeliverySearchResult|null>(null)
 const routeRequest=useRef(0)
 const routeKm=(row:Saved)=>routes[routePointKey(row)]?.distanceKm??NaN
 const [newName,setNewName]=useState(''),[newLat,setNewLat]=useState(''),[newLng,setNewLng]=useState(''),[newFee,setNewFee]=useState(''),[newZone,setNewZone]=useState<DeliveryZoneType>('urban'),[pickNew,setPickNew]=useState(false),[newFormOpen,setNewFormOpen]=useState(false)
 const mapEl=useRef<HTMLDivElement>(null),mapRef=useRef<any>(null),markersRef=useRef<Record<string,any>>({}),modes=useRef({draw:false,pickOrigin:false,pickNew:false})
 modes.current={draw,pickOrigin,pickNew}
 const chooseNewPoint=(p:Point)=>{setNewLat(p[0].toFixed(6));setNewLng(p[1].toFixed(6));setPickNew(false);setNewFormOpen(true);setStatus('Ponto marcado. Informe o nome e a taxa; depois clique em Salvar local e taxa.')}
 const load=async()=>{
  const fees=await pb.collection('delivery_fees').getFullList<Saved>({sort:'name'})
  const referenceOnly=!fees.length&&demoGestaoMode&&!pb.authStore.hasSession
  const visible=referenceOnly?referenceCatalog.map(r=>({id:'reference-'+r.referenceId,name:r.name,fee:null,lat:r.lat,lng:r.lng,description:JSON.stringify({zoneType:r.zoneType,classificationStatus:r.classificationStatus,sources:r.sources})})):fees.filter(row=>(row as Saved&{active?:boolean}).active!==false)
  setPreview(referenceOnly);setSaved(visible);setRows(visible.sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')));setDirty([])
 }
 useEffect(()=>{
  void load().catch(e=>setStatus(e.message))
  void loadRoutingCapabilities().then(c=>setLiveTraffic(c.liveTraffic)).catch(()=>{})
  let alive=true
  fetch('/data/pindamonhangaba-bairros.geojson').then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{if(alive)setCatalog(readNeighborhoodGeoJSON(data))}).catch(()=>{if(alive)setStatus('Os pontos dos bairros estão disponíveis, mas não foi possível carregar os limites municipais.')})
  pb.collection('landing_content').getFullList<{id:string;section:string;data:DeliveryOrigin}>().then(list=>{
   if(!alive)return
   const preferences=list.find(r=>r.section==='delivery_map_boundaries') as any
   if(preferences){setBoundaryPrefsId(preferences.id);setHiddenBoundaries(Array.isArray(preferences.data?.hidden)?preferences.data.hidden:[])}
   const row=list.find(r=>r.section==='delivery_origin'),data=row?.data
   if(row)setOriginRecord(row.id)
   if(data&&validCoordinates(data.lat,data.lng)){setOrigin(data);setOriginLat(String(data.lat));setOriginLng(String(data.lng))}
  }).catch(()=>{})
  return()=>{alive=false}
 },[])
 useEffect(()=>{
  if(!open)return
  let alive=true
  loadLeaflet().then(L=>{
   if(!alive||!mapEl.current)return
   const m=L.map(mapEl.current).setView([origin.lat,origin.lng],12)
   for(const [name,zIndex] of [['deliveryReference',410],['deliverySaved',420],['deliveryDraft',430]] as const){m.createPane(name).style.zIndex=String(zIndex)}
   L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'&copy; OpenStreetMap',maxZoom:19}).addTo(m)
   m.on('click',(event:any)=>{
    const p:Point=[event.latlng.lat,event.latlng.lng]
    if(modes.current.pickOrigin){setOriginLat(p[0].toFixed(6));setOriginLng(p[1].toFixed(6));setPickOrigin(false);setStatus('Ponto escolhido. Salve a origem para atualizar as distâncias.');return}
    if(modes.current.pickNew){chooseNewPoint(p);return}
    if(modes.current.draw){setPoints(prev=>[...prev,p]);setSelectedVertex(null)}
   })
   mapRef.current=m;setReady(v=>v+1)
  }).catch(e=>setStatus(e.message))
  return()=>{alive=false;mapRef.current?.remove();mapRef.current=null;markersRef.current={}}
 },[open])
 useEffect(()=>{
  const L=(window as any).L,m=mapRef.current;if(!L||!m||!open)return
  const layer=L.layerGroup().addTo(m)
  for(const area of boundaries){
   if(editingBoundary?.key===area.key)continue
   const polygon=L.polygon(area.points,{...boundaryStyle(area,area.key===selectedBoundary),bubblingMouseEvents:false}).addTo(layer)
   const label=document.createElement('span');label.textContent=area.name+' · clique na linha para editar ou excluir';polygon.bindTooltip(label)
   polygon.on('click',(event:any)=>{L.DomEvent.stopPropagation(event);const p:Point=[event.latlng.lat,event.latlng.lng];if(modes.current.draw){setPoints(prev=>[...prev,p]);setSelectedVertex(null);return}if(modes.current.pickNew){chooseNewPoint(p);return}if(modes.current.pickOrigin){setOriginLat(p[0].toFixed(6));setOriginLng(p[1].toFixed(6));setPickOrigin(false);return}setSelectedBoundary(area.key);setDraw(false);setPickNew(false);setPickOrigin(false);setRouteLine(null);setStatus('Área selecionada: '+area.name+'. Escolha Editar área ou Excluir área.')})
  }
  L.circleMarker([origin.lat,origin.lng],{radius:8,color:'#ffffff',weight:3,fillColor:'#18181b',fillOpacity:1}).bindTooltip('Origem: '+origin.name).addTo(layer)
  markersRef.current={}
  for(const row of rows){
   if(!validCoordinates(row.lat,row.lng))continue
   const band=distanceBand(routeKm(row)),zone=DELIVERY_ZONES[deliveryZone(row)]
   const marker=L.circleMarker([row.lat,row.lng],{radius:row.id===selected?9:6,color:zone.color,weight:row.id===selected?4:2,fillColor:band.color,fillOpacity:.9,bubblingMouseEvents:false}).addTo(layer)
   const tip=document.createElement('div');tip.textContent=`${row.name} · ${zone.label} · ${Number.isFinite(routeKm(row))?routeKm(row).toFixed(1)+' km pelas vias':'trajeto não calculado'} · ${row.fee===null?'Valor pendente':fmtBRL(row.fee)}`
   marker.bindTooltip(tip);marker.on('click',()=>{if(modes.current.draw){setPoints(prev=>[...prev,[row.lat,row.lng] as Point]);return}if(modes.current.pickNew){chooseNewPoint([row.lat,row.lng]);return}setSelected(row.id);setEditingRowPoint(row.id);setRowPointLat(String(row.lat));setRowPointLng(String(row.lng));setDraw(false);setPickOrigin(false);setStatus('Ajuste o ponto de '+row.name+' arrastando o marcador azul ou alterando as coordenadas; salve para confirmar.')});markersRef.current[row.id]=marker;if(row.id===selected)marker.openTooltip()
  }
  return()=>layer.remove()
 },[open,ready,rows,catalog,origin,selected,routes,selectedBoundary,editingBoundary,hiddenBoundaries])
 useEffect(()=>{
  const L=(window as any).L,m=mapRef.current;if(!L||!m||!open||!points.length)return
  const layer=L.layerGroup().addTo(m)
  points.forEach((p,i)=>{
   const marker=L.marker(p,{draggable:!busy,bubblingMouseEvents:false,keyboard:true,title:'Ajustar ponto '+(i+1),icon:L.divIcon({className:'',html:'<span style="display:block;width:22px;height:22px;border:2px solid white;border-radius:50%;background:'+(selectedVertex===i?'#3b82f6':'#e10600')+';box-shadow:0 1px 5px #000"></span>',iconSize:[22,22],iconAnchor:[11,11]})}).bindTooltip(String(i+1),{permanent:points.length<=15||selectedVertex===i,direction:'top'}).addTo(layer)
   marker.on('click',()=>{setNewFormOpen(true);setSelectedVertex(i);setVertexLat(String(p[0]));setVertexLng(String(p[1]));setDraw(false)})
   marker.on('dragend',()=>{const position=marker.getLatLng();setPoints(prev=>movedBoundaryPoint(prev,i,[position.lat,position.lng]));setSelectedVertex(i);setVertexLat(position.lat.toFixed(6));setVertexLng(position.lng.toFixed(6));setDraw(false)})
  })
  if(circuitClosed)L.polygon(points,{pane:'deliveryDraft',color:'#e10600',weight:3,fillOpacity:.12,interactive:false}).addTo(layer)
  else if(points.length>1)L.polyline(points,{pane:'deliveryDraft',color:'#e10600',weight:2,dashArray:'5 7',interactive:false}).addTo(layer)
  return()=>layer.remove()
 },[open,ready,points,circuitClosed,busy,selectedVertex,editingBoundary])
 useEffect(()=>{
  const L=(window as any).L,m=mapRef.current,lat=Number(newLat),lng=Number(newLng)
  if(!L||!m||!open||!newLat.trim()||!newLng.trim()||!validCoordinates(lat,lng))return
  const marker=L.marker([lat,lng],{draggable:!busy,bubblingMouseEvents:false,icon:L.divIcon({className:'',html:'<span style="display:block;width:24px;height:24px;border:3px solid white;border-radius:50%;background:#e10600;box-shadow:0 0 0 2px #18181b"></span>',iconSize:[24,24],iconAnchor:[12,12]})}).addTo(m)
  marker.bindTooltip('Novo local · arraste para ajustar')
  marker.on('dragend',()=>{const p=marker.getLatLng();setNewLat(p.lat.toFixed(6));setNewLng(p.lng.toFixed(6))})
  return()=>marker.remove()
 },[open,ready,newLat,newLng,busy])
 useEffect(()=>{
  const L=(window as any).L,m=mapRef.current,lat=Number(rowPointLat),lng=Number(rowPointLng)
  if(!L||!m||!open||!editingRowPoint||!rowPointLat.trim()||!rowPointLng.trim()||!validCoordinates(lat,lng))return
  const marker=L.marker([lat,lng],{draggable:!busy,bubblingMouseEvents:false,icon:L.divIcon({className:'',html:'<span style="display:block;width:24px;height:24px;border:3px solid white;border-radius:50%;background:#3b82f6;box-shadow:0 0 0 2px #18181b"></span>',iconSize:[24,24],iconAnchor:[12,12]})}).addTo(m)
  marker.bindTooltip('Ajustar ponto de referência · arraste')
  marker.on('dragend',()=>{const point=marker.getLatLng();setRowPointLat(point.lat.toFixed(6));setRowPointLng(point.lng.toFixed(6))})
  return()=>marker.remove()
 },[open,ready,editingRowPoint,rowPointLat,rowPointLng,busy])
 useEffect(()=>{
  const L=(window as any).L,m=mapRef.current
  if(!L||!m||!open||searchLocation?.lat===undefined||searchLocation.lng===undefined)return
  const marker=L.marker([searchLocation.lat,searchLocation.lng],{bubblingMouseEvents:false,icon:L.divIcon({className:'',html:'<span style="display:block;width:24px;height:24px;border:3px solid white;border-radius:50%;background:#f59e0b;box-shadow:0 0 0 2px #18181b"></span>',iconSize:[24,24],iconAnchor:[12,12]})}).addTo(m)
  const label=document.createElement('span');label.textContent='Resultado da pesquisa: '+searchLocation.label;marker.bindTooltip(label).openTooltip()
  return()=>marker.remove()
 },[searchLocation,open,ready])
 const locateSearchResult=(result:DeliverySearchResult)=>{
  if(result.lat===undefined||result.lng===undefined)return
  setSearchLocation(result);setRouteLine(null);routeRequest.current++;setRouteBusy(false);mapRef.current?.setView([result.lat,result.lng],16);mapEl.current?.scrollIntoView({behavior:'smooth',block:'center'});setStatus('Resultado localizado em laranja. Confira a posição aproximada antes de cadastrar ou marcar o contorno.')
 }
 const useSearchResult=(result:DeliverySearchResult)=>{
  if(result.lat===undefined||result.lng===undefined)return
  if((points.length||newName||newLat)&&!confirm('Usar este resultado no formulário? O contorno em rascunho será descartado.'))return
  cancelBoundaryEdit();setDraw(false);setPickNew(false);setNewName(result.street||result.neighborhood||result.label);setNewLat(String(result.lat));setNewLng(String(result.lng));setNewFee('');setNewFormOpen(true);locateSearchResult(result)
 }
 const calculateOne=async(row:Saved,traffic=false)=>{
  const token=++routeRequest.current
  setRouteBusy(true);setRouteStatus('Calculando trajeto pelas vias…');setRouteLine(null)
  try{
   const result=await loadRoadRoute(row,traffic)
   if(token!==routeRequest.current)return
   setRoutes(prev=>({...prev,[routePointKey(row)]:result.route}));setRouteLine(result.route)
   setRouteStatus(`${row.name}: ${result.route.distanceKm.toFixed(1)} km pelas vias · ${Math.ceil(result.route.durationMinutes)} min estimados · ${result.route.traffic==='live'?'trânsito consultado':'sem trânsito ao vivo'}`)
  }catch(e:any){if(token===routeRequest.current){setRoutes(prev=>({...prev,[routePointKey(row)]:null}));setRouteStatus(e.message)}}
  finally{if(token===routeRequest.current)setRouteBusy(false)}
 }
 const focus=(row:Saved)=>{
  setSearchLocation(null);setSelected(row.id);setRouteLine(null);routeRequest.current++;setRouteBusy(false)
  const area=boundaries.find(b=>b.rowIds.includes(row.id))
  if(area){setSelectedBoundary(area.key);mapRef.current?.fitBounds(area.points,{padding:[30,30]});setStatus('Área de '+row.name+' destacada. Referência total em azul; delimitações por pontos em verde. Clique em Editar área para ajustar os delimitadores.')}
  else {setSelectedBoundary('');if(validCoordinates(row.lat,row.lng))mapRef.current?.setView([row.lat,row.lng],15);setStatus(row.name+': sem área delimitada cadastrada. Use Definir área deste bairro; o ponto de referência não representa seus limites.')}
  markersRef.current[row.id]?.openTooltip();mapEl.current?.scrollIntoView({behavior:'smooth',block:'center'})
 }
 const calculateAll=async()=>{
  const token=++routeRequest.current
  setRouteBusy(true);setRouteLine(null)
  try{
   const targets=rows.filter(r=>validCoordinates(r.lat,r.lng))
   for(let i=0;i<targets.length;i+=50){
    setRouteStatus(`Calculando trajetos ${i+1} a ${Math.min(i+50,targets.length)} de ${targets.length}…`)
    const batch=targets.slice(i,i+50),result=await loadRoadMatrix(batch.map(({id,lat,lng})=>({id,lat,lng})))
    if(token!==routeRequest.current)return
    setRoutes(prev=>({...prev,...Object.fromEntries(result.routes.map(r=>[routePointKey(batch.find(b=>b.id===r.id)!),r.route]))}))
   }
   setRouteStatus('Trajetos atualizados pelas vias. Pontos sem acesso identificado ficam sem distância; ajuste suas coordenadas. Tempos sem trânsito ao vivo.')
  }catch(e:any){if(token===routeRequest.current)setRouteStatus(e.message)}finally{if(token===routeRequest.current)setRouteBusy(false)}
 }
 useEffect(()=>{
  const L=(window as any).L,m=mapRef.current;if(!L||!m||!routeLine?.geometry?.length||!open)return
  const line=L.polyline(routeLine.geometry,{color:distanceBand(routeLine.distanceKm).color,weight:5,opacity:.9}).addTo(m)
  m.fitBounds(line.getBounds(),{padding:[28,28]})
  return()=>line.remove()
 },[routeLine,open,ready])
 const change=(id:string,patch:Partial<Saved>)=>{setRows(prev=>prev.map(r=>r.id===id?{...r,...patch}:r));setDirty(prev=>prev.includes(id)?prev:[...prev,id])}
 const selectedAreaPoints=editingBoundary?.key===selectedBoundary&&circuitClosed?points:activeBoundary?.points||(circuitClosed?points:[])
 const filterSelectedArea=typeFilter==='selected-area'||areaOnly
 const filtered=rows.filter(row=>(!query||normalizeNeighborhood(row.name).includes(normalizeNeighborhood(query)))&&(typeFilter==='all'||typeFilter==='selected-area'||deliveryZone(row)===typeFilter)&&(distanceFilter==='all'||distanceBand(routeKm(row)).label===distanceFilter)&&(!filterSelectedArea||neighborhoodInSelectedArea(row,catalog,selectedAreaPoints)))
 const saveRows=async(list:Saved[],asArea=false)=>{
  if(!canEdit||preview){setStatus('Entre com uma conta de operador para salvar as taxas reais.');return}
  if(!list.length)return
  if(list.some(r=>r.fee!==null&&(!Number.isFinite(r.fee)||r.fee<0)||!validCoordinates(r.lat,r.lng))){setStatus('Confira os valores e coordenadas. Deixe o valor vazio para cadastrar depois.');return}
  if(asArea&&(!areaName.trim()||!circuitClosed||points.length<3)){setStatus('Dê um nome à área e marque ao menos três pontos.');return}
  setBusy(true);setStatus('Salvando…')
  try{
   const zoneId=crypto.randomUUID()
   const payload=list.map(r=>({...r,description:asArea?neighborhoodDescription(r,{zoneId,zoneName:areaName.trim(),zonePolygon:points,fixedFee:true,neighborhood:true}):r.description}))
   const result=await pb.send<Saved[]>('/backend/v1/delivery/neighborhoods',{body:{p_rows:payload.map(({id,name,fee,lat,lng,description})=>({id,name,fee,lat,lng,description}))}})
   if(result.length!==list.length)throw Error('O banco não confirmou todos os bairros.')
   const updated=new Map(result.map(r=>[r.id,r]))
   setRows(prev=>prev.map(r=>updated.get(r.id)||r));setSaved(prev=>prev.map(r=>updated.get(r.id)||r));setDirty(prev=>prev.filter(id=>!updated.has(id)))
   setStatus(`${result.length} bairro(s) salvo(s). Valores vazios continuam pendentes, sem liberar entrega gratuita.`)
   return true
  }catch(e:any){setStatus(e.message);return false}finally{setBusy(false)}
 }
 const saveOrigin=async()=>{
  if(!canEdit){setStatus('Entre com uma conta de operador para salvar a origem.');return}
  const lat=Number(originLat),lng=Number(originLng)
  if(!originLat.trim()||!originLng.trim()||!validCoordinates(lat,lng)){setStatus('Informe coordenadas válidas para a origem.');return}
  setBusy(true)
  try{
   const data={...origin,lat,lng,confirmed:true}
   const result=originRecord?await pb.collection('landing_content').update(originRecord,{section:'delivery_origin',data}):await pb.collection('landing_content').create({section:'delivery_origin',data})
   const check=await pb.collection('landing_content').getOne<{data:DeliveryOrigin}>(result.id)
   if(check.data?.lat!==lat||check.data?.lng!==lng)throw Error('A origem não foi confirmada pelo banco.')
   routeRequest.current++;setRouteBusy(false);setRoutes({});setRouteLine(null);setOriginRecord(result.id);setOrigin(data);mapRef.current?.setView([lat,lng],12);setStatus('Origem salva. Faixas e distâncias atualizadas para todos os bairros.')
  }catch(e:any){setStatus(e.message)}finally{setBusy(false)}
 }
 const addNeighborhood=async()=>{
  if(!canEdit||preview){setStatus('Entre com uma conta de operador para adicionar locais e taxas.');return}
  let payload:ReturnType<typeof newDeliveryLocation>
  try{payload=newDeliveryLocation({name:newName,lat:newLat,lng:newLng,fee:newFee,zone:newZone},rows)}catch(e:any){setStatus(e.message);return}
  setBusy(true)
  try{
   const result=await pb.send<Saved[]>('/backend/v1/delivery/neighborhoods',{body:{p_rows:[payload]}})
   if(result.length!==1||!result[0].id||result[0].name!==payload.name||result[0].lat!==payload.lat||result[0].lng!==payload.lng||result[0].fee!==payload.fee)throw Error('O banco não confirmou o local e a taxa. Confira o cadastro antes de tentar novamente.')
   const row=result[0]
   setRows(prev=>[...prev,row].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')));setSaved(prev=>[...prev,row]);setNewName('');setNewLat('');setNewLng('');setNewFee('');setNewZone('urban');setPickNew(false);setNewFormOpen(false);setSelected(row.id);setQuery(row.name);setAreaOnly(false);setTypeFilter('all');setDistanceFilter('all');mapRef.current?.setView([row.lat,row.lng],15);setStatus(payload.fee===null?'Local salvo com taxa pendente.':'Local e taxa salvos. O valor pode ser editado na lista.')
  }catch(e:any){setStatus(e.message)}finally{setBusy(false)}
 }
 const renameRegion=async(row:Saved)=>{
  const name=nameDraft.trim()
  if(name.length<2||name.length>120){setStatus('Informe um nome entre 2 e 120 caracteres.');return}
  if(rows.some(r=>r.id!==row.id&&normalizeNeighborhood(r.name)===normalizeNeighborhood(name))){setStatus('Já existe um bairro ou região com este nome.');return}
  const done=await saveRows([{...row,name}])
  if(done){setEditingName('');setNameDraft('');if(query)setQuery(name);setStatus('Nome do bairro/região atualizado. Os pedidos anteriores mantêm seus dados.')}
 }
 const removeRegion=async()=>{
  const row=deleteTarget
  if(!row||busy)return
  if(!canEdit||preview){setStatus('Entre como operador para excluir uma região.');return}
  setBusy(true);setStatus('Excluindo região…')
  try{
   const confirmed=await pb.collection('delivery_fees').update<Saved&{active:boolean}>(row.id,{active:false})
   if(confirmed.active!==false)throw Error('O banco não confirmou a exclusão da região.')
   routeRequest.current++;setRouteBusy(false)
   setRows(prev=>prev.filter(r=>r.id!==row.id));setSaved(prev=>prev.filter(r=>r.id!==row.id));setDirty(prev=>prev.filter(id=>id!==row.id))
   if(selected===row.id){setSelected('');setRouteLine(null);setRouteStatus('')}
   if(editingName===row.id){setEditingName('');setNameDraft('')}
   setDeleteTarget(null);setStatus('Região excluída do cadastro ativo e do mapa de taxas. Pedidos anteriores foram preservados.')
  }catch(e:any){setStatus(e.message)}finally{setBusy(false)}
 }
 const closeCircuit=()=>{
  const circuit=openBoundary(points),error=validateDeliveryCircuit(circuit)
  if(error){setStatus(error);return}
  setPoints(circuit);setDraw(false);setCircuitClosed(true);setStatus('Circuito fechado no rascunho. Clique em Fechar e salvar circuito para gravar e liberar a próxima área.')
 }
 const saveCircuit=async(closeFirst=false)=>{
  if(!canEdit||preview){setStatus('Entre como operador para salvar o circuito.');return}
  const circuit=openBoundary(points),error=validateDeliveryCircuit(circuit),name=(areaName||newName).trim(),feeText=circuitFee.trim()||newFee.trim(),fee=feeText===''?NaN:Math.round(Number(feeText.replace(',','.'))*100)/100
  if((!circuitClosed&&!closeFirst)||error){setStatus(error||'Feche o circuito antes de salvar.');return}
  if(name.length<2||name.length>120){setStatus('Informe um nome de 2 a 120 caracteres para o circuito.');return}
  const existing=rows.find(r=>normalizeNeighborhood(r.name)===normalizeNeighborhood(name))
  if(existing&&!zoneMeta(existing.description).circuit){setStatus('Este bairro já existe. Use Definir área deste bairro ou Editar área para preservar seu cadastro.');return}
  if(existing&&!confirm('Já existe o circuito “'+name+'”. Atualizar seu contorno e sua taxa?')){setStatus('Atualização cancelada. O desenho foi preservado.');return}
  if(!Number.isFinite(fee)||fee<0){setStatus('Informe a taxa do circuito. Zero significa entrega gratuita.');return}
  setDraw(false);setPoints(circuit);setCircuitClosed(true);setBusy(true);setStatus('Salvando circuito…')
  try{
   const lat=existing?Number(existing.lat):circuit.reduce((sum,p)=>sum+p[0],0)/circuit.length,lng=existing?Number(existing.lng):circuit.reduce((sum,p)=>sum+p[1],0)/circuit.length
   const description=JSON.stringify({...zoneMeta(existing?.description),polygon:circuit,boundaryHidden:false,fixedFee:true,neighborhood:true,zoneType:newZone,classificationStatus:'manager',circuit:true})
   const result=await pb.send<Saved[]>('/backend/v1/delivery/neighborhoods',{body:{p_rows:[{...(existing?{id:existing.id}:{}),name,fee,lat,lng,description}]}})
   const row=confirmCircuitSave(result,{name,fee,points:circuit})
   setRows(prev=>[...prev.filter(r=>r.id!==row.id),row].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')));setSaved(prev=>[...prev.filter(r=>r.id!==row.id),row]);setSelected(row.id);setSelectedBoundary('row:'+row.id);setQuery('');setTypeFilter('all');setDistanceFilter('all');setAreaOnly(false)
   setPoints([]);setSelectedVertex(null);setEditingBoundary(null);setCircuitClosed(false);setAreaName('');setCircuitFee('');setNewName('');setNewFee('');setNewLat('');setNewLng('');setPickNew(false);setDraw(false);setNewFormOpen(true);setStatus('Circuito “'+name+'” salvo e seleção limpa. Clique em Marcar próxima área para continuar.')
  }catch(e:any){setStatus(e.message)}finally{setBusy(false)}
 }
 const cancelBoundaryEdit=()=>{setAreaName('');setCircuitFee('');setEditingBoundary(null);setPoints([]);setSelectedVertex(null);setCircuitClosed(false);setDraw(false);setAreaOnly(false)}
 const startBoundaryEdit=(area:DeliveryBoundary)=>{
  if(points.length&&!confirm('Descartar o rascunho atual para editar esta área?'))return
  setEditingBoundary(area);setSelectedBoundary(area.key);setPoints(area.points.map(p=>[...p] as Point));setSelectedVertex(null);setCircuitClosed(area.points.length>=3);setDraw(area.points.length<3);setPickNew(false);setPickOrigin(false);setEditingRowPoint('');setNewFormOpen(true);setAreaOnly(false);setRouteLine(null)
  if(area.points.length)mapRef.current?.fitBounds(area.points,{padding:[30,30]})
  setStatus('Ajuste os delimitadores de '+area.name+'. Clique ou arraste os pontos; depois salve a área.')
 }
 const saveBoundary=async()=>{
  if(!editingBoundary||!canEdit||preview||busy)return
  const validation=validateDeliveryCircuit(points)
  if(validation){setStatus(validation);return}
  const targets=rows.filter(r=>editingBoundary.rowIds.includes(r.id))
  let done=false
  if(targets.length)done=!!await saveRows(targets.map(row=>({...row,description:boundaryDescription(row,points,editingBoundary.role||'reference')})))
  else {
   setBusy(true)
   try{
    const lat=points.reduce((n,p)=>n+p[0],0)/points.length,lng=points.reduce((n,p)=>n+p[1],0)/points.length
    const draft={id:'',name:editingBoundary.name,fee:null,lat,lng}
    const result=await pb.send<Saved[]>('/backend/v1/delivery/neighborhoods',{body:{p_rows:[{name:draft.name,fee:null,lat,lng,description:boundaryDescription(draft,points,editingBoundary.role||'reference')}]}})
    if(result.length!==1||!result[0]?.id||JSON.stringify(zoneMeta(result[0].description).polygon)!==JSON.stringify(points))throw Error('O banco não confirmou a área.')
    setRows(prev=>[...prev,result[0]]);setSaved(prev=>[...prev,result[0]]);done=true
   }catch(e:any){setStatus(e.message)}finally{setBusy(false)}
  }
  if(done){cancelBoundaryEdit();setSelected('');setQuery('');setSelectedBoundary('');setStatus('Delimitadores salvos. O bairro e sua taxa foram preservados; áreas novas permanecem com taxa pendente.')}
 }
 const removeBoundary=async()=>{
  const area=deleteBoundary;if(!area||busy||!canEdit||preview)return
  const targets=rows.filter(r=>area.rowIds.includes(r.id))
  if(targets.length){const done=await saveRows(targets.map(row=>({...row,description:boundaryDescription(row,null)})));if(!done)return}
  else {
   setBusy(true)
   try{
    const hidden=[...new Set([...hiddenBoundaries,area.key])],data={hidden}
    const result=boundaryPrefsId?await pb.collection('landing_content').update(boundaryPrefsId,{section:'delivery_map_boundaries',data}):await pb.collection('landing_content').create({section:'delivery_map_boundaries',data})
    const check=await pb.collection('landing_content').getOne<{data:{hidden:string[]}}>(result.id)
    if(!check.data?.hidden?.includes(area.key))throw Error('O banco não confirmou a exclusão da área.')
    setBoundaryPrefsId(result.id);setHiddenBoundaries(hidden)
   }catch(e:any){setStatus(e.message);return}finally{setBusy(false)}
  }
  if(editingBoundary?.key===area.key)cancelBoundaryEdit()
  setSelectedBoundary('');setDeleteBoundary(null);setStatus('Área excluída do mapa de taxas. Cadastro do bairro, taxa e pedidos anteriores preservados.')
 }
 const saveReferencePoint=async()=>{
  const row=rows.find(r=>r.id===editingRowPoint),lat=Number(rowPointLat),lng=Number(rowPointLng)
  if(!row)return
  if(!rowPointLat.trim()||!rowPointLng.trim()||!validCoordinates(lat,lng)){setStatus('Informe coordenadas válidas para o ponto.');return}
  const done=await saveRows([{...row,lat,lng}])
  if(done){routeRequest.current++;setRoutes({});setRouteLine(null);setEditingRowPoint('');setStatus('Ponto de referência ajustado e salvo. Os delimitadores da área foram preservados.')}
 }
 const field='w-full min-w-0 rounded-lg border border-zinc-700 bg-zinc-950 p-2 text-xs text-white'
 return <section className="rounded-xl border border-zinc-800 bg-[#121215] p-4">
  <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-bold text-white">Cadastro de taxas por bairro</h3><p className="mt-1 text-xs text-zinc-400">{saved.length} localidades · {saved.filter(r=>r.fee===null).length} valores pendentes. Clique nas coordenadas para localizar no mapa.</p></div><button type="button" className="sc-btn-primary" onClick={()=>setOpen(true)}>Abrir mapa e cadastro de taxas</button></div>
  {preview&&<p className="mt-2 text-xs text-zinc-400">Prévia da lista de referência, sem preços. <a href="/login?returnTo=/gestao" className="underline">Entre como operador</a> para consultar as taxas reais e editar o cadastro.</p>}
  {status&&!open&&<p role="status" className="mt-2 text-sm text-zinc-300">{status}</p>}
  {open&&<div className="fixed inset-0 z-[70] h-[100dvh] overflow-y-auto overscroll-contain bg-black/90 p-3" style={{scrollbarWidth:'auto',scrollbarGutter:'stable'}} role="dialog" aria-modal="true" aria-label="Taxas de entrega por bairro"><div className="mx-auto my-3 max-w-7xl rounded-2xl border border-zinc-700 bg-[#121215] p-4">
   <div className="mb-4 flex items-start justify-between gap-3"><div><h3 className="font-bold text-white">Mapa e taxas de entrega</h3><p className="text-xs text-zinc-400">Pontos da lista enviada e limites municipais dos bairros. Valor em branco significa taxa pendente.</p></div><button type="button" aria-label="Fechar mapa" onClick={()=>{routeRequest.current++;setRouteBusy(false);setOpen(false);setPickNew(false);setPickOrigin(false);setDraw(false)}} className="px-2 text-zinc-400">×</button></div>
   {preview&&<p className="mb-3 text-xs text-amber-200">Prévia dos 130 pontos do documento. Preços reais protegidos: entre no Gestor como operador para consultar e salvar.</p>}
   <div className="grid items-start gap-5 lg:grid-cols-[1.1fr_1fr]">
    <div className="space-y-3 lg:max-h-[calc(100dvh-100px)] lg:overflow-y-auto lg:overscroll-contain lg:pr-3" style={{scrollbarWidth:'auto',scrollbarGutter:'stable'}}>
     <div ref={mapEl} aria-label="Mapa de cadastro de taxas" className="delivery-fee-map h-[420px] rounded-xl bg-zinc-900" style={{cursor:pickNew||pickOrigin||draw?'crosshair':undefined}}/>
     <p className="text-xs text-zinc-400"><span className="text-blue-400">Azul: área total de referência.</span> <span className="text-green-400">Verde: delimitações por pontos salvas.</span> Vermelho: rascunho em edição. Uma referência pode conter várias delimitações.</p>
     {searchLocation&&<button type="button" className="sc-btn-ghost text-xs" onClick={()=>setSearchLocation(null)}>Limpar resultado da pesquisa no mapa</button>}
     {activeBoundary&&<section aria-label="Ações da área selecionada" className="space-y-2 rounded-xl border border-blue-500 bg-blue-950/30 p-3"><h4 className="text-sm font-semibold text-blue-200">Área selecionada: {activeBoundary.name}</h4><p className="text-xs text-zinc-300">{activeBoundary.source==='reference'?'Limite de referência importado.':'Contorno cadastrado no sistema.'} Excluir área preserva o bairro e sua taxa.</p><div className="flex flex-wrap gap-2"><button type="button" disabled={busy||!canEdit||preview} onClick={()=>startBoundaryEdit(activeBoundary)} className="sc-btn-ghost">Editar área</button><button type="button" disabled={busy||!canEdit||preview} onClick={()=>setDeleteBoundary(activeBoundary)} className="sc-btn-ghost text-red-300">Excluir área</button><button type="button" className="sc-btn-ghost" onClick={()=>setSelectedBoundary('')}>Desmarcar área</button></div></section>}
     {editingRowPoint&&<section aria-label="Ajustar ponto de referência" className="space-y-2 rounded-xl border border-blue-500 p-3"><h4 className="text-sm text-blue-200">Ajustar ponto: {rows.find(r=>r.id===editingRowPoint)?.name}</h4><p className="text-xs text-zinc-400">Arraste o marcador azul ou ajuste as coordenadas. A alteração será gravada ao salvar.</p><div className="grid grid-cols-2 gap-2"><label className="text-xs">Latitude<input aria-label="Latitude do ponto de referência selecionado" className={field} value={rowPointLat} onChange={e=>setRowPointLat(e.target.value)}/></label><label className="text-xs">Longitude<input aria-label="Longitude do ponto de referência selecionado" className={field} value={rowPointLng} onChange={e=>setRowPointLng(e.target.value)}/></label></div><div className="flex flex-wrap gap-2"><button type="button" disabled={busy||!canEdit||preview} className="sc-btn-primary" onClick={()=>void saveReferencePoint()}>Salvar ajuste do ponto</button><button type="button" disabled={busy} className="sc-btn-ghost" onClick={()=>setEditingRowPoint('')}>Cancelar ajuste</button></div></section>}
     <details open={newFormOpen} onToggle={e=>setNewFormOpen(e.currentTarget.open)} className="rounded-lg border border-zinc-700 p-3"><summary className="cursor-pointer text-xs font-semibold text-zinc-200">{editingBoundary?"Editar área delimitada":"Cadastrar novo local e taxa"}</summary><div className="mt-3 space-y-3">{!editingBoundary&&<>
      <label className="block text-xs text-zinc-300">Nome do local ou área<input aria-label="Nome do novo local" placeholder="Bairro, condomínio ou ponto de entrega" value={newName} disabled={busy} onChange={e=>setNewName(e.target.value)} className={field}/></label>
      <div className="grid grid-cols-2 gap-2"><label className="text-xs text-zinc-300">Taxa (R$)<input aria-label="Taxa do novo local" type="number" min="0" step=".01" placeholder="A definir" value={newFee} disabled={busy} onChange={e=>setNewFee(e.target.value)} className={field}/></label><label className="text-xs text-zinc-300">Zona<select aria-label="Zona do novo local" value={newZone} disabled={busy} onChange={e=>setNewZone(e.target.value as DeliveryZoneType)} className={field}>{Object.entries(DELIVERY_ZONES).map(([key,z])=><option key={key} value={key}>{z.label}</option>)}</select></label></div>
      <div className="grid grid-cols-2 gap-2"><label className="text-xs text-zinc-300">Latitude<input aria-label="Latitude do novo local" type="number" step="any" value={newLat} disabled={busy} onChange={e=>setNewLat(e.target.value)} className={field}/></label><label className="text-xs text-zinc-300">Longitude<input aria-label="Longitude do novo local" type="number" step="any" value={newLng} disabled={busy} onChange={e=>setNewLng(e.target.value)} className={field}/></label></div>
      <p className="text-xs text-zinc-400">Clique no mapa ou arraste o marcador vermelho para ajustar. O cadastro só será gravado ao salvar. Taxa em branco fica pendente; zero significa entrega gratuita.</p>
      <div className="delivery-map-actions" aria-label="Ações de marcação e gravação"><button type="button" aria-pressed={draw} disabled={busy} className="sc-btn-primary" onClick={()=>{setDraw(v=>!v);setPickNew(false);setEditingRowPoint('');setCircuitClosed(false);setPickOrigin(false);setNewFormOpen(true);setStatus('Marque os pontos do contorno. Depois feche e salve o circuito.')}}>{draw?'Pausar marcação':'Marcar pontos'}</button><button type="button" disabled={busy||!canEdit||preview} className="sc-btn-primary" onClick={()=>void (points.length?saveCircuit(true):addNeighborhood())}>{busy?'Salvando…':'Salvar área e taxa'}</button><button type="button" disabled={busy||!canEdit||preview||points.length<3} className="sc-btn-primary" onClick={()=>void saveCircuit(true)}>{busy?'Salvando…':'Fechar e salvar circuito'}</button><button type="button" disabled={routeBusy||busy} className="sc-btn-primary" onClick={()=>void calculateAll()}>{routeBusy?'Calculando…':'Calcular trajetos dos bairros'}</button></div><p role="status" aria-live="polite" className="text-xs text-zinc-200">{status}</p><button type="button" disabled={busy} className="sc-btn-ghost" onClick={()=>{setPickNew(false);setNewFormOpen(false);setNewName('');setNewLat('');setNewLng('');setNewFee('');setNewZone('urban')}}>Cancelar cadastro</button></>}
     <section className="rounded-lg border border-zinc-800 p-3"><h4 className="text-xs font-semibold text-zinc-200">{editingBoundary?"Editar área: "+editingBoundary.name:"Marcar pontos e fechar circuito de taxa"}</h4><div className="mt-3 space-y-3">
      <p className="text-xs text-zinc-400">Marque pelo menos três pontos no mapa, na ordem do contorno. Depois clique em Fechar circuito para unir o último ponto ao primeiro.</p>
      <div className="flex flex-wrap gap-2"><button type="button" disabled={busy||circuitClosed||points.length<3} className="sc-btn-primary" onClick={closeCircuit}>Fechar circuito</button><button type="button" disabled={busy||!points.length} className="sc-btn-ghost" onClick={()=>{setPoints(prev=>prev.slice(0,-1));setSelectedVertex(null);setCircuitClosed(false)}}>Desfazer último ponto</button><button type="button" disabled={busy||!points.length} className="sc-btn-ghost" onClick={()=>{setPoints([]);setSelectedVertex(null);setCircuitClosed(false);setDraw(false);setAreaOnly(false)}}>Limpar circuito</button></div>
      {selectedVertex!==null&&points[selectedVertex]&&<div className="space-y-2 rounded-lg border border-blue-500 p-3"><strong className="text-xs text-blue-300">Ajustar ponto {selectedVertex+1}</strong><div className="grid grid-cols-2 gap-2"><label className="text-xs">Latitude<input aria-label="Latitude do ponto delimitador" value={vertexLat} onChange={e=>setVertexLat(e.target.value)} className={field}/></label><label className="text-xs">Longitude<input aria-label="Longitude do ponto delimitador" value={vertexLng} onChange={e=>setVertexLng(e.target.value)} className={field}/></label></div><div className="flex flex-wrap gap-2"><button type="button" disabled={busy} className="sc-btn-ghost" onClick={()=>{try{if(!vertexLat.trim()||!vertexLng.trim())throw Error('Preencha as duas coordenadas.');setPoints(prev=>movedBoundaryPoint(prev,selectedVertex,[Number(vertexLat),Number(vertexLng)]));setStatus('Ponto ajustado no rascunho. Salve a área para confirmar.')}catch(e:any){setStatus(e.message)}}}>Aplicar ajuste do ponto</button><button type="button" disabled={busy} className="sc-btn-ghost" onClick={()=>{setPoints(prev=>prev.filter((_,index)=>index!==selectedVertex));setSelectedVertex(null);if(points.length<=3)setCircuitClosed(false)}}>Remover este ponto</button></div><p className="text-xs text-zinc-400">Também é possível arrastar o ponto no mapa. Alterações só são gravadas ao salvar a área.</p></div>}
      <p className="text-xs text-zinc-300" role="status">{points.length} pontos · {circuitClosed?'Circuito fechado':'Circuito aberto'}</p>
      {!editingBoundary&&<p className="text-xs text-zinc-400">O circuito usa o nome, a taxa e a zona preenchidos no cadastro acima. Fechar o contorno não grava sozinho: use Fechar e salvar circuito.</p>}
      {editingBoundary&&<div className="flex flex-wrap gap-2"><button type="button" disabled={busy||!canEdit||preview||points.length<3} onClick={()=>void saveBoundary()} className="sc-btn-ghost">Salvar alterações da área</button><button type="button" disabled={busy} className="sc-btn-ghost" onClick={cancelBoundaryEdit}>Cancelar edição da área</button></div>}
      <p role="status" aria-live="polite" className="rounded-lg border border-zinc-700 p-2 text-xs text-zinc-200">{status||'Preencha nome e taxa no cadastro, marque os pontos e salve.'}</p>
      <button type="button" disabled={busy} className="sc-btn-ghost" onClick={()=>{if(points.length&&!confirm('Descartar o rascunho para começar outra área?'))return;cancelBoundaryEdit();setNewName('');setNewFee('');setNewLat('');setNewLng('');setSelected('');setSelectedBoundary('');setQuery('');setPickNew(false);setPickOrigin(false);setNewFormOpen(true);setDraw(true);setStatus('Nova área pronta. Informe nome e taxa e marque os delimitadores no mapa.')}}>Marcar próxima área</button>
      <button type="button" disabled={!circuitClosed} className="sc-btn-ghost" onClick={()=>{setAreaOnly(false);setSelectedBoundary('');setQuery('');setTypeFilter('selected-area');setDistanceFilter('all')}}>Listar bairros abrangidos</button>
     </div></section>
      {(!canEdit||preview)&&<p className="text-xs text-amber-200">Entre como operador para salvar o local e a taxa.</p>}
     </div></details>
     <div className="flex flex-wrap gap-x-4 gap-y-2 text-[10px] text-zinc-400" aria-label="Legenda de zonas">{Object.entries(DELIVERY_ZONES).map(([key,z])=><span key={key} className="flex items-center gap-1.5"><i className="h-1.5 w-1.5 rounded-full" style={{background:z.color}}/>{z.label}</span>)}</div>
     <div className="flex flex-wrap gap-2 text-[10px] text-zinc-300" aria-label="Legenda de distâncias">{[...DISTANCE_BANDS.map((b,i)=>({...b,label:i===0?'Até 3 km':`>${DISTANCE_BANDS[i-1].max}–${b.max} km`})),{color:'#d4d4d8',label:'>21 km'}].map(b=><span key={b.label} className="flex items-center gap-1"><i className="h-2 w-2 rounded-sm" style={{background:b.color}}/>{b.label}</span>)}</div>
     <p className="text-[10px] text-zinc-500">Borda do ponto = zona; preenchimento = faixa de distância. Distância do trajeto pelas vias até o ponto de referência do bairro. O tempo é uma estimativa; trânsito ao vivo depende da integração ativa. Não há retorno para distância em linha reta quando a rota falha.</p>
     <div className="space-y-2 rounded-lg border border-zinc-800 p-3"><div className="flex flex-wrap gap-2"><button type="button" disabled={routeBusy||!selected||!liveTraffic||!canEdit} onClick={()=>{const row=rows.find(r=>r.id===selected);if(row)void calculateOne(row,true)}} className="sc-btn-ghost">Consultar trânsito da rota selecionada</button></div><p className="text-xs text-zinc-400">{liveTraffic?'Trânsito disponível para operadores autenticados.':'Trânsito ao vivo não configurado. Ative TomTom Routing no servidor para incluir velocidades históricas, congestionamentos e ocorrências disponíveis.'}</p><p role="status" className="text-xs text-zinc-300">{routeStatus||'Pontos cinza ainda não possuem trajeto calculado.'}</p><p className="text-[10px] text-zinc-500">{routeLine?.provider==='TomTom'?'Rota: © TomTom. Sem garantia de cobertura completa de semáforos, radares ou bloqueios.':'Rotas: OSRM / © OpenStreetMap contributors. Perfil de automóvel como aproximação conservadora para moto, sem trânsito ao vivo.'} <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener noreferrer" className="underline">Corrigir mapa</a></p></div>
     <details className="rounded-lg border border-zinc-800 p-3"><summary className="cursor-pointer text-xs text-zinc-300">Origem das distâncias: {origin.name} {!origin.confirmed&&'· confirmar ponto'}</summary><div className="mt-3 space-y-2"><div className="grid grid-cols-2 gap-2"><label className="text-xs">Latitude da origem<input aria-label="Latitude da origem" value={originLat} onChange={e=>setOriginLat(e.target.value)} className={field}/></label><label className="text-xs">Longitude da origem<input aria-label="Longitude da origem" value={originLng} onChange={e=>setOriginLng(e.target.value)} className={field}/></label></div><div className="flex flex-wrap gap-2"><button type="button" className="sc-btn-ghost" onClick={()=>{setPickOrigin(v=>!v);setDraw(false);setPickNew(false)}}>{pickOrigin?'Clique no mapa para definir a origem':'Escolher origem no mapa'}</button><button type="button" disabled={busy||!canEdit||preview} onClick={()=>void saveOrigin()} className="sc-btn-primary">Salvar origem</button></div><p className="text-[10px] text-zinc-500">O ponto inicial reaproveita a referência existente. Confirme o local exato do estabelecimento antes de usar as distâncias no planejamento.</p></div></details>


     <details className="text-[10px] text-zinc-500"><summary className="cursor-pointer">Fontes e revisão do cadastro</summary><p className="mt-2">130 pontos transcritos do PDF fornecido. Os nomes e coordenadas são referências do documento, sem certificação cadastral. Limites urbanos: GeoPixel/ForestGIS (42 bairros maiores). A classificação operacional combina referências municipais e CATI; marcações provisórias devem ser revisadas pelo gestor. Distrito pode conter áreas urbanas e rurais.</p><a href="https://pindamonhangaba.geopixel.com.br/geopixelcidades/login.html" target="_blank" rel="noopener noreferrer" className="mr-3 underline">Mapa municipal</a><a href="https://www.cati.sp.gov.br/portal/projetos-e-programas/conselho-municipal-de-desenvolvimento-rural?cod=422" target="_blank" rel="noopener noreferrer" className="underline">Referências rurais CATI</a></details>
    </div>
    <div className="space-y-3"><DeliveryLocationSearch query={query} onQueryChange={setQuery} onLocate={locateSearchResult} onUse={useSearchResult}/><div className="grid grid-cols-2 gap-2"><select aria-label="Filtrar por zona" value={typeFilter} onChange={e=>{setTypeFilter(e.target.value);setAreaOnly(false);if(e.target.value==='selected-area'){setQuery('');setDistanceFilter('all');if(!selectedAreaPoints.length)setStatus('Selecione uma área no mapa ou feche um circuito para listar os bairros abrangidos.')}}} className={field}><option value="all">Todas as zonas</option><option value="selected-area">Área selecionada</option>{Object.entries(DELIVERY_ZONES).map(([k,z])=><option key={k} value={k}>{z.label}</option>)}</select><select aria-label="Filtrar por distância" value={distanceFilter} onChange={e=>setDistanceFilter(e.target.value)} className={field}><option value="all">Todas as distâncias</option>{DISTANCE_BANDS.map(b=>distanceBand(b.max).label).concat('Acima de 21 km','Trajeto não calculado').map(label=><option key={label}>{label}</option>)}</select></div>
     <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400"><span>{filtered.length} localidades{filterSelectedArea?' na área selecionada':''}</span>{filterSelectedArea&&<button type="button" onClick={()=>{setAreaOnly(false);setTypeFilter('all');setQuery('');setDistanceFilter('all')}} className="underline">Mostrar todas</button>}<button type="button" disabled={busy||!canEdit||preview||!dirty.length} onClick={()=>void saveRows(rows.filter(r=>dirty.includes(r.id)))} className="sc-btn-primary">Salvar alterações ({dirty.length})</button></div>
     {filterSelectedArea&&<p className="text-xs text-blue-200">{selectedAreaPoints.length?`Área: ${activeBoundary?.name||editingBoundary?.name||newName||'Circuito em rascunho'}. Inclui bairros contidos ou parcialmente abrangidos. Sem limite conhecido, usa o ponto de referência.`:'Selecione um contorno no mapa ou feche um circuito. Nenhuma área selecionada.'}</p>}
     <p role="status" className="text-xs text-zinc-300">{status}</p>
     <div className="space-y-2">{filtered.map(row=>{const zone=DELIVERY_ZONES[deliveryZone(row)],km=routeKm(row),band=distanceBand(km),meta=zoneMeta(row.description);return <article key={row.id} aria-label={'Taxa do bairro '+row.name} className={'rounded-xl border p-3 '+(row.id===selected?'border-zinc-400 bg-white/5':'border-zinc-800')}>
      <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="text-sm font-semibold text-white break-words min-w-0">{row.name}</h4><div className="flex items-center gap-2 ml-auto"><button type="button" aria-label={"Mostrar área de "+row.name+" no mapa"} title="GPS: mostrar área do bairro" onClick={()=>focus(row)} className="sc-icon-btn text-blue-300"><LocateFixed size={16}/></button><span className="text-[10px]" style={{color:band.color}}>{Number.isFinite(km)?km.toFixed(1)+' km · '+Math.ceil(routes[routePointKey(row)]!.durationMinutes)+' min':'Trajeto pendente'}</span><button type="button" aria-label={'Editar nome de '+row.name} title="Editar nome do bairro/região" disabled={busy||!canEdit||preview} className="sc-icon-btn disabled:opacity-30" onClick={()=>{setEditingName(row.id);setNameDraft(row.name)}}><Pencil size={14}/></button><button type="button" aria-label={'Excluir região '+row.name} title="Excluir região do cadastro de entregas" disabled={busy||!canEdit||preview} className="sc-icon-btn text-red-400 disabled:opacity-30" onClick={()=>setDeleteTarget(row)}><Trash2 size={14}/></button></div></div>
      {editingName===row.id&&<form className="mt-3 flex flex-wrap items-end gap-2 rounded-lg border border-zinc-700 p-2" onSubmit={e=>{e.preventDefault();void renameRegion(row)}}><label className="text-xs text-zinc-300 flex-1 min-w-[160px]">Nome do bairro ou região<input aria-label={'Novo nome de '+row.name} autoFocus required minLength={2} maxLength={120} value={nameDraft} disabled={busy} onChange={e=>setNameDraft(e.target.value)} className={field}/></label><button type="submit" aria-label="Salvar nome do bairro" disabled={busy||!canEdit||preview} className="sc-btn-ghost flex items-center gap-1 text-xs"><Check size={13}/>Salvar nome</button><button type="button" aria-label="Cancelar edição do nome" disabled={busy} className="sc-icon-btn" onClick={()=>{setEditingName('');setNameDraft('')}}><X size={14}/></button></form>}
      <button type="button" aria-label={'Localizar '+row.name+' no mapa'} onClick={()=>focus(row)} className="mt-1 text-left text-[10px] text-zinc-400 underline decoration-zinc-700">⌖ {row.lat?.toFixed(4)}, {row.lng?.toFixed(4)} · Ver no mapa</button>
      <div className="mt-2 grid grid-cols-[1fr_1fr_auto] items-end gap-2"><label className="min-w-0 text-[10px] text-zinc-400"><span className="flex items-center gap-1"><i className="inline-block h-1 w-1 rounded-full" style={{background:zone.color}}/>Zona{meta.classificationStatus==='provisional'?' · revisar':''}</span><select aria-label={'Zona de '+row.name} value={deliveryZone(row)} onChange={e=>change(row.id,{description:neighborhoodDescription(row,{zoneType:e.target.value as DeliveryZoneType,classificationStatus:'manager'})})} className={field}>{Object.entries(DELIVERY_ZONES).map(([k,z])=><option key={k} value={k}>{z.label}</option>)}</select></label><label className="min-w-0 text-[10px] text-zinc-400">Taxa (R$)<input aria-label={'Taxa de '+row.name} type="number" min="0" step=".01" placeholder="A definir" value={row.fee??''} onChange={e=>change(row.id,{fee:e.target.value===''?null:Number(e.target.value)})} className={field}/></label><button type="button" aria-label={'Salvar taxa de '+row.name} disabled={busy||!canEdit||preview||!dirty.includes(row.id)} onClick={()=>void saveRows([row])} className="sc-btn-ghost text-xs disabled:opacity-30">Salvar</button></div>
      {!boundaries.some(b=>b.rowIds.includes(row.id))&&<button type="button" className="mt-2 sc-btn-ghost text-xs" disabled={busy||!canEdit||preview} onClick={()=>startBoundaryEdit({key:"row:"+row.id,name:row.name,rowIds:[row.id],points:[],source:"saved",role:"circuit"})}>Definir área deste bairro</button>}
      <details className="mt-2 text-[10px] text-zinc-500"><summary className="cursor-pointer">Editar ponto de referência</summary><div className="mt-2 grid grid-cols-2 gap-2"><label>Latitude<input aria-label={'Latitude de '+row.name} type="number" step="any" value={Number.isFinite(row.lat)?row.lat:''} onChange={e=>change(row.id,{lat:e.target.value===''?NaN:Number(e.target.value)})} className={field}/></label><label>Longitude<input aria-label={'Longitude de '+row.name} type="number" step="any" value={Number.isFinite(row.lng)?row.lng:''} onChange={e=>change(row.id,{lng:e.target.value===''?NaN:Number(e.target.value)})} className={field}/></label></div><p className="mt-1">Use Salvar para registrar o ajuste.</p></details>
      {row.fee===null&&<p className="mt-1 text-[10px] text-zinc-500">Valor pendente</p>}
     </article>})}</div>
    </div>
   </div>
  </div></div>}
  {deleteBoundary&&<div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4"><section role="alertdialog" aria-modal="true" aria-label="Excluir área delimitada" className="w-full max-w-md rounded-2xl border border-zinc-700 bg-[#121215] p-5 text-white"><h3 className="font-bold">Excluir área de {deleteBoundary.name}?</h3><p className="mt-3 text-sm text-zinc-300">Somente o contorno será removido do mapa de taxas. O bairro, o ponto de referência, a taxa cadastrada e os pedidos anteriores serão preservados. Sem contorno, a seleção da taxa volta a usar as demais regras de entrega.</p><div className="mt-5 flex justify-end gap-2"><button type="button" disabled={busy} className="sc-btn-ghost" onClick={()=>setDeleteBoundary(null)}>Cancelar</button><button type="button" disabled={busy||!canEdit||preview} className="sc-btn-primary" onClick={()=>void removeBoundary()}>Confirmar exclusão da área</button></div></section></div>}
  {deleteTarget&&<div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4" role="presentation"><section role="alertdialog" aria-modal="true" aria-labelledby="delete-region-title" aria-describedby="delete-region-description" className="w-full max-w-md rounded-2xl border border-zinc-700 bg-[#121215] p-5 text-white"><div className="flex items-start justify-between gap-3"><h3 id="delete-region-title" className="font-bold">Excluir bairro ou região?</h3><button type="button" aria-label="Cancelar exclusão da região" disabled={busy} onClick={()=>setDeleteTarget(null)} className="sc-icon-btn"><X size={15}/></button></div><p id="delete-region-description" className="mt-3 text-sm text-zinc-300">“{deleteTarget.name}” será removido do cadastro ativo, dos pontos do mapa e das opções de entrega. Os pedidos antigos permanecem preservados.</p><p className="mt-2 text-xs text-zinc-400">Esta ação remove o ponto cadastrado; não modifica as vias do mapa OpenStreetMap.</p><div className="mt-5 flex flex-wrap justify-end gap-2"><button type="button" disabled={busy} onClick={()=>setDeleteTarget(null)} className="sc-btn-ghost">Cancelar</button><button type="button" autoFocus disabled={busy||!canEdit||preview} onClick={()=>void removeRegion()} className="sc-btn-primary flex items-center gap-2"><Trash2 size={14}/>{busy?'Excluindo…':'Confirmar exclusão'}</button></div></section></div>}
 </section>
}

