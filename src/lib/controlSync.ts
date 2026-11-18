export function mergeControlRows<T extends {id:string}>(previous:T[],incoming:T[],full:boolean){
 if(full)return incoming
 const rows=new Map(previous.map(r=>[r.id,r]));for(const row of incoming)rows.set(row.id,row)
 return [...rows.values()]
}
export function controlCursor(rows:{updated?:string;created?:string}[],field:'updated'|'created'){
 const values=rows.map(r=>r[field]).filter((v):v is string=>Boolean(v)&&Number.isFinite(Date.parse(v!)))
 if(!values.length)return null
 return new Date(values.reduce((maximum,v)=>Math.max(maximum,Date.parse(v)),0)-5000).toISOString()
}
