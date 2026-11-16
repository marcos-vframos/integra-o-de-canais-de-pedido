export function toggleMapFilter(values:string[],value:string):string[]{
 if(value==='all')return values.includes('all')?[]:['all']
 const current=values.filter(v=>v!=='all')
 return current.includes(value)?current.filter(v=>v!==value):[...current,value]
}
export function matchesMapFilters(values:string[],item:{zone:string;inSelectedArea:boolean;selectedPoint:boolean}):boolean{
 return values.includes('all')||values.some(v=>v==='selected-area'?item.inSelectedArea:v==='selected-point'?item.selectedPoint:v===item.zone)
}
export const DELIVERY_MAP_PANES={deliveryReference:410,deliverySaved:420,deliveryDraft:430,deliveryPoints:440} as const
