/** Channel shares use order counts, never currency or accumulated hourly totals. */
export function channelDistribution(points:{counter:number;online:number}[]){
 const counter=points.reduce((sum,p)=>sum+p.counter,0),online=points.reduce((sum,p)=>sum+p.online,0),total=counter+online
 return {total,channels:[{name:'Balcão',value:counter,color:'#b795f5',share:total?counter/total:0},{name:'Online',value:online,color:'#57b7ef',share:total?online/total:0}]}
}
