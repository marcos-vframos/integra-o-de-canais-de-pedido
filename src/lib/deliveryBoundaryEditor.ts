import {zoneMeta,pointInPolygon,polygonsOverlap,type Point,type Neighborhood} from './deliveryAreas.ts'
const normalizeNeighborhood=(name:string)=>name.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR')
export type BoundaryRow=Neighborhood&{id:string;description?:string}
export type DeliveryBoundary={key:string;name:string;rowIds:string[];points:Point[];source:'saved'|'reference';role?:'reference'|'circuit'}
export function openBoundary(points:Point[]):Point[]{
 const copy=points.map(p=>[p[0],p[1]] as Point)
 if(copy.length>1&&copy[0][0]===copy.at(-1)![0]&&copy[0][1]===copy.at(-1)![1])copy.pop()
 return copy
}
export function deliveryBoundaries(rows:BoundaryRow[],catalog:Neighborhood[],hidden:string[]=[]):DeliveryBoundary[]{
 const areas:DeliveryBoundary[]=[],usedReferences=new Set<string>()
 for(const row of rows){
  const meta=zoneMeta(row.description),reference=normalizeNeighborhood(row.name)
  const raw=meta.polygon?.length>=3?meta.polygon:meta.zonePolygon
  if(meta.boundaryHidden)usedReferences.add(reference)
  if(Array.isArray(raw)&&raw.length>=3){
   const role=meta.circuit||meta.boundaryRole==='circuit'?'circuit':'reference'
   if(role==='reference')usedReferences.add(reference)
   const key=meta.zoneId?'zone:'+meta.zoneId:'row:'+row.id
   const area=areas.find(a=>a.key===key)
   if(area)area.rowIds.push(row.id)
   else areas.push({key,name:meta.zoneName||row.name,rowIds:[row.id],points:openBoundary(raw),source:'saved',role})
  }
 }
 catalog.forEach((item,index)=>{
  const normalized=normalizeNeighborhood(item.name),key='reference:'+normalized+':'+index
  if(usedReferences.has(normalized)||hidden.includes(key)||!item.polygon?.length)return
  const matches=rows.filter(r=>normalizeNeighborhood(r.name)===normalized&&!zoneMeta(r.description).boundaryHidden&&!zoneMeta(r.description).circuit&&zoneMeta(r.description).boundaryRole!=='circuit')
  areas.push({key,name:item.name,rowIds:matches.map(r=>r.id),points:openBoundary(item.polygon),source:'reference',role:'reference'})
 })
 return areas
}
export function boundaryDescription(row:BoundaryRow,polygon:Point[]|null,role?:'reference'|'circuit'):string{
 const meta={...zoneMeta(row.description)}
 if(!Object.keys(meta).length&&row.description)meta.note=row.description
 delete meta.polygon;delete meta.zonePolygon
 if(!polygon){delete meta.zoneId;delete meta.zoneName}
 return JSON.stringify({...meta,...(polygon?{polygon:openBoundary(polygon),boundaryHidden:false,boundarySource:'manager',...(role?{boundaryRole:role,circuit:role==='circuit'}:{})}:{boundaryHidden:!(meta.circuit||meta.boundaryRole==='circuit')})})
}
export function movedBoundaryPoint(points:Point[],index:number,next:Point):Point[]{
 if(!Number.isInteger(index)||index<0||index>=points.length||!Number.isFinite(next[0])||!Number.isFinite(next[1])||Math.abs(next[0])>90||Math.abs(next[1])>180)throw Error('Informe coordenadas válidas para o ponto.')
 return points.map((p,i)=>i===index?[next[0],next[1]]:[p[0],p[1]])
}

export function boundaryStyle(area:DeliveryBoundary,selected=false){return area.role==='circuit'?{pane:'deliverySaved',color:'#16a34a',fillColor:'#22c55e',weight:selected?5:3,fillOpacity:selected?.22:.14}:{pane:'deliveryReference',color:'#3b82f6',fillColor:'#3b82f6',weight:selected?3:2,fillOpacity:selected?.07:.035}}

/** Postgres numeric values may arrive as strings; JSONB may wrap description text. */
export function confirmCircuitSave(result:unknown,draft:{name:string;fee:number;points:Point[]}):BoundaryRow{
 const list=Array.isArray(result)?result:[]
 const raw=list[0],polygon=(raw?.description&&typeof raw.description==='object'?raw.description:zoneMeta(raw?.description)).polygon
 if(list.length!==1||!raw?.id||raw.name!==draft.name||raw.fee===null||!Number.isFinite(Number(raw.fee))||Math.round(Number(raw.fee)*100)!==Math.round(draft.fee*100)||!Array.isArray(polygon)||polygon.length!==draft.points.length||polygon.some((p:unknown,i:number)=>!Array.isArray(p)||p.length!==2||!p.every((v:unknown,j:number)=>Number.isFinite(Number(v))&&Math.abs(Number(v)-draft.points[i][j])<1e-10)))throw Error('O banco não confirmou o circuito e sua taxa. O desenho foi mantido para conferência.')
 return {...raw,fee:Number(raw.fee),lat:Number(raw.lat),lng:Number(raw.lng),description:typeof raw.description==='string'?raw.description:JSON.stringify(raw.description)}
}

export function neighborhoodInSelectedArea(row:BoundaryRow,catalog:Neighborhood[],area:Point[]):boolean{
 if(area.length<3)return false
 const meta=zoneMeta(row.description)
 const outlines=Array.isArray(meta.polygon)&&meta.polygon.length>=3?[meta.polygon]:Array.isArray(meta.zonePolygon)&&meta.zonePolygon.length>=3?[meta.zonePolygon]:meta.boundaryHidden?[]:catalog.filter(c=>normalizeNeighborhood(c.name)===normalizeNeighborhood(row.name)&&c.polygon?.length>=3).map(c=>c.polygon!)
 const onEdge=(p:Point,ring:Point[])=>ring.some((a,i)=>{const b=ring[(i+1)%ring.length];return Math.abs((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]))<1e-12&&p[0]>=Math.min(a[0],b[0])-1e-12&&p[0]<=Math.max(a[0],b[0])+1e-12&&p[1]>=Math.min(a[1],b[1])-1e-12&&p[1]<=Math.max(a[1],b[1])+1e-12})
 if(outlines.length)return outlines.some(poly=>polygonsOverlap(area,poly)||poly.some(p=>onEdge(p,area))||area.some(p=>onEdge(p,poly)))
 const point:Point=[Number(row.lat),Number(row.lng)]
 return pointInPolygon(point,area)||onEdge(point,area)
}
