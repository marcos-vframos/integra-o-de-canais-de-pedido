import test from 'node:test'
import assert from 'node:assert/strict'
import {mapSnapshot} from '../supabase/functions/analytics-connector/automatic.mjs'
const row={id:12,order_id:'order-a',snapshot:{items:[{itemId:'product-a',name:'Produto',qty:2,price:10}],subtotal:20,discount:1,delivery_fee:3,total:22,status:'pronto',origin:'online',delivery_type:'entrega',created_at:'2026-11-12T10:00:00-03:00',updated_at:'2026-11-12T10:01:00-03:00',integration_test:false,customer_name:'Não exportar',customer_phone:'Não exportar'}}
test('mapping preserves integer cents, stable identities and omits personal data',()=>{
 const value=mapSnapshot(row)
 assert.equal(value.revision,12)
 assert.equal(value.order.total_cents,2200)
 assert.equal(value.order.items[0].quantity,2)
 assert.equal(value.order.phase,'ready')
 assert.equal(value.order.modality,'delivery')
 assert.ok(!JSON.stringify(value).includes('Não exportar'))
})
test('tests remain separate, cancellations update canonical state, divergent totals stop the batch',()=>{
 assert.equal(mapSnapshot({...row,snapshot:{...row.snapshot,integration_test:true}}).order.status,'test')
 assert.equal(mapSnapshot({...row,snapshot:{...row.snapshot,status:'cancelado'}}).order.status,'cancelled')
 assert.throws(()=>mapSnapshot({...row,snapshot:{...row.snapshot,total:25}}),/totals_divergence/)
 assert.throws(()=>mapSnapshot({...row,snapshot:{...row.snapshot,items:[{...row.snapshot.items[0],qty:0}]}}),/invalid_item/)
})

test('v2 only exports explicitly recorded historical costs and fees',()=>{
 const value=mapSnapshot({...row,snapshot:{...row.snapshot,delivery_fee_region:'Centro',analytics_economics:{payment_fee:0,delivery_cost:4},items:[{...row.snapshot.items[0],category:'Frango',analytics_cost:{unit_cost:3.5,basis:'venda:2026-11-18'}}]}})
 assert.equal(value.order.payment_fee_cents,0)
 assert.equal(value.order.delivery_cost_cents,400)
 assert.equal(value.order.items[0].cost_cents,350)
 assert.equal(value.order.items[0].category,'Frango')
 assert.equal(mapSnapshot(row).order.payment_fee_cents,null)
 assert.equal(mapSnapshot(row).order.items[0].cost_cents,null)
})
test('only explicit transitions and pseudonyms leave the source',()=>{
 const snapshot={...row.snapshot,customer_key:'cx1-'+'a'.repeat(64),analytics_events:[{external_id:'ready-1',type:'ready',occurred_at:row.snapshot.updated_at,customer_phone:'Não exportar'}]}
 const value=mapSnapshot({...row,snapshot})
 assert.equal(value.order.customer_key,snapshot.customer_key)
 assert.equal(value.order.events.length,1)
 assert.equal(value.order.city,'Não informada')
 assert.ok(!JSON.stringify(value).includes('Não exportar'))
})
