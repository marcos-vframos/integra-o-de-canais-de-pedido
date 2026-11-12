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
