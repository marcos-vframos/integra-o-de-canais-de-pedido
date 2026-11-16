export type Point = [number, number]
export const zoneMeta=(description?:string):any=>{
 try{let value=JSON.parse(description||'{}');if(typeof value==='string')value=JSON.parse(value);return value&&typeof value==='object'&&!Array.isArray(value)?value:{}}catch{return {}}
}
export function pointInPolygon([lat,lng]:Point,poly:Point[]):boolean {
 if(!Array.isArray(poly)||poly.length<3)return false
 let hit=false
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const [yi,xi]=poly[i], [yj,xj]=poly[j]
  const cross=(yi>lat)!==(yj>lat)
  if(cross&&lng<(xj-xi)*(lat-yi)/(yj-yi)+xi)hit=!hit
 }
 return hit
}
export function polygonsOverlap(a:Point[],b:Point[]):boolean {
 if(a.some(p=>pointInPolygon(p,b))||b.some(p=>pointInPolygon(p,a)))return true
 const cross=(a:Point,b:Point,c:Point)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
 for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++){
  const p=a[i],q=a[(i+1)%a.length],r=b[j],s=b[(j+1)%b.length]
  if(cross(p,q,r)*cross(p,q,s)<0&&cross(r,s,p)*cross(r,s,q)<0)return true
 }
 return false
}
export type Neighborhood={id?:string;name:string;fee:number|null;lat:number;lng:number;polygon?:Point[]}
export function readNeighborhoodGeoJSON(data:any):Neighborhood[] {
 if(data?.type!=='FeatureCollection'||!Array.isArray(data.features))throw Error('Importe um GeoJSON de bairros (FeatureCollection).')
 return data.features.flatMap((f:any)=>{
  const name=f.properties?.name||f.properties?.nome||f.properties?.NOME||f.properties?.BAIRRO||f.properties?.bairro
  const g=f.geometry, rings=g?.type==='Polygon'?[g.coordinates[0]]:g?.type==='MultiPolygon'?g.coordinates.map((p:any)=>p[0]):[]
  return rings.flatMap((ring:any)=>{
   if(!name||!Array.isArray(ring)||ring.length<4)return []
   const polygon:Point[]=ring.map((p:number[])=>[Number(p[1]),Number(p[0])])
   if(polygon.some(p=>!Number.isFinite(p[0])||!Number.isFinite(p[1])||Math.abs(p[0])>90||Math.abs(p[1])>180))return []
   const lat=polygon.reduce((n,p)=>n+p[0],0)/polygon.length,lng=polygon.reduce((n,p)=>n+p[1],0)/polygon.length
   return [{name:String(name),fee:null,lat,lng,polygon}]
  })
 })
}

/** Validates a simple circuit without silently repairing crossed or repeated vertices. */
export function validateDeliveryCircuit(points:Point[]):string|null {
 if(points.length<3)return 'Marque pelo menos três pontos para fechar o circuito.'
 if(points.some(p=>!Number.isFinite(p[0])||!Number.isFinite(p[1])||Math.abs(p[0])>90||Math.abs(p[1])>180))return 'Há um ponto inválido no circuito.'
 const seen=new Map<string,number>()
 for(let i=0;i<points.length;i++){const key=points[i].join(',');if(seen.has(key))return `Há pontos repetidos: ${seen.get(key)!+1} e ${i+1}. Ajuste ou remova um deles.`;seen.set(key,i)}
 const cross=(a:Point,b:Point,c:Point)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
 const between=(a:Point,b:Point,p:Point)=>Math.abs(cross(a,b,p))<1e-12&&p[0]>=Math.min(a[0],b[0])-1e-12&&p[0]<=Math.max(a[0],b[0])+1e-12&&p[1]>=Math.min(a[1],b[1])-1e-12&&p[1]<=Math.max(a[1],b[1])+1e-12
 for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
  if(j===i+1||(i===0&&j===points.length-1))continue
  const a=points[i],b=points[(i+1)%points.length],c=points[j],d=points[(j+1)%points.length]
  if((cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0)||between(a,b,c)||between(a,b,d)||between(c,d,a)||between(c,d,b))return `As linhas entre os pontos ${i+1}–${(i+1)%points.length+1} e ${j+1}–${(j+1)%points.length+1} se cruzam. Ajuste os pontos antes de salvar.`
 }
 const area=points.reduce((sum,p,i)=>{const q=points[(i+1)%points.length];return sum+p[0]*q[1]-q[0]*p[1]},0)
 if(Math.abs(area)<1e-10)return 'Os pontos precisam delimitar uma área; não podem ficar todos na mesma linha.'
 return null
}

