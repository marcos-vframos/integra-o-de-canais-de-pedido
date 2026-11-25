/** Strict allowlist: no payloads, names, addresses, phone numbers or error messages. */
export function operationMetric(operation:'checkout'|'delivery',success:boolean,duration:number,status:number,test:boolean){
 return {p_operation:operation,p_outcome:success?'success':'failure',p_duration:Math.max(0,Math.min(120000,Math.round(Number.isFinite(duration)?duration:0))),p_status:Number.isInteger(status)&&status>=0&&status<=599?status:0,p_test:test===true}
}
