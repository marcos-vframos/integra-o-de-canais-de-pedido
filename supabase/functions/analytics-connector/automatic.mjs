export function mapSnapshot(row) {
 const o=row.snapshot
 const economic=o.analytics_economics??{}
 const optionalCents=value=>value==null?null:cents(value)
 const cents=value=>{
  const n=Number(value)
  if(!Number.isFinite(n)||n<0)throw Error('invalid_money')
  return Math.round(n*100)
 }
 const phases={'pedido aberto':'accepted','em preparo':'grill','pronto':'ready','enviado':'dispatch','concluído':'delivered','concluido':'delivered','cancelado':'cancelled'}
 const status=o.integration_test?'test':/cancel|recus|rejeit/i.test(o.status)?'cancelled':/conclu|entregue|finaliz/i.test(o.status)?'delivered':'confirmed'
 const items=o.items.map(i=>{
  const quantity=Number(i.qty??i.quantity)
  if(!Number.isSafeInteger(quantity)||quantity<1||!i.itemId)throw Error('invalid_item')
  const historical=i.analytics_cost
  const cost=historical?.basis?optionalCents(historical.unit_cost):null
  return {external_id:String(i.itemId),name:String(i.name??'Produto'),quantity,unit_price_cents:cents(i.price),category:i.category||'Não informada',cost_cents:cost,cost_basis:cost==null?null:String(historical.basis)}
 })
 const gross=items.reduce((s,i)=>s+i.quantity*i.unit_price_cents,0)
 const subtotal=cents(o.subtotal),discount=cents(o.discount),freight=cents(o.delivery_fee),total=cents(o.total)
 if(gross!==subtotal||total!==subtotal-discount+freight)throw Error('totals_divergence')
 return {external_id:String(row.order_id),revision:Number(row.id),order:{
  occurred_at:o.created_at,updated_at:o.updated_at,status,phase:phases[o.status]??status,
  channel:o.origin,modality:/entrega|delivery/i.test(o.delivery_type)?'delivery':/local|mesa/i.test(o.delivery_type)?'local':'retirada',
  events:Array.isArray(o.analytics_events)?o.analytics_events.map(e=>({external_id:String(e.external_id),type:e.type,occurred_at:e.occurred_at})):[],
  customer_key:/^cx1-[0-9a-f]{64}$/.test(o.customer_key??'')?o.customer_key:null,
  city:o.city||'Não informada',region:o.delivery_fee_region||null,payment_fee_cents:optionalCents(economic.payment_fee),delivery_cost_cents:optionalCents(economic.delivery_cost),items,subtotal_cents:subtotal,discount_cents:discount,freight_cents:freight,total_cents:total
 }}
}

export async function automaticSync({db,storage,protector,origin,secret,fetcher=fetch}) {
 const {data:contexts,error}=await db.rpc('nexo_worker_context',{p_secret:secret})
 if(error) return new Response(JSON.stringify({error:'Forbidden'}),{status:403,headers:{'Content-Type':'application/json'}})
 const results=[]
 for(const ctx of contexts){
  const tenant=ctx.tenant_id
  const lease=await storage.acquire(tenant)
  if(!lease){results.push({tenant,busy:true});continue}
  try{
   // A local disconnect disables the row by removing the credential; never recreate it automatically.
   if(!lease.row.token_box && ctx.bootstrap && ctx.token){
    await lease.save({token_box:await protector.seal(ctx.token,tenant,'token'),code_box:null,
      analytics_origin:origin,remote_connection_id:ctx.connection_id,last_error:null})
    lease.row.token_box=(await db.from('analytics_connections').select('token_box').eq('tenant_id',tenant).single()).data.token_box
    await db.from('nexo_sync_config').update({bootstrap:false}).eq('tenant_id',tenant)
   }
   if(!lease.row.token_box){results.push({tenant,disconnected:true});continue}
   const token=await protector.open(lease.row.token_box,tenant,'token')
   let checkpoint=Number(ctx.checkpoint)
   let processed=0
   for(let page=0;page<4;page++){
    const {data:rows,error}=await db.from('nexo_sync_outbox').select('id,order_id,snapshot')
      .eq('tenant_id',tenant).gt('id',checkpoint).order('id').limit(100)
    if(error)throw Error('source_unavailable')
    const records=rows.map(mapSnapshot)
    const response=await fetcher(origin+'/api/connections/sync',{
     method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),
     headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
     body:JSON.stringify({version:2,records})
    })
    if(!response.ok)throw Error(response.status===403?'remote_denied':'remote_rejected')
    const result=await response.json()
    if(records.length&&(result.accepted+result.duplicates!==records.length))throw Error('unconfirmed_batch')
    const next=rows.length?Number(rows[rows.length-1].id):checkpoint
    const sourceCheck=await db.rpc('nexo_source_totals',{p_tenant:tenant,p_checkpoint:next})
    if(sourceCheck.error)throw Error('source_unavailable')
    const agrees=['orders','gross_cents','net_cents','units'].every(k=>Number(sourceCheck.data[k])===Number(result.totals[k]))
    if(!agrees)throw Error('totals_divergence')
    // Store the accepted checkpoint only after the destination commits.
    const saved=await db.from('nexo_sync_config').update({
     checkpoint:next,last_error:null,last_reconciliation:{source:sourceCheck.data,destination:result.totals,matched:true,checkpoint:next,checked_at:new Date().toISOString()}
    }).eq('tenant_id',tenant).eq('enabled',true)
    if(saved.error)throw Error('checkpoint_unavailable')
    await lease.save({last_sync_at:new Date().toISOString(),last_error:null,last_counts:{orders:{inserted:result.accepted,duplicates:result.duplicates}}})
    checkpoint=next;processed+=records.length
    if(rows.length<100)break
   }
   results.push({tenant,accepted:processed,checkpoint})
  }catch(error){
   const safe=['remote_denied','remote_rejected','totals_divergence','invalid_money','invalid_item','unconfirmed_batch','source_unavailable','checkpoint_unavailable'].includes(error.message)?error.message:'sync_failed'
   await db.from('nexo_sync_config').update({last_error:safe,...(safe==='remote_denied'?{enabled:false}:{})}).eq('tenant_id',tenant)
   await lease.save({last_error:safe==='remote_denied'?'remote_denied':'remote_rejected'})
   results.push({tenant,error:safe})
  }finally{await lease.release()}
 }
 return new Response(JSON.stringify({results}),{headers:{'Content-Type':'application/json','Cache-Control':'no-store'}})
}

