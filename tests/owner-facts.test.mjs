import test from 'node:test'
import assert from 'node:assert/strict'
import {orderStage,completedSale,normalizedPhone} from '../src/lib/orderFacts.ts'
import {controlSummary} from '../src/lib/controlPanel.ts'
test('test flags, cancellations and current operation never inflate completed sales',()=>{
 const sale={status:'concluído',total:100,items:[]}
 const orders=[sale,{...sale,paymentDetails:{integrationTest:true}},{...sale,status:'enviado'},{...sale,status:'cancelado'}]
 assert.equal(controlSummary(orders,[],'2026-11-18').revenue,100)
 assert.equal(orderStage(orders[1]),'test');assert.equal(orderStage(orders[2]),'dispatch')
 assert.equal(completedSale({...sale,payment_details:'{"integrationTest":true}'}),false)
 assert.equal(normalizedPhone('+55 (12) 99999-1234'),normalizedPhone('12999991234'))
})
import {ownerInsights,historicalEconomics,apportion} from '../src/lib/ownerInsights.ts'
test('current queue is independent from period and historical coverage stays unknown until complete',()=>{
 const base={id:'x',status:'concluído',created:'2026-11-18T12:00:00Z',payment:'Pix',deliveryType:'entrega',total:25,discount:0,deliveryFee:5,items:[{itemId:'p',name:'P',price:10,qty:2}]}
 const pending={...base,id:'old',created:'2026-10-01T12:00:00Z',status:'enviado'}
 let r=ownerInsights([base,pending],'today','2026-11-18');assert.equal(r.revenue,25);assert.equal(r.stages.dispatch,1);assert.equal(r.contribution,null)
 const recorded={...base,items:[{...base.items[0],analytics_cost:{unit_cost:3,basis:'snapshot:v1'}}],paymentDetails:{analytics_economics:{payment_fee:1,delivery_cost:4}}}
 assert.equal(historicalEconomics(recorded).contribution,14)
 assert.equal(ownerInsights([recorded],'today','2026-11-18').historicalComplete,1)
 assert.equal(historicalEconomics({...recorded,total:99}).contribution,null)
 assert.deepEqual(apportion(1,[100,100,100]),[1,0,0])
})
import {cashMovementSeries,inControlPeriod} from '../src/lib/controlOverview.ts'
test('cash follows settlement date rather than obligation due date; weekly and yearly cuts are bounded',()=>{
 const row={kind:'receivable',data:{amount:20,status:'settled',date:'2026-10-01',settledDate:'2026-11-18'}}
 assert.equal(cashMovementSeries([row],'today','2026-11-18')[0].incoming,20)
 assert.equal(cashMovementSeries([row],'today','2026-10-01')[0].incoming,0)
 assert.equal(inControlPeriod('2026-11-16','week','2026-11-18'),true)
 assert.equal(inControlPeriod('2026-11-15','week','2026-11-18'),false)
 assert.equal(inControlPeriod('2026-12-01','year','2026-11-18'),false)
})
